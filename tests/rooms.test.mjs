import test from 'node:test';
import assert from 'node:assert/strict';
import { rooms, lifetime } from '../server/rooms/service.mjs';
import { settings, menu } from '../server/settings.mjs';

function group(mode = 'battle') {
  let time = 0;
  const config = settings();
  const api = rooms(menu, config, () => time);
  const create = { op: 'create', mode, name: 'Quân', filter: { kind: 'all', budget: 0 } };
  const { key, state } = api.create(create);
  const code = state.code;
  function actor(secret) {
    return (op = 'state', fields = {}) => api.act(code, secret, { op, ...fields }).state;
  }
  const join = name => actor(api.act(code, null, { op: 'join', name }).key);
  const a = actor(key);
  const b = join('Linh');
  const start = () => {
    if (mode === 'battle') {
      a('dish', { id: 'pho-bo' });
      b('dish', { id: 'com-tam' });
    }
    b('ready', { version: b().version, ready: true });
    return a('start', { version: a().version });
  };
  const play = (round, left, right) => {
    a('move', { round, choice: left });
    b('move', { round, choice: right });
    time += 5000;
    return a();
  };
  return { api, key, code, config, a, b, start, play, join, create, advance: ms => { time += ms; } };
}

test('Mã phòng không cấp quyền đọc, chủ phòng có quyền riêng', () => {
  const g = group();
  assert.throws(() => g.api.act(g.code, undefined, { op: 'state' }), { status: 404 });
  assert.throws(() => g.b('start', { version: 1 }), { status: 403 });
  assert.throws(() => g.a('start', { version: g.a().version }), { status: 409 });
  assert.equal(g.a().me.host, true);
  assert.equal(g.b().me.host, false);
  assert(!JSON.stringify(g.a()).includes(g.key));
});
test('Phiên thuộc phòng khác không truy cập được phòng hiện tại', () => {
  const g = group();
  const other = g.api.create(g.create);
  assert.throws(() => g.api.act(g.code, other.key, { op: 'state' }), { status: 404 });
});
test('Một thành viên vào lại cùng phiên không chiếm thêm chỗ', () => {
  const g = group('couple');
  const out = g.api.act(g.code, g.key, { op: 'join', name: 'Quân' });
  assert.equal(out.state.members.length, 2);
  assert.throws(() => g.join('Người thứ ba'), { status: 409 });
});
test('Từ chối biệt danh trùng, dữ liệu thừa và tên không hợp lệ', () => {
  const g = group();
  assert.throws(() => g.join('  LINH  '), { status: 409 });
  assert.throws(() => g.join(''), { status: 400 });
  assert.throws(() => g.a('dish', { id: 'com-tam', score: 42 }), { status: 400 });
  assert.equal(g.a().members[0].score, 0);
});
test('Giới hạn phòng mười người, từ chối tham gia sau khi bắt đầu', () => {
  const g = group('vote');
  for (let n = 3; n <= 10; n++) g.join('Bạn ' + n)('ready', { version: 1, ready: true });
  assert.throws(() => g.join('Thêm'), { status: 409 });
  g.start();
  assert.throws(() => g.join('Muộn'), { status: 409 });
});
test('Đổi luật Admin không làm thay đổi luật của phòng đang mở', () => {
  const g = group();
  g.config.save({ rounds: 4, seconds: 6, maxPlayers: 5 }, 1);
  assert.equal(g.a().rules.seconds, 5);
  assert.equal(g.api.create(g.create).state.rules.seconds, 6);
});
test('Loại món làm mất hiệu lực lựa chọn cũ và chặn món ngoài danh sách', () => {
  const g = group();
  g.a('dish', { id: 'pho-bo' });
  g.b('avoid', { ids: ['pho-bo'] });
  assert.equal(g.a().me.dish, null);
  assert.throws(() => g.a('dish', { id: 'pho-bo' }), { status: 400 });
  assert.throws(() => g.a('dish', { id: 'khong-co' }), { status: 400 });
  assert.deepEqual(g.a().me.avoid, []);
});
test('Không bắt đầu khi danh sách chung rỗng', () => {
  const g = group('vote');
  g.a('avoid', { ids: g.a().base });
  assert.throws(() => g.start(), { status: 409 });
  g.a('avoid', { ids: [] });
  assert.equal(g.start().phase, 'vote');
});
test('Chuyển chủ phòng khi chủ rời phòng chờ, thu hồi phiên ngay', () => {
  const g = group();
  g.b('dish', { id: 'pho-bo' });
  g.b('ready', { version: 1, ready: true });
  g.a('leave');
  assert.throws(() => g.a(), { status: 404 });
  assert.equal(g.b().me.host, true);
  assert.equal(g.b().me.ready, false);
  g.b('leave');
  assert.throws(() => g.b(), { status: 404 });
});
test('Rời khi đang chơi kết thúc trận có thông báo', () => {
  const g = group('vote');
  g.start();
  g.b('leave');
  assert.deepEqual(g.a().result.dishes, []);
  assert.throws(() => g.b(), { status: 404 });
});
test('Phòng hết hạn đúng hạn kể cả khi chưa chạy dọn dẹp', () => {
  const g = group();
  g.advance(lifetime);
  assert.throws(() => g.a(), { status: 404 });
  g.api.sweep();
  assert.throws(() => g.b(), { status: 404 });
});
test('Cùng chọn một món được chốt ngay', () => {
  const g = group();
  for (const p of [g.a, g.b]) p('dish', { id: 'banh-mi' });
  g.b('ready', { version: 1, ready: true });
  assert.deepEqual(g.a('start', { version: g.a().version }).result.dishes, ['banh-mi']);
});
test('Khóa chiêu, không tiết lộ trước giờ đóng hiệp, không nhận lại lượt cũ', () => {
  const g = group();
  g.start();
  const data = { round: 1, choice: 'Đánh' };
  g.a('move', data);
  assert(!JSON.stringify(g.b()).includes('Đánh'));
  assert.throws(() => g.a('move', data), { status: 409 });
  g.advance(5000);
  assert.throws(() => g.b('move', data), { status: 409 });
  assert.equal(g.b().round, 2);
  assert.equal(g.b().members[0].score, 0);
  assert.equal(g.b().me.locked, false);
});
test('Ba hiệp, hiệp cuối nhân đôi, chặn thay đổi sau trận', () => {
  const g = group();
  g.start();
  g.play(1, 'Đánh', 'Phá');
  g.play(2, 'Đỡ', 'Phá');
  const s = g.play(3, 'Đỡ', 'Đánh');
  assert.deepEqual(s.members.map(m => m.score), [3, 1]);
  assert.deepEqual(s.result.dishes, ['pho-bo']);
  assert.throws(() => g.a('move', { round: 3, choice: 'Đánh' }), { status: 409 });
});
test('Bốn người, mỗi lần thắng một đối thủ được một điểm', () => {
  const g = group();
  const third = g.join('Mai'), fourth = g.join('Huy');
  third('dish', { id: 'ga-ran' });
  fourth('dish', { id: 'com-tam' });
  third('ready', { version: 1, ready: true });
  fourth('ready', { version: 1, ready: true });
  g.start();
  [g.a, g.b, third, fourth].forEach((p, i) => p('move', { round: 1, choice: ['Đánh','Phá','Phá','Đỡ'][i] }));
  g.advance(5000);
  assert.deepEqual(g.a().members.map(m => m.score), [2, 1, 1, 1]);
});
test('Hòa liên tục kết thúc sau đúng hai hiệp phụ', () => {
  const g = group();
  g.start();
  for (let i = 1; i <= 5; i++) g.play(i, 'Đánh', 'Đánh');
  assert.equal(g.a().phase, 'done');
  assert.match(g.a().result.note, /bốc thăm/);
});
test('Không tuyên bố người thắng nếu mọi người đều bỏ lượt', () => {
  const g = group();
  g.start();
  g.advance(15000);
  assert.deepEqual(g.a().result.dishes, []);
});
test('Phiếu kín, mỗi người một phiếu, chỉ bình chọn lại giữa các món hòa', () => {
  const g = group('vote');
  g.start();
  const ballot = { round: 1, choice: 'pho-bo' };
  g.a('vote', ballot);
  assert.throws(() => g.a('vote', ballot), { status: 409 });
  assert(!Object.hasOwn(g.b().members[0], 'vote'));
  g.b('vote', { round: 1, choice: 'banh-mi' });
  assert.deepEqual(g.a().options, ['pho-bo', 'banh-mi']);
  assert.throws(() => g.a('vote', ballot), { status: 409 });
  assert.throws(() => g.a('vote', { round: 2, choice: 'ga-ran' }), { status: 400 });
  for (const p of [g.a, g.b]) p('vote', { round: 2, choice: 'pho-bo' });
  assert.deepEqual(g.b().result.dishes, ['pho-bo']);
});
test('Cặp đôi chỉ thấy phần giao, không thấy lượt thích riêng', () => {
  const g = group('couple');
  g.start();
  const before = g.b();
  g.a('likes', { ids: ['banh-mi', 'pho-bo'] });
  assert.deepEqual(g.b(), before);
  assert.throws(() => g.a('likes', { ids: [] }), { status: 409 });
  g.b('likes', { ids: ['pho-bo', 'tra-sua'] });
  assert.deepEqual(g.a().result.dishes, ['pho-bo']);
});
test('Kết quả rỗng là hợp lệ, không gợi ý cưỡng ép', () => {
  const g = group('couple');
  g.start();
  g.a('likes', { ids: [] });
  g.b('likes', { ids: ['tra-sua'] });
  assert.deepEqual(g.a().result.dishes, []);
});
test('Thay đổi tập món hủy sẵn sàng, chặn xác nhận theo bộ lọc cũ', () => {
  const g = group('vote');
  g.b('ready', { version: 1, ready: true });
  g.a('avoid', { ids: ['banh-mi'] });
  assert.equal(g.b().me.ready, false);
  assert.throws(() => g.b('ready', { version: 1, ready: true }), { status: 409 });
  assert.throws(() => g.a('start', { version: 2 }), { status: 409 });
  g.b('ready', { version: 2, ready: true });
  assert.throws(() => g.a('start', { version: 1 }), { status: 409 });
  assert.equal(g.a('start', { version: 2 }).phase, 'vote');
});
