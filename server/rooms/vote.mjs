import { requireThat } from '../security.mjs';

export function vote(room, member, round, choice) {
  requireThat(room.phase === 'vote' && !member.vote && round === room.round,
    409, 'Phiếu đã ghi nhận hoặc đã sang vòng khác.');
  requireThat(room.options.includes(choice));
  member.vote = choice;
  if (!room.members.every(m => m.vote)) return;

  const totals = new Map();
  for (const m of room.members) totals.set(m.vote, (totals.get(m.vote) ?? 0) + 1);
  const best = Math.max(...totals.values());
  const dishes = room.options.filter(d => totals.get(d) === best);
  if (dishes.length > 1 && room.round === 1) {
    room.round++;
    room.options = dishes;
    for (const m of room.members) m.vote = null;
    return;
  }
  room.phase = 'done';
  room.result = { dishes, note: dishes.length > 1 ? 'Đồng hạng sau hai lượt bình chọn.' : 'Cả hội đã chọn xong!' };
}
