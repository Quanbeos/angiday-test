import { modes, beats } from '../../shared/rules.mjs';
import { request } from '../common/api.mjs';
import { $, button, el, explain, message, price } from '../common/ui.mjs';

const endpoint = '/api/rooms';
const saved = 'angiday-room';
const confirmLeave = 'Rời phòng trong lúc chơi sẽ kết thúc trận của cả nhóm. Bạn muốn rời phòng?';

export function roomClient(menu, home) {
  const root = $('#room');
  const byId = id => menu.find(d => d.id === id);
  const description = id => {
    const d = byId(id);
    return d.icon + ' ' + d.name + ' · ' + price(d.price);
  };
  const picks = new Set();
  let state, signature, timer, pending = false, generation = 0;
  function show(next) {
    const stamp = JSON.stringify({ ...next, remaining: undefined });
    state = next;
    if (signature !== stamp) {
      signature = stamp;
      paint();
    }
    const clock = $('#clock');
    if (clock) clock.textContent = Math.ceil(next.remaining / 1000) + ' giây';
  }
  function active(next) {
    generation++;
    picks.clear();
    signature = null;
    message();
    $('#home').hidden = $('#join').hidden = true;
    root.hidden = false;
    show(next);
    try { sessionStorage.setItem(saved, next.code); } catch { /* Chơi không lưu. */ }
    clearInterval(timer);
    timer = setInterval(() => {
      if (state && state.phase !== 'done') send({ op: 'state' });
    }, 600);
  }
  function reset() {
    generation++;
    clearInterval(timer);
    state = null;
    root.hidden = true;
    root.replaceChildren();
    $('#home').hidden = $('#join').hidden = false;
    try { sessionStorage.removeItem(saved); } catch { /* Không có bộ nhớ. */ }
    home();
  }
  async function send(body) {
    if (!state) return;
    const poll = body.op === 'state';
    if (pending && poll) return;
    if (pending && !poll && pending !== 'state') return;
    const turn = ++generation;
    pending = body.op;
    if (!poll) message();
    try {
      const value = await request(endpoint + '/' + state.code, body);
      if (turn !== generation) return;
      if (value.left) return reset();
      if (body.op === 'avoid') {
        const draft = root.querySelector('details[open]');
        if (draft) draft.open = false;
      }
      show(value);
      if (poll && $('#message').dataset.reconnect === '1') message();
      $('#message').dataset.reconnect = '0';
    } catch (error) {
      if (turn !== generation) return;
      if (error.status === 404) reset();
      $('#message').dataset.reconnect = error.status ? '0' : '1';
      explain(error);
    } finally {
      if (turn === generation || !state) pending = false;
    }
  }
  function paint() {
    const s = state;
    // Nếu roster thay đổi trong lúc người dùng chọn món, giữ nguyên danh sách đang sửa.
    const draft = root.querySelector('details[open]');
    const leave = button('Rời phòng', () => {
      if (['lobby', 'done'].includes(s.phase) || window.confirm(confirmLeave)) send({ op: 'leave' });
    }, 'quiet');
    const heading = el('div', 'intro', el('h1', '', modes[s.mode]), leave);
    const roster = el('div', 'roster', el('h3', '', 'Mã phòng'), el('strong', 'code', s.code),
      button('Sao chép mã', async event => {
        const target = event.currentTarget;
        try { await navigator.clipboard.writeText(s.code); target.textContent = 'Đã sao chép'; }
        catch { message('Chọn và sao chép mã phòng phía trên.'); }
      }, 'quiet'));
    s.members.forEach((m, i) => {
      const label = m.name + (m.name === s.me.name ? ' (bạn)' : '') + (!i ? ' · Chủ phòng' : (s.phase === 'lobby' && m.ready ? ' · Sẵn sàng' : ''));
      const detail = m.dish ? byId(m.dish).name + ' · ' + m.score + ' điểm' : '';
      roster.append(el('div', 'person', el('b', '', label), el('small', '', detail)));
    });
    const stage = el('div', 'stage compact');
    if (s.phase === 'lobby') {
      stage.append(el('h2', '', 'Phòng chờ'), el('p', '', s.options.length + ' món phù hợp · ' +
        (s.filter.budget ? 'Tối đa ' + price(s.filter.budget) : 'Mọi mức giá')));
      const avoid = el('details', '', el('summary', '', 'Loại món khỏi phòng (' + s.me.avoid.length + ')'));
      const choices = el('div', 'pick-list');
      for (const id of s.base) {
        const input = el('input');
        input.type = 'checkbox';
        input.value = id;
        input.checked = s.me.avoid.includes(id);
        choices.append(el('label', 'check', input, description(id)));
      }
      avoid.append(choices, button('Áp dụng', () => {
        const ids = [...choices.querySelectorAll('input:checked')].map(c => c.value);
        send({ op: 'avoid', ids });
      }, 'quiet'));
      const details = draft ?? avoid;
      if (!s.me.ready) stage.append(details);
      function confirmList(body) {
        if (details.open) return message('Hãy áp dụng hoặc đóng danh sách loại trừ trước.');
        send({ ...body, version: s.version });
      }
      if (s.mode === 'battle') {
        stage.append(el('p', '', s.rules.rounds + ' hiệp · ' + s.rules.seconds + ' giây mỗi hiệp'));
        const select = el('select');
        select.setAttribute('aria-label', 'Chiến binh');
        select.add(new Option('Chọn chiến binh của bạn', ''));
        for (const id of s.options) select.add(new Option(description(id), id));
        select.value = s.me.dish ?? '';
        select.disabled = s.me.ready;
        select.onchange = () => {
          if (select.value) send({ op: 'dish', id: select.value });
          else select.value = s.me.dish ?? '';
        };
        stage.append(select);
      }
      if (s.me.host) {
        const start = button('Bắt đầu', () => confirmList({ op: 'start' }));
        start.disabled = s.members.length < 2 || !s.options.length || !s.members.slice(1).every(m => m.ready) ||
          (s.mode === 'battle' && !s.members.every(m => m.dish));
        stage.append(start);
        if (start.disabled) stage.append(el('small', '', !s.options.length ? 'Hãy kiểm tra món loại trừ.' :
          s.members.length < 2 ? 'Mời thêm người bằng mã phòng.' : 'Chờ chọn món và xác nhận sẵn sàng.'));
      } else {
        const ready = button(s.me.ready ? 'Hủy sẵn sàng' : 'Tôi đã sẵn sàng',
          () => confirmList({ op: 'ready', ready: !s.me.ready }));
        ready.disabled = !s.options.length || (s.mode === 'battle' && !s.me.dish);
        stage.append(ready);
        if (s.me.ready) stage.append(el('small', '', 'Đang chờ chủ phòng bắt đầu.'));
      }
    } else if (s.phase === 'done') {
      stage.append(el('h2', '', 'Kết quả'), el('p', '', s.result.note));
      for (const id of s.result.dishes) {
        stage.append(button('Chốt ' + description(id), () => {
          stage.replaceChildren(el('h2', '', 'Bạn đã chốt'), el('p', '', description(id)));
        }, 'quiet'));
      }
    } else if (s.phase === 'battle') {
      const clock = el('strong', 'clock');
      clock.id = 'clock';
      stage.append(el('h2', '', s.round <= s.rules.rounds ? 'Hiệp ' + s.round : 'Hiệp phụ ' + (s.round - s.rules.rounds)), clock);
      if (!s.me.active) stage.append(el('p', '', 'Đang xem hiệp phụ.'));
      else if (s.me.locked) stage.append(el('p', '', 'Đã khóa chiêu. Chờ hết giờ.'));
      else {
        const controls = el('div', 'actions');
        for (const choice of Object.keys(beats)) {
          controls.append(button(choice, () => send({ op: 'move', round: s.round, choice })));
        }
        stage.append(controls, el('small', '', 'Đánh thắng Phá · Phá thắng Đỡ · Đỡ thắng Đánh'));
      }
    } else if (s.me.locked) {
      stage.append(el('h2', '', 'Đã gửi lựa chọn'), el('p', '', 'Đợi mọi người chọn xong nhé.'));
    } else {
      const voting = s.phase === 'vote';
      stage.append(el('h2', '', voting ? (s.round === 1 ? 'Bỏ phiếu' : 'Bỏ phiếu lại') : 'Món bạn thích'));
      const list = el('div', 'pick-list');
      for (const id of s.options) {
        if (voting) list.append(button(description(id), () => send({ op: 'vote', round: s.round, choice: id }), 'quiet'));
        else {
          const input = el('input');
          input.type = 'checkbox';
          input.checked = picks.has(id);
          input.onchange = () => input.checked ? picks.add(id) : picks.delete(id);
          list.append(el('label', 'check', input, description(id)));
        }
      }
      stage.append(list);
      if (!voting) stage.append(button('Gửi lựa chọn', () => send({ op: 'likes', ids: [...picks] })));
    }
    if (s.last.length) stage.append(el('small', '', 'Hiệp vừa xong · ' + s.last.map(m => m.name + ' ' + m.move).join(' · ')));
    if (s.phase !== 'lobby' && draft) {
      message('Phòng đã bắt đầu. Các thay đổi chưa áp dụng sẽ không có hiệu lực.');
    }
    root.replaceChildren(heading, el('div', 'layout', roster, stage));
  }

  let entering = false;
  return {
    mode: () => state?.mode,
    async enter(code, body) {
      if (entering || state) return;
      entering = true;
      try { active(await request(endpoint + (code ? '/' + code : ''), body)); }
      finally { entering = false; }
    },
    async resume() {
      let code;
      try { code = sessionStorage.getItem(saved); } catch { return; }
      if (!/^[A-F0-9]{12}$/.test(code ?? '')) return;
      try { await this.enter(code, { op: 'state' }); }
      catch (error) { reset(); explain(error); }
    }
  };
}
