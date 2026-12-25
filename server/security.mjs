import { randomBytes, timingSafeEqual } from 'node:crypto';

export class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export function requireThat(condition, status = 400, message = 'Dữ liệu không hợp lệ.') {
  if (!condition) throw new Problem(status, message);
}
export const token = () => randomBytes(32).toString('base64url');
export function sameKey(a, b) {
  if (![a, b].every(v => typeof v === 'string' && /^[A-Za-z0-9_-]{43}$/.test(v))) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

// Chỉ dành cho máy cá nhân. Mã một lần sống 5 phút, phiên quản trị sống 15 phút.
export function adminAccess(oneTime, now = Date.now) {
  const loginDeadline = now() + 300000;
  let session;
  let expires = 0;
  return {
    login(input) {
      requireThat(now() < loginDeadline && sameKey(oneTime, input), 401, 'Mã sai hoặc đã hết hạn.');
      oneTime = undefined;
      session = token();
      expires = now() + 900000;
      return { session, expires };
    },
    authorize(header) {
      const supplied = header?.startsWith('Bearer ') ? header.slice(7) : '';
      requireThat(now() < expires && sameKey(session, supplied), 401, 'Cần xác thực quản trị.');
    },
    logout() { session = undefined; expires = 0; }
  };
}

export function headers(res) {
  res.setHeader('Content-Security-Policy', [
    "default-src 'none'", "base-uri 'none'", "script-src 'self'", "style-src 'self'",
    "connect-src 'self'", "img-src 'self' data:", "frame-ancestors 'none'", "form-action 'none'"
  ].join('; '));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cache-Control', 'no-store');
}

export function guard(req) {
  const host = '127.0.0.1:' + req.socket.localPort;
  requireThat(req.headers.host === host, 403, 'Địa chỉ máy chủ không hợp lệ.');
  const origin = req.headers.origin;
  if (req.method === 'POST' || origin !== undefined) {
    requireThat(origin === 'http://' + host, 403, 'Nguồn yêu cầu không hợp lệ.');
  }
  const site = req.headers['sec-fetch-site'];
  if (req.method === 'POST' && site) requireThat(site === 'same-origin', 403);
}

export async function readJson(req) {
  const maxBytes = 4096;
  requireThat(/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers['content-type'] ?? ''),
    415, 'Chỉ nhận JSON.');
  requireThat(!req.headers['content-encoding'], 415);
  requireThat(Number(req.headers['content-length'] ?? 0) <= maxBytes, 413, 'Yêu cầu quá lớn.');
  let n = 0;
  const chunks = [];
  for await (const chunk of req) {
    n += chunk.length;
    requireThat(n <= maxBytes, 413, 'Yêu cầu quá lớn.');
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch { /* Dùng phản hồi chung, không trả dữ liệu thô. */ }
  throw new Problem(400, 'Yêu cầu JSON không hợp lệ.');
}

// Các nhóm giới hạn cố định cho một tiến trình chỉ lắng nghe tại 127.0.0.1.
export function limiter(now = Date.now) {
  const windows = new Map();
  return (group, max, ms = 60000) => {
    const time = now();
    let entry = windows.get(group);
    if (!entry || entry.end <= time) {
      entry = { count: 0, end: time + ms };
      windows.set(group, entry);
    }
    requireThat(++entry.count <= max, 429, 'Quá nhiều yêu cầu. Vui lòng thử lại sau.');
  };
}
