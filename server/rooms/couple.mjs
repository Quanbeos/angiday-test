import { requireThat } from '../security.mjs';

export function match(room, member, likes) {
  requireThat(room.phase === 'couple' && !member.likes, 409, 'Lựa chọn đã khóa.');
  requireThat(Array.isArray(likes) && likes.length <= room.options.length &&
    new Set(likes).size === likes.length && likes.every(id => room.options.includes(id)));
  member.likes = [...likes];
  if (!room.members.every(m => m.likes)) return;
  const dishes = room.options.filter(d => room.members.every(m => m.likes.includes(d)));
  room.phase = 'done';
  room.result = { dishes, note: dishes.length ? 'Hai bạn cùng thích!' : 'Chưa có món trùng. Thử danh sách khác nhé.' };
  for (const m of room.members) delete m.likes;
}
