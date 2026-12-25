import { readFileSync } from 'node:fs';
import { validateMenu } from '../shared/catalog.mjs';
import { validRules } from '../shared/rules.mjs';
import { requireThat } from './security.mjs';

const load = name => JSON.parse(readFileSync(new URL('../data/' + name + '.json', import.meta.url), 'utf8'));
export const menu = validateMenu(load('menu'));

export function settings() {
  let rules = load('rules');
  if (!validRules(rules)) throw new Error('Cần sửa data/rules.json trước khi chạy.');
  let previous;
  let revision = 1;
  const view = () => ({ rules: { ...rules }, revision, canUndo: Boolean(previous) });
  return {
    view,
    save(next, base) {
      requireThat(base === revision, 409, 'Đã có bản mới. Hãy tải lại cấu hình.');
      requireThat(validRules(next), 400, 'Luật chơi ngoài phạm vi cho phép.');
      previous = rules;
      rules = { ...next };
      revision++;
      return view();
    },
    undo(base) {
      requireThat(previous && base === revision, 409, 'Không thể khôi phục phiên bản này.');
      rules = previous;
      previous = undefined;
      revision++;
      return view();
    }
  };
}
