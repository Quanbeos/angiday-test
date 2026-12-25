import { randomInt } from 'node:crypto';
import { beats } from '../../shared/rules.mjs';
import { requireThat } from '../security.mjs';

export function openBattle(room, now) {
  requireThat(room.members.every(m => room.options.includes(m.dish)), 409, 'Chờ mọi người chọn món.');
  if (new Set(room.members.map(m => m.dish)).size === 1) {
    room.phase = 'done';
    room.result = { dishes: [room.members[0].dish], note: 'Cả hội cùng chọn một món!' };
    return;
  }
  room.phase = 'battle';
  room.round = 1;
  room.comparisons = 0;
  room.deadline = now + room.rules.seconds * 1000;
}

export function move(room, member, round, choice) {
  requireThat(room.phase === 'battle' && member.active && room.round === round && !member.move,
    409, 'Đã chọn hoặc hiệp đã kết thúc.');
  requireThat(typeof choice === 'string' && Object.hasOwn(beats, choice));
  member.move = choice;
}

function closeRound(room) {
  const active = room.members.filter(m => m.active);
  const played = active.filter(m => m.move);
  const bonus = room.round === room.rules.rounds ? 2 : 1;
  if (played.length > 1) room.comparisons++;
  for (const m of played) {
    const wins = played.filter(other => beats[m.move] === other.move).length;
    m.score += wins * bonus;
  }
  room.last = active.map(m => ({ name: m.name, move: m.move || 'Bỏ lượt', score: m.score }));
  for (const m of active) m.move = null;
  if (room.round >= room.rules.rounds) {
    const best = Math.max(...active.map(m => m.score));
    const leaders = active.filter(m => m.score === best);
    if (!room.comparisons) {
      room.phase = 'done';
      room.result = { dishes: [], note: 'Chưa có hiệp nào đủ hai người ra chiêu.' };
      return;
    }
    if (leaders.length === 1 || room.round >= room.rules.rounds + 2) {
      const winner = leaders[randomInt(leaders.length)];
      room.result = {
        dishes: [winner.dish],
        note: winner.name + (leaders.length > 1 ? ' thắng bốc thăm sau hai hiệp phụ.' : ' thắng với ' + best + ' điểm.')
      };
      room.phase = 'done';
      return;
    }
    for (const m of active) m.active = leaders.includes(m);
  }
  room.round++;
  room.deadline += room.rules.seconds * 1000;
}

export function tick(room, now) {
  while (room.phase === 'battle' && now >= room.deadline) closeRound(room);
}
