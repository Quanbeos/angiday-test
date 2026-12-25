import { request } from '../common/api.mjs';
import { $, message, explain } from '../common/ui.mjs';
import { limits } from '../../shared/rules.mjs';

const login = $('#login');
const editor = $('#editor');
const call = body => request('/api/admin', body, key);
let key, revision, timer;
function lock() {
  clearTimeout(timer);
  key = null;
  editor.reset();
  editor.hidden = true;
  login.hidden = false;
}
function show(config) {
  if (!key) return;
  revision = config.revision;
  for (const [id, [min, max]] of Object.entries(limits)) {
    const input = editor.elements[id];
    Object.assign(input, { min, max, value: config.rules[id] });
  }
  $('#undo').disabled = !config.canUndo;
  $('#version').textContent = 'Phiên bản ' + revision;
  login.hidden = true;
  editor.hidden = false;
}
async function change(body) {
  try { show(await call(body)); message(); }
  catch (error) {
    if (error.status === 401) lock();
    explain(error);
  }
}
login.onsubmit = async event => {
  event.preventDefault();
  const oneTime = login.elements.key.value.trim();
  login.reset();
  try {
    const auth = await call({ op: 'login', key: oneTime });
    key = auth.session;
    timer = setTimeout(lock, Math.max(0, auth.expires - Date.now()));
    await change({ op: 'view' });
  } catch (error) { explain(error); }
};
editor.onsubmit = event => {
  event.preventDefault();
  const rules = Object.fromEntries([...new FormData(editor)].map(([k, v]) => [k, Number(v)]));
  change({ op: 'save', rules, revision });
};
$('#undo').onclick = () => change({ op: 'undo', revision });
$('#logout').onclick = async () => {
  try { await call({ op: 'logout' }); message('Đã đăng xuất. Khởi động lại máy chủ để lấy mã mới.'); }
  catch (error) { explain(error); }
  finally { lock(); }
};
window.addEventListener('pagehide', lock);
