import { modes } from '../../shared/rules.mjs';
import { candidates } from '../../shared/catalog.mjs';
import { request } from '../common/api.mjs';
import { $, el, button, message, explain } from '../common/ui.mjs';
import { roomClient } from './room.mjs';
import { solo } from './solo.mjs';

const info = {
  box: ['🎁', 'Mở hộp để nhận một món ngẫu nhiên. Nếu còn lựa chọn khác, lần mở kế tiếp sẽ tránh món vừa hiện.'],
  battle: ['🏆', 'Mỗi người chọn một món. Đánh thắng Phá, Phá thắng Đỡ, Đỡ thắng Đánh. Mỗi đối thủ bị thắng mang lại 1 điểm, hiệp chính cuối nhân đôi. Bỏ lượt không tính điểm. Nếu hòa, đấu tối đa 2 hiệp phụ rồi bốc thăm giữa những người dẫn đầu.'],
  vote: ['🗳️', 'Mỗi thành viên có một phiếu. Khi đủ phiếu, các món dẫn đầu bằng điểm sẽ được bỏ phiếu lại một lần. Nếu vẫn hòa, nhóm nhận danh sách đồng hạng.'],
  couple: ['💕', 'Hai người đánh dấu các món mình thích. Sau khi cả hai gửi, chỉ món được cả hai chọn xuất hiện trong kết quả.'],
  claw: ['🕹️', 'Chạm vào một món hoặc dùng mũi tên để chọn ô, sau đó bấm Gắp. Đổi khay để xem các món khác.']
};
const previous = {};
let mode = 'box';
let menu;
let client;
const filter = () => ({ kind: $('#kind').value, budget: Number($('#budget').value) });
const play = $('#play');
const join = $('#join-form');

function render() {
  message();
  for (const child of $('#modes').children) {
    child.setAttribute('aria-pressed', String(child.dataset.mode === mode));
  }
  const list = candidates(menu, filter());
  if (['box', 'claw'].includes(mode)) return solo(play, mode, list, previous);
  const name = el('input');
  name.placeholder = 'Biệt danh của bạn';
  name.setAttribute('aria-label', 'Biệt danh của bạn');
  name.required = true;
  name.maxLength = 24;
  const create = el('button', 'primary', 'Tạo phòng');
  const form = el('form', 'create', name, create);
  form.onsubmit = async event => {
    event.preventDefault();
    create.disabled = true;
    try { await client.enter('', { op: 'create', name: name.value, filter: filter(), mode }); }
    catch (error) { explain(error); }
    finally { create.disabled = false; }
  };
  play.replaceChildren(el('div', 'hero-symbol', info[mode][0]), el('h2', '', modes[mode]),
    el('p', '', mode === 'couple' ? 'Cùng chọn món yêu thích, giữ kín từng lựa chọn.' :
      mode === 'vote' ? 'Mỗi người một phiếu, cả hội cùng chọn.' : 'Món nào thắng, cả hội ăn món đó!'), form);
}

async function start() {
  menu = await request('/api/menu');
  client = roomClient(menu, render);
  for (const [id, title] of Object.entries(modes)) {
    const tab = button('', () => { mode = id; render(); }, 'mode');
    tab.dataset.mode = id;
    tab.append(el('span', 'icon', info[id][0]), el('span', '', title));
    $('#modes').append(tab);
  }
  $('#kind').onchange = $('#budget').onchange = render;
  $('#help').onclick = () => {
    const current = client.mode() || mode;
    $('#guide-title').textContent = modes[current];
    $('#instructions').textContent = info[current][1];
    $('#guide').showModal();
  };
  $('#close').onclick = () => $('#guide').close();
  $('#join').onclick = () => {
    $('#join-error').textContent = '';
    $('#entry').showModal();
  };
  $('#cancel').onclick = () => $('#entry').close();
  join.onsubmit = async event => {
    event.preventDefault();
    const details = new FormData(join);
    const submit = join.querySelector('.primary');
    submit.disabled = true;
    try {
      await client.enter(details.get('code').toUpperCase(), { op: 'join', name: details.get('name') });
      $('#entry').close();
    } catch (error) { $('#join-error').textContent = error.status ? error.message : 'Không thể kết nối.'; }
    finally { submit.disabled = false; }
  };
  render();
  await client.resume();
}
start().catch(explain);
