import { exact } from './rules.mjs';

export function validateMenu(menu) {
  if (!Array.isArray(menu) || !menu.length) throw new Error('Kho món trống');
  const ids = new Set();
  for (const item of menu) {
    if (!exact(item, ['id', 'name', 'kind', 'price', 'icon', 'weapon']) ||
        typeof item.id !== 'string' || !/^[a-z0-9-]{2,40}$/.test(item.id) ||
        ids.has(item.id) || !['food', 'drink'].includes(item.kind) ||
        !Number.isSafeInteger(item.price) || item.price <= 0 ||
        ![item.icon, item.name, item.weapon].every(s => typeof s === 'string' && s.trim())) {
      throw new Error('Hồ sơ món trùng hoặc không hợp lệ');
    }
    ids.add(item.id);
  }
  return menu;
}

export function validFilter(filter) {
  return exact(filter, ['kind', 'budget']) && ['all', 'food', 'drink'].includes(filter.kind)
    && Number.isInteger(filter.budget) && filter.budget >= 0 && filter.budget <= 1000000;
}

// Giá chỉ dùng để minh họa. Kiểm tra theo mã món, không suy luận về dị ứng.
export function candidates(menu, filter, excluded = []) {
  if (!validFilter(filter)) return [];
  const avoid = new Set(excluded);
  return menu.filter(item => (filter.kind === 'all' || filter.kind === item.kind)
    && (!filter.budget || item.price <= filter.budget) && !avoid.has(item.id));
}

export function draw(list, previous, random = Math.random) {
  const options = list.length > 1 ? list.filter(d => d.id !== previous) : list;
  return options[Math.floor(random() * options.length)] ?? null;
}
