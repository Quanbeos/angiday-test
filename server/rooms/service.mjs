import { randomBytes } from 'node:crypto';
import { candidates, validFilter } from '../../shared/catalog.mjs';
import { exact } from '../../shared/rules.mjs';
import { requireThat, sameKey, token } from '../security.mjs';
import { openBattle, move, tick } from './battle.mjs';
import { vote } from './vote.mjs';
import { match } from './couple.mjs';

export const lifetime = 2 * 60 * 60 * 1000;
const shape = (body, ...keys) => requireThat(exact(body, ['op', ...keys]));
const lobby = room => requireThat(room.phase === 'lobby', 409, 'Phòng đã bắt đầu.');

function member(name) {
  requireThat(typeof name === 'string' && name.length <= 48);
  const clean = name.normalize('NFC').trim().replace(/ +/g, ' ');
  requireThat(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._-]{0,23}$/u.test(clean),
    400, 'Dùng biệt danh 1–24 ký tự, bắt đầu bằng chữ hoặc số.');
  return { key: token(), name: clean, dish: null, avoid: [], ready: false, active: true, score: 0 };
}

function refresh(room) {
  const blocked = new Set(room.members.flatMap(m => m.avoid));
  const next = room.base.filter(id => !blocked.has(id));
  // Bộ lọc chỉ loại món. Khi thay đổi tập ứng viên, mọi khách cần xem lại.
  if (next.length !== room.options.length || next.some((id, i) => id !== room.options[i])) {
    for (const m of room.members) m.ready = false;
    room.version++;
  }
  room.options = next;
  for (const m of room.members) if (!room.options.includes(m.dish)) m.dish = null;
}

// Chỉ dựng các trường được phép hiển thị. Không chuyển cả room hoặc member sang JSON.
function view(room, me, now) {
  const battle = room.phase === 'battle';
  return {
    code: room.code, mode: room.mode, phase: room.phase, round: room.round, version: room.version,
    options: [...room.options], base: room.phase === 'lobby' ? [...room.base] : [],
    rules: { ...room.rules }, filter: { ...room.filter },
    members: room.members.map(m => ({
      name: m.name, score: m.score, active: m.active, ready: m.ready,
      dish: room.mode === 'battle' ? m.dish : null
    })),
    me: {
      name: me.name, host: room.members[0] === me, active: me.active, ready: me.ready,
      dish: me.dish, avoid: [...me.avoid],
      locked: Boolean(me.move || me.vote || me.likes)
    },
    remaining: battle ? Math.max(0, room.deadline - now) : null,
    last: room.last ?? [], result: room.result ?? null
  };
}

export function rooms(menu, config, now = Date.now) {
  const store = new Map();
  function sweep() {
    const time = now();
    for (const [code, room] of store) if (room.expires <= time) store.delete(code);
  }
  function create(body) {
    shape(body, 'mode', 'name', 'filter');
    requireThat(body.op === 'create' && ['battle', 'vote', 'couple'].includes(body.mode));
    requireThat(validFilter(body.filter));
    const base = candidates(menu, body.filter).map(d => d.id);
    requireThat(base.length, 400, 'Chưa có món phù hợp. Hãy đổi bộ lọc.');
    sweep();
    requireThat(store.size < 100, 503, 'Đã đạt giới hạn phòng thử nghiệm.');
    const me = member(body.name);
    let code;
    do { code = randomBytes(6).toString('hex').toUpperCase(); } while (store.has(code));
    const room = {
      code, mode: body.mode, phase: 'lobby', members: [me], round: 1, version: 1,
      rules: config.view().rules, filter: { ...body.filter }, base, options: [...base],
      expires: now() + lifetime
    };
    store.set(code, room);
    return { key: me.key, state: view(room, me, now()) };
  }
  function act(code, key, body) {
    const time = now();
    const room = store.get(code);
    const denied = 'Không tìm thấy phòng hoặc phiên đã hết hạn.';
    if (room && room.expires <= time) store.delete(code);
    requireThat(room && room.expires > time, 404, denied);
    const me = room.members.find(m => sameKey(key, m.key));
    if (body.op === 'join') {
      shape(body, 'name');
      if (me) return { state: viewAfterTick(room, me, time) };
      lobby(room);
      const limit = room.mode === 'couple' ? 2 : room.rules.maxPlayers;
      requireThat(room.members.length < limit, 409, 'Phòng đã đủ người.');
      const newcomer = member(body.name);
      requireThat(!room.members.some(m => m.name.toLowerCase() === newcomer.name.toLowerCase()),
        409, 'Biệt danh đã được dùng trong phòng.');
      room.members.push(newcomer);
      return { key: newcomer.key, state: view(room, newcomer, time) };
    }

    requireThat(me, 404, denied);
    tick(room, time);
    switch (body.op) {
      case 'state':
        shape(body);
        break;
      case 'avoid':
        shape(body, 'ids');
        lobby(room);
        requireThat(Array.isArray(body.ids) && body.ids.length <= room.base.length &&
          body.ids.every(id => room.base.includes(id)));
        me.ready = false;
        me.avoid = [...new Set(body.ids)];
        refresh(room);
        break;
      case 'dish':
        shape(body, 'id');
        lobby(room);
        requireThat(room.mode === 'battle' && room.options.includes(body.id), 400, 'Món không khả dụng.');
        me.ready = false;
        me.dish = body.id;
        break;
      case 'ready':
        shape(body, 'version', 'ready');
        lobby(room);
        requireThat(room.members[0] !== me && typeof body.ready === 'boolean');
        requireThat(body.version === room.version, 409, 'Bộ lọc đã thay đổi. Hãy kiểm tra lại.');
        requireThat(!body.ready || (room.options.length && (room.mode !== 'battle' || me.dish)),
          409, 'Hãy kiểm tra danh sách và chọn món trước.');
        me.ready = body.ready;
        break;
      case 'start':
        shape(body, 'version');
        requireThat(room.members[0] === me, 403, 'Chỉ chủ phòng được bắt đầu.');
        lobby(room);
        requireThat(room.members.length >= 2, 409, 'Cần ít nhất hai người.');
        requireThat(room.options.length, 409, 'Cả nhóm chưa có món phù hợp.');
        requireThat(body.version === room.version && room.members.slice(1).every(m => m.ready),
          409, 'Chờ mọi người xác nhận danh sách món.');
        if (room.mode === 'battle') openBattle(room, time);
        else room.phase = room.mode;
        break;
      case 'move':
        shape(body, 'round', 'choice');
        move(room, me, body.round, body.choice);
        break;
      case 'vote':
        shape(body, 'round', 'choice');
        vote(room, me, body.round, body.choice);
        break;
      case 'likes':
        shape(body, 'ids');
        match(room, me, body.ids);
        break;
      case 'leave':
        shape(body);
        if (room.phase === 'lobby') {
          room.members = room.members.filter(m => m !== me);
          if (room.members.length) room.members[0].ready = false;
          refresh(room);
          if (!room.members.length) store.delete(code);
        } else {
          me.key = null;
          if (room.phase !== 'done') {
            room.phase = 'done';
            room.result = { dishes: [], note: 'Một thành viên đã rời trận. Hãy tạo phòng mới.' };
          }
        }
        return { clear: true, state: { left: true } };
      default:
        requireThat(false, 400, 'Thao tác không hợp lệ.');
    }
    return { state: view(room, me, time) };
  }
  return { create, act, sweep };
}

function viewAfterTick(room, me, time) {
  tick(room, time);
  return view(room, me, time);
}
