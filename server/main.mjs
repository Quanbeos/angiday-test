import { makeServer } from './http.mjs';
import { settings } from './settings.mjs';
import { token } from './security.mjs';

const args = process.argv.slice(2);
if (args.some(arg => arg !== '--admin') || process.env.NODE_ENV === 'production') {
  console.error('Bản thử chỉ dùng trên máy cá nhân. Không hỗ trợ triển khai công khai.');
  process.exit(1);
}
const admin = args.includes('--admin');
if (admin && !process.stdout.isTTY) {
  console.error('Hãy bật Admin từ cửa sổ dòng lệnh riêng, không ghi mã ra tệp.');
  process.exit(1);
}
const config = settings();
function start(port, adminKey) {
  const server = makeServer(config, { adminKey });
  server.on('error', () => {
    console.error('Không thể mở cổng ' + port + '. Hãy kiểm tra ứng dụng đang chạy.');
    process.exit(1);
  });
  server.listen(port, '127.0.0.1', () => {
    console.log((adminKey ? 'Admin' : 'ANGIDAY') + ' — http://127.0.0.1:' + port + '/');
    if (adminKey) console.log('Mã Admin riêng, dùng một lần trong 5 phút: ' + adminKey);
  });
}
start(4380);
if (admin) start(4381, token());
