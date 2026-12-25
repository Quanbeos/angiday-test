import { draw } from '../../shared/catalog.mjs';
import { button, el, result } from '../common/ui.mjs';

export function solo(root, mode, list, previous) {
  if (!list.length) {
    root.replaceChildren(el('p', '', 'Chưa có món phù hợp. Hãy đổi bộ lọc.'));
    return;
  }
  const again = () => solo(root, mode, list, previous);
  function show(dish) {
    previous[mode] = dish.id;
    root.replaceChildren(result(dish, again));
  }
  if (mode === 'box') {
    root.replaceChildren(el('div', 'hero-symbol', '🎁'), el('h2', '', 'Hộp bí mật'),
      el('p', '', list.length + ' món đang chờ bạn khám phá.'),
      button('Mở hộp ngay', () => show(draw(list, previous.box))));
    return;
  }

  const pool = [...list];
  const choices = [];
  while (pool.length && choices.length < 6) {
    choices.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  const grid = el('div', 'claw-grid');
  const grab = button('Gắp món', () => show(choices[index]));
  let index = 0;
  function select(n) {
    index = (n + choices.length) % choices.length;
    [...grid.children].forEach((node, i) => node.setAttribute('aria-pressed', String(i === index)));
    grab.textContent = 'Gắp ' + choices[index].name;
  }
  choices.forEach((dish, i) => {
    const cell = button(dish.icon, () => select(i), 'tile');
    cell.title = dish.name;
    cell.setAttribute('aria-label', dish.name);
    grid.append(cell);
  });
  select(0);
  root.replaceChildren(el('h2', '', 'Gắp món'), el('p', '', 'Chạm để di chuyển cần gắp.'), grid,
    el('div', 'actions', button('←', () => select(index - 1), 'quiet'), grab,
      button('→', () => select(index + 1), 'quiet')), button('Đổi khay', again, 'text-btn'));
}
