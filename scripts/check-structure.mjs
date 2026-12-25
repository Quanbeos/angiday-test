import { readdirSync, readFileSync, lstatSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../', import.meta.url));
const expected = {
  '': ['.gitignore', 'README.md', 'package.json', 'start.cmd'],
  docs: ['architecture.md', 'security.md', 'verification.md'],
  data: ['menu.json', 'rules.json'],
  shared: ['catalog.mjs', 'rules.mjs'],
  server: ['main.mjs', 'http.mjs', 'settings.mjs', 'security.mjs'],
  'server/rooms': ['service.mjs', 'battle.mjs', 'vote.mjs', 'couple.mjs'],
  'web/player': ['index.html', 'app.mjs', 'solo.mjs', 'room.mjs'],
  'web/admin': ['index.html', 'app.mjs'],
  'web/common': ['api.mjs', 'ui.mjs', 'styles.css'],
  scripts: ['check-structure.mjs'],
  tests: ['catalog.test.mjs', 'rooms.test.mjs', 'http.test.mjs', 'security.test.mjs', 'ui.test.mjs']
};
const names = new Set(Object.entries(expected).flatMap(([dir, files]) => files.map(f => join(root, dir, f))));
const skip = new Set(['.git', 'node_modules', '.local', 'coverage', '.DS_Store']);
function walk(dir) {
  for (const f of readdirSync(dir)) {
    if (skip.has(f)) continue;
    const path = join(dir, f);
    const stat = lstatSync(path);
    assert(!stat.isSymbolicLink(), 'Liên kết ngoài danh sách: ' + f);
    if (stat.isDirectory()) { walk(path); continue; }
    assert(names.has(path), 'Tệp ngoài danh sách: ' + relative(root, path));
  }
}
walk(root);
for (const path of names) {
  const source = readFileSync(path, 'utf8');
  assert(source.trim(), 'Tệp trống: ' + path);
  if (path.endsWith('.json')) JSON.parse(source);
  if (!path.endsWith('.mjs')) continue;
  execFileSync(process.execPath, ['--check', path]);
  const browser = /^(web|shared)\//.test(relative(root, path).replaceAll('\\', '/'));
  for (const [, id] of source.matchAll(/(?:from\s+|import\s*)['"]([^'"]+)['"]/g)) {
    if (!browser && id.startsWith('node:')) continue;
    const dest = resolve(dirname(path), id);
    assert(names.has(dest), 'Thiếu module: ' + id);
    if (browser) assert(/^(web|shared)\//.test(relative(root, dest).replaceAll('\\', '/')), 'Import sai lớp: ' + id);
  }
  if (browser) assert(!/\b(innerHTML|outerHTML|eval|insertAdjacentHTML)\b/.test(source));
}
console.log('Đã kiểm tra cấu trúc, cú pháp và import của ' + names.size + ' tệp.');
