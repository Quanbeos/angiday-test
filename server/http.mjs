import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { exact } from '../shared/rules.mjs';
import { menu } from './settings.mjs';
import { lifetime, rooms } from './rooms/service.mjs';
import { Problem, adminAccess, guard, headers, limiter, readJson, requireThat } from './security.mjs';

const types = { html: 'text/html', css: 'text/css', mjs: 'text/javascript' };
function assets(isAdmin) {
  const area = isAdmin ? 'admin' : 'player';
  const files = new Map();
  const paths = ['web/common/styles.css', 'web/common/api.mjs', 'web/common/ui.mjs',
    'shared/rules.mjs', 'web/' + area + '/index.html', 'web/' + area + '/app.mjs'];
  if (!isAdmin) paths.push('shared/catalog.mjs', 'web/player/solo.mjs', 'web/player/room.mjs');
  for (const path of paths) {
    const url = path.endsWith('index.html') ? '/' : '/' + path.replace(/^web\//, '');
    files.set(url, { type: types[path.split('.').at(-1)], source: readFileSync(new URL('../' + path, import.meta.url)) });
  }
  return files;
}

function adminAction(access, config, header, body, take) {
  if (body.op === 'login') {
    take('login', 5);
    requireThat(exact(body, ['op', 'key']));
    return access.login(body.key);
  }
  access.authorize(header);
  if (body.op === 'view' && exact(body, ['op'])) return config.view();
  if (body.op === 'save' && exact(body, ['op', 'rules', 'revision'])) return config.save(body.rules, body.revision);
  if (body.op === 'undo' && exact(body, ['op', 'revision'])) return config.undo(body.revision);
  if (body.op === 'logout' && exact(body, ['op'])) {
    access.logout();
    return { ok: true };
  }
  throw new Problem(400, 'Lệnh quản trị không hợp lệ.');
}

export function makeServer(config, { adminKey, now = Date.now } = {}) {
  const admin = adminKey !== undefined;
  const access = admin ? adminAccess(adminKey, now) : null;
  const games = admin ? null : rooms(menu, config, now);
  const files = assets(admin);
  const take = limiter(now);
  const timer = games && setInterval(games.sweep, 60000);
  timer?.unref();
  const server = createServer({
    maxHeaderSize: 8192, headersTimeout: 5000, requestTimeout: 10000,
    keepAliveTimeout: 3000, connectionsCheckingInterval: 1000
  }, async (req, res) => {
    headers(res);
    const json = (status, value) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(value));
    };
    try {
      guard(req);
      take('requests', 1800);
      const path = req.url;
      if (req.method === 'GET') {
        if (!admin && path === '/api/menu') return json(200, menu);
        const file = files.get(path);
        requireThat(file, 404, 'Không tìm thấy tài nguyên.');
        res.writeHead(200, { 'Content-Type': file.type + '; charset=utf-8' });
        return res.end(file.source);
      }
      requireThat(req.method === 'POST', 405, 'Phương thức không được hỗ trợ.');
      const roomPath = /^\/api\/rooms\/([A-F0-9]{12})$/.exec(path);
      requireThat(admin ? path === '/api/admin' : path === '/api/rooms' || roomPath, 404, 'Không tìm thấy.');
      const body = await readJson(req);
      if (admin) return json(200, adminAction(access, config, req.headers.authorization, body, take));
      if (body.op !== 'state') take('writes', 240);
      if (!roomPath || body.op === 'join') take('enter', 40);
      const key = /(?:^|;\s*)agd=([\w-]{43})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
      const out = roomPath ? games.act(roomPath[1], key, body) : games.create(body);
      if (out.key || out.clear) {
        const code = roomPath?.[1] ?? out.state.code;
        res.setHeader('Set-Cookie', 'agd=' + (out.key ?? '') + '; Path=/api/rooms/' + code +
          '; Max-Age=' + (out.clear ? 0 : lifetime / 1000) + '; HttpOnly; SameSite=Strict');
      }
      json(200, out.state);
    } catch (error) {
      if (res.destroyed || res.headersSent) return;
      if (!req.complete) res.setHeader('Connection', 'close');
      if (error instanceof Problem) json(error.status, { error: error.message });
      else json(500, { error: 'Không xử lý được yêu cầu.' });
    }
  });
  server.maxConnections = 80;
  server.on('close', () => clearInterval(timer));
  return server;
}
