# Biên bản kiểm tra ANGIDAY 0.1.0

Môi trường kiểm thử là Linux với Node.js 24.24.0. Các lệnh chạy tại thư mục gốc angiday.

## Kết quả tự động

| Bộ kiểm tra | Số ca | Nội dung |
| --- | ---: | --- |
| catalog.test.mjs | 6 | Hồ sơ món, giới hạn giá, loại trừ, tránh lặp, phiên bản cấu hình |
| rooms.test.mjs | 21 | Thành viên, chuyển chủ, bộ lọc, thời gian, điểm, hòa, phiếu, lựa chọn riêng |
| http.test.mjs | 4 | Máy chủ HTTP cục bộ, hai phiên, yêu cầu đồng thời, API quản trị, tệp tĩnh |
| security.test.mjs | 6 | Mã sử dụng một lần, hết hạn, đăng xuất, nguồn yêu cầu, kích thước, giới hạn |
| ui.test.mjs | 3 | DOM mô phỏng cho hộp bí mật, gắp món và danh sách đang chỉnh |
| Tổng | 40 | 40 đạt, 0 lỗi, 0 bỏ qua |

Ngoài 40 ca trên, npm run check kiểm tra 34 tệp của gói bàn giao, đọc JSON, gọi node --check với từng tệp JavaScript và kiểm tra các import tĩnh theo quy ước của dự án.

## Những trường hợp được điều chỉnh khi rà soát

- Bảng loại trừ có thể mất các ô vừa đánh dấu khi danh sách thành viên cập nhật. Giữ lại phần điều khiển đang mở và kiểm tra bằng mô phỏng thêm thành viên.
- Chủ phòng có thể bắt đầu quá sớm. Thêm xác nhận sẵn sàng của khách và kiểm tra phiên bản danh sách món trên máy chủ. Thay đổi danh sách hủy xác nhận cũ.
- Khách đã sẵn sàng chuyển lên làm chủ phải có quyền chỉnh lại lựa chọn. Hủy trạng thái sẵn sàng của chủ mới khi chuyển quyền.
- Kiểm tra giao thức ở trạng thái cạnh tranh bằng hai lần gửi phiếu cùng lúc. Chỉ một yêu cầu thành công, yêu cầu còn lại nhận phản hồi xung đột.

## Chạy lại

    npm test

Có thể chạy từng bộ bằng lệnh node --test tests/rooms.test.mjs và thay tên tệp tương ứng. Các bài HTTP khởi tạo máy chủ thử ở cổng trống trên 127.0.0.1 rồi đóng máy chủ. Không cần bật máy chủ trước.

## Chưa xác minh

Môi trường thử thiếu trình duyệt Chromium khả dụng. Kiểm thử giao diện dùng mô phỏng tối thiểu, chưa xác nhận bằng tương tác trên trình duyệt thật. Chưa chạy start.cmd trên Windows, chưa đo tải lớn, chưa kiểm thử xâm nhập độc lập và chưa kiểm định toàn bộ ASVS.

## Danh sách thử trực tiếp trước khi phát hành

- [ ] Kiểm tra trang từ 320 đến 1440 px, bàn phím, tiêu điểm hộp thoại, tiếng Việt và biểu tượng trên các trình duyệt mục tiêu.
- [ ] Mở hai hồ sơ trình duyệt, thử đủ ba chế độ nhóm, kiểm tra cookie riêng và tải lại tab giữa trận.
- [ ] Ngắt mạng tạm thời, kiểm tra trạng thái sau kết nối lại, xử lý đóng tab và phòng hết hạn.
- [ ] Xác minh cửa sổ khởi động Windows, đăng nhập quản trị, lưu, hoàn tác, hết phiên và đăng xuất.
- [ ] Kiểm tra các tiêu chí phát hành trong docs/security.md trên môi trường triển khai thực tế.
