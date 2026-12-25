import test from 'node:test';
import assert from 'node:assert/strict';
import { menu, settings } from '../server/settings.mjs';
import { candidates, draw, validateMenu } from '../shared/catalog.mjs';
import { validRules } from '../shared/rules.mjs';

test('Mỗi hồ sơ mẫu có mã duy nhất, biểu tượng và nhóm vũ khí', () => {
  assert.equal(validateMenu(menu).length, 30);
  assert.throws(() => validateMenu([...menu, menu[0]]));
  assert.throws(() => validateMenu([{ ...menu[0], weapon: '' }]));
});
test('Lọc theo ngân sách gồm cả mức trần và tôn trọng danh sách loại trừ', () => {
  const list = candidates(menu, { kind: 'drink', budget: 15000 }, ['tra-xanh']);
  assert.deepEqual(list.map(d => d.id), ['tra-tac']);
  assert.equal(candidates(menu, { kind: 'food', budget: 100 }).length, 0);
});
test('Bộ lọc sai không được tự mở rộng lựa chọn', () => {
  for (const budget of [-10, 0.5, '50000', null, 2000000]) {
    assert.deepEqual(candidates(menu, { kind: 'all', budget }), []);
  }
});
test('Hộp tránh lặp, không lỗi với một món hay danh sách rỗng', () => {
  assert.equal(draw(menu, menu[0].id, () => 0), menu[1]);
  assert.equal(draw([menu[0]], menu[0].id), menu[0]);
  assert.equal(draw([]), null);
});
test('Luật không chấp nhận trường thừa, số âm, số lẻ hoặc thời gian quá ngắn', () => {
  const { rules } = settings().view();
  assert(validRules(rules));
  for (const diff of [{ rounds: 0 }, { seconds: 4 }, { maxPlayers: 11 }, { bonus: 9 }, { rounds: 2.1 }]) {
    assert(!validRules({ ...rules, ...diff }));
  }
});
test('Chỉnh cấu hình chống ghi đè phiên bản cũ và hoàn tác được 1 bước', () => {
  const config = settings();
  const origin = config.view();
  const newer = config.save({ ...origin.rules, seconds: 7 }, origin.revision);
  assert.equal(newer.revision, 2);
  assert.throws(() => config.save(origin.rules, 1), { status: 409 });
  assert.throws(() => config.save({ ...origin.rules, rounds: 12 }, 2), { status: 400 });
  assert.deepEqual(config.undo(2).rules, origin.rules);
  assert.throws(() => config.undo(3), { status: 409 });
});
