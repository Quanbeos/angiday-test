import test from 'node:test';
import assert from 'node:assert/strict';
import { adminAccess, limiter, sameKey, token, guard, readJson } from '../server/security.mjs';

test('Mã Admin ngẫu nhiên chỉ sử dụng một lần, đăng xuất thu hồi ngay', () => {
  const code = token();
  const access = adminAccess(code);
  assert.throws(() => access.authorize('Bearer ' + code), { status: 401 });
  const { session } = access.login(code);
  assert(!sameKey(code, session));
  assert.throws(() => access.login(code), { status: 401 });
  access.authorize('Bearer ' + session);
  access.logout();
  assert.throws(() => access.authorize('Bearer ' + session), { status: 401 });
});
test('Thời hạn mã Admin 5 phút, phiên 15 phút do máy chủ kiểm tra', () => {
  let time = 0;
  const code = token();
  const first = adminAccess(code, () => time);
  const second = adminAccess(code, () => time);
  const { session } = first.login(code);
  time = 300000;
  assert.throws(() => second.login(code), { status: 401 });
  first.authorize('Bearer ' + session);
  time = 900000;
  assert.throws(() => first.authorize('Bearer ' + session), { status: 401 });
});
test('Thiếu cấu hình mã quản trị không tự cấp quyền', () => {
  const access = adminAccess(undefined);
  assert.throws(() => access.login(undefined), { status: 401 });
  assert.throws(() => access.authorize(undefined), { status: 401 });
  assert(!sameKey('', ''));
});
test('Giới hạn tách nhóm và có thời điểm đặt lại', () => {
  let ms = 0;
  const take = limiter(() => ms);
  take('enter', 1);
  assert.throws(() => take('enter', 1), { status: 429 });
  take('read', 1);
  ms += 60000;
  take('enter', 1);
});
test('Chỉ nhận POST từ chính địa chỉ và cổng của tiến trình', () => {
  const host = '127.0.0.1:4380';
  const req = { method: 'POST', socket: { localPort: 4380 }, headers: { host } };
  assert.throws(() => guard(req), { status: 403 });
  req.headers.origin = 'http://127.0.0.1:4381';
  assert.throws(() => guard(req), { status: 403 });
  req.headers.origin = 'http://' + host;
  guard(req);
  req.headers.host = 'localhost:4380';
  assert.throws(() => guard(req), { status: 403 });
});
test('Giới hạn byte khi nhận dữ liệu nhiều phần', async () => {
  const stream = {
    headers: { 'content-type': 'application/json' },
    async *[Symbol.asyncIterator]() { yield Buffer.alloc(2000); yield Buffer.alloc(2100); }
  };
  await assert.rejects(readJson(stream), { status: 413 });
});
