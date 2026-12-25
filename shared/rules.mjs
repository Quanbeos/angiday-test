// Các giá trị hợp lệ dùng cho biểu mẫu và kiểm tra lại tại máy chủ.
export const limits = Object.freeze({
  rounds: [1, 5], seconds: [5, 30], maxPlayers: [2, 10]
});
export const modes = Object.freeze({
  box: 'Hộp bí mật', battle: 'Đại chiến cả hội', vote: 'Cả hội chọn món',
  couple: 'Cặp đôi ăn ý', claw: 'Gắp món'
});
export const beats = Object.freeze({ 'Đánh': 'Phá', 'Phá': 'Đỡ', 'Đỡ': 'Đánh' });

export function exact(value, keys) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === keys.length
    && keys.every(key => Object.hasOwn(value, key));
}

export function validRules(value) {
  return exact(value, Object.keys(limits)) &&
    Object.entries(limits).every(([key, [min, max]]) =>
      Number.isInteger(value[key]) && value[key] >= min && value[key] <= max);
}
