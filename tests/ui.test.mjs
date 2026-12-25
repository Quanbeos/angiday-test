import test from 'node:test';
import assert from 'node:assert/strict';
import { solo } from '../web/player/solo.mjs';
import { roomClient } from '../web/player/room.mjs';
import { menu, settings } from '../server/settings.mjs';
import { rooms } from '../server/rooms/service.mjs';

// Mô phỏng tối thiểu các thao tác DOM mà bộ điều khiển sử dụng.
// Không kiểm tra kết xuất, bố cục hoặc chính sách cookie của trình duyệt.
class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.dataset = {};
  }
  append(...items) {
    for (const item of items) {
      if (typeof item === 'string') this.textContent = item;
      else this.children.push(item);
    }
  }
  replaceChildren(...items) { this.children = []; this.append(...items); }
  addEventListener(evt, fn) { this[evt] = fn; }
  setAttribute(name, value) { this[name] = value; }
  find(predicate) {
    if (predicate(this)) return this;
    for (const child of this.children) {
      const match = child.find(predicate);
      if (match) return match;
    }
  }
  querySelector(selector) {
    if (selector === 'details[open]') return this.find(e => e.tag === 'details' && e.open);
    throw new Error(selector);
  }
}
function fixture(t) {
  const nodes = new Map();
  function lookup(selector) {
    if (!nodes.has(selector)) nodes.set(selector, new Element('div'));
    return nodes.get(selector);
  }
  globalThis.document = { createElement: tag => new Element(tag), querySelector: lookup };
  t.after(() => { delete globalThis.document; });
  return lookup;
}

test('Hộp bí mật hiện kết quả, cho chốt và mở lại', t => {
  const root = fixture(t)('#play');
  const previous = {};
  solo(root, 'box', menu, previous);
  root.find(n => n.textContent === 'Mở hộp ngay').click();
  const first = previous.box;
  const pin = root.find(n => n.textContent === 'Chốt món');
  pin.click();
  assert(pin.disabled);
  root.find(n => n.textContent === 'Chọn lại').click();
  root.find(n => n.textContent === 'Mở hộp ngay').click();
  assert.notEqual(previous.box, first);
});
test('Gắp món chọn được bằng nút điều hướng và trả đúng tên', t => {
  const root = fixture(t)('#play');
  solo(root, 'claw', menu.slice(0, 2), {});
  const target = root.find(n => n.className === 'claw-grid').children[1].title;
  root.find(n => n.textContent === '→').click();
  root.find(n => n.textContent === 'Gắp ' + target).click();
  assert(root.find(n => n.tag === 'h2' && n.textContent === target));
});
test('Giữ món đang đánh dấu khi thành viên mới vào phòng', async t => {
  const lookup = fixture(t);
  const service = rooms(menu, settings());
  const input = { op: 'create', mode: 'vote', name: 'Hà', filter: { kind: 'all', budget: 0 } };
  const { key, state } = service.create(input);
  let poll;
  t.mock.method(globalThis, 'setInterval', callback => { poll = callback; return 1; });
  t.mock.method(globalThis, 'clearInterval', () => {});
  t.mock.method(globalThis, 'fetch', async () => Response.json(service.act(state.code, key, { op: 'state' }).state));
  const client = roomClient(menu, () => {});
  await client.enter(state.code, { op: 'state' });
  const root = lookup('#room');
  const details = root.find(n => n.tag === 'details');
  details.open = true;
  details.find(n => n.tag === 'input').checked = true;
  service.act(state.code, null, { op: 'join', name: 'An' });
  poll();
  await new Promise(resolve => setImmediate(resolve));
  assert(root.find(n => n.textContent === 'An'));
  assert.equal(root.querySelector('details[open]'), details);
  assert(details.find(n => n.tag === 'input').checked);
});
