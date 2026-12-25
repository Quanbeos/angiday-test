import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { makeServer } from '../server/http.mjs';
import { settings } from '../server/settings.mjs';
import { token } from '../server/security.mjs';

async function serverFor(t, config = settings(), adminKey) {
  const server = makeServer(config, { adminKey });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => {
    server.close(resolve);
    server.closeAllConnections();
  }));
  const origin = 'http://127.0.0.1:' + server.address().port;
  return {
    get: path => fetch(origin + path),
    post: (path, payload, extra = {}) => fetch(origin + path, {
      method: 'POST', headers: { origin, 'content-type': 'application/json', ...extra },
      body: typeof payload === 'string' ? payload : JSON.stringify(payload)
    })
  };
}
const newVote = { op: 'create', name: 'An', mode: 'vote', filter: { kind: 'food', budget: 45000 } };
const cookieOf = res => res.headers.get('set-cookie').split(';')[0];

test('Chỉ phát tài nguyên giao diện đã khai báo và gửi tiêu đề bảo vệ', async t => {
  const web = await serverFor(t);
  for (const path of ['/', '/player/solo.mjs', '/player/app.mjs', '/player/room.mjs', '/shared/catalog.mjs',
    '/common/ui.mjs', '/common/api.mjs', '/common/styles.css', '/shared/rules.mjs', '/api/menu']) {
    const res = await web.get(path);
    assert.equal(res.status, 200, path);
    assert(res.headers.get('content-security-policy').includes("frame-ancestors 'none'"));
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert(!res.headers.has('access-control-allow-origin'));
    assert((await res.text()).length);
  }
  for (const path of ['/server/main.mjs', '/docs/security.md', '/data/menu.json', '/admin/app.mjs', '/package.json']) {
    assert.equal((await web.get(path)).status, 404, path);
  }
  assert.equal((await web.post('/api/admin', { op: 'view' })).status, 404);
});
test('Không xử lý yêu cầu sai định dạng, quá lớn hoặc khác nguồn', async t => {
  const web = await serverFor(t);
  const post = (...args) => web.post('/api/rooms', ...args);
  assert.equal((await post(newVote, { origin: 'https://example.org' })).status, 403);
  assert.equal((await post(newVote, { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await post('[')).status, 400);
  assert.equal((await post([])).status, 400);
  assert.equal((await post({ ...newVote, name: 'A'.repeat(4097) })).status, 413);
  assert.equal((await post(newVote)).status, 200);
});
test('Hai phiên riêng bỏ phiếu, yêu cầu đồng thời chỉ tính một lần', async t => {
  const web = await serverFor(t);
  const first = await web.post('/api/rooms', newVote);
  const { code } = await first.json();
  const path = '/api/rooms/' + code;
  const cookie = cookieOf(first);
  assert.match(first.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  assert(first.headers.get('set-cookie').includes('Path=' + path + ';'));
  assert.equal((await web.post(path, { op: 'state' })).status, 404);
  const friend = await web.post(path, { op: 'join', name: 'Bình' });
  const other = cookieOf(friend);
  assert.notEqual(cookie, other);
  assert.equal((await web.post(path, { op: 'start', version: 1 }, { cookie: other })).status, 403);
  assert.equal((await web.post(path, { op: 'start', version: 1 }, { cookie })).status, 409);
  const ready = { op: 'ready', version: 1, ready: true };
  assert.equal((await web.post(path, ready, { cookie: other })).status, 200);
  assert.equal((await web.post(path, { op: 'start', version: 1 }, { cookie })).status, 200);
  const vote = { op: 'vote', round: 1, choice: 'pho-bo' };
  const results = await Promise.all([web.post(path, vote, { cookie }), web.post(path, vote, { cookie })]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  const outcome = await web.post(path, vote, { cookie: other });
  assert.deepEqual((await outcome.json()).result.dishes, ['pho-bo']);
  const quit = await web.post(path, { op: 'leave' }, { cookie });
  assert.match(quit.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await web.post(path, { op: 'state' }, { cookie })).status, 404);
});
test('Cổng Admin chỉ thay đổi cấu hình khi phiên hợp lệ và đúng phiên bản', async t => {
  const config = settings();
  const key = token();
  const admin = await serverFor(t, config, key);
  const web = await serverFor(t, config);
  const path = '/api/admin';
  assert.equal((await admin.get('/player/app.mjs')).status, 404);
  assert.equal((await admin.post('/api/rooms', newVote)).status, 404);
  assert(!(await (await admin.get('/')).text()).includes(key));
  assert.equal((await admin.post(path, { op: 'view' })).status, 401);
  const login = await admin.post(path, { op: 'login', key });
  assert.equal(login.status, 200);
  const auth = { authorization: 'Bearer ' + (await login.json()).session };
  const rules = { seconds: 9, rounds: 2, maxPlayers: 4 };
  const edit = { op: 'save', revision: 1, rules };
  assert.equal((await admin.post(path, edit)).status, 401);
  assert.equal((await admin.post(path, edit, auth)).status, 200);
  assert.equal((await admin.post(path, edit, auth)).status, 409);
  assert.deepEqual((await (await web.post('/api/rooms', newVote)).json()).rules, rules);
  const undo = await admin.post(path, { op: 'undo', revision: 2 }, auth);
  assert.equal((await undo.json()).rules.seconds, 5);
  await admin.post(path, { op: 'logout' }, auth);
  assert.equal((await admin.post(path, { op: 'view' }, auth)).status, 401);
});
