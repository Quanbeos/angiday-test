# ANGIDAY · Bản chạy thử 0.1.0

Website chọn món bằng tiếng Việt. Bản thử dành cho một máy cá nhân, gồm 30 hồ sơ món và đồ uống mẫu, 5 cách chọn món cùng trang quản lý luật phòng. Không tích hợp quảng cáo hay thu phí.

## Chạy trên Windows

1. Cài Node.js có npm. Bản kiểm thử dùng Node.js 24.24.0. Dự án khai báo mức tối thiểu 22.14.
2. Giải nén ZIP và vào thư mục angiday chứa package.json.
3. Nhấp đúp start.cmd hoặc mở Terminal trong thư mục đó rồi chạy lệnh dưới đây.

    npm start

4. Mở http://127.0.0.1:4380/ trong trình duyệt hiện đại. Giữ cửa sổ lệnh mở trong lúc dùng. Dừng bằng Ctrl+C.

Trên macOS hoặc Linux dùng npm start. Không cần npm install, tài khoản dịch vụ, cơ sở dữ liệu hay khóa AI. Không mở trực tiếp tệp HTML từ ổ đĩa.

## Thử hai người trên cùng máy

1. Mở một cửa sổ thường và một cửa sổ riêng tư, hoặc hai hồ sơ trình duyệt khác nhau. Mỗi hồ sơ đại diện một người. Hai thẻ cùng hồ sơ dùng chung cookie.
2. Trong cửa sổ đầu, chọn Đại chiến cả hội, Cả hội chọn món hoặc Cặp đôi ăn ý. Nhập biệt danh và tạo phòng.
3. Sao chép mã 12 ký tự. Ở cửa sổ thứ hai mở cùng địa chỉ, bấm Vào phòng rồi nhập mã và biệt danh khác.
4. Mỗi người có thể mở danh sách loại món và bấm Áp dụng. Trong Đại chiến, mỗi người chọn một chiến binh. Khách bấm Tôi đã sẵn sàng. Chủ phòng bấm Bắt đầu.
5. Khi người khác thay đổi danh sách món chung, khách cần kiểm tra và xác nhận lại. Nút Cách chơi giải thích luật của trò hiện tại.

Mã mời chỉ hoạt động trên máy chạy thử. Ở bản này, bất cứ ai dùng được máy và có mã đều có thể vào khi phòng chờ còn chỗ. Mỗi phiên tương ứng một thành viên, chưa xác minh danh tính ngoài đời.

## Thử quản trị

Dừng máy chủ đang chạy. Mở Terminal riêng trong thư mục dự án rồi chạy

    npm run admin

Mở http://127.0.0.1:4381/ và nhập mã dùng một lần hiển thị trong Terminal. Mã có hiệu lực 5 phút. Không gửi mã cho người khác, không lưu ảnh màn hình Terminal. Phiên Admin chỉ nằm trong bộ nhớ của trang, hết hạn sau 15 phút. Sau khi tải lại trang, đăng xuất hoặc hết hạn, khởi động lại tiến trình để có mã mới.

Admin thay đổi số hiệp, số giây và số người tối đa cho phòng mới. Có thể hoàn tác lần lưu gần nhất. Để đặt mặc định cho những lần chạy sau, chỉnh data/rules.json khi máy chủ đã dừng, sau đó chạy lại kiểm thử. Việc khởi động lại xóa tất cả phòng và thay đổi tạm thời.

## Kiểm tra

    npm run check
    npm test

Lệnh đầu kiểm tra danh sách tệp và cú pháp. Lệnh sau kiểm tra cả cấu trúc, luật chơi, giao tiếp HTTP, phân quyền và một số hành vi giao diện mô phỏng. Xem docs/verification.md để biết phạm vi.

## Giới hạn của bản chạy thử

- Mọi dữ liệu trò chơi nằm trong bộ nhớ. Tuổi thọ phòng tối đa 2 giờ kể từ lúc tạo. Không có tài khoản, thống kê lâu dài hoặc khôi phục qua thiết bị khác.
- Chốt món là xác nhận cá nhân trên màn hình. Gắp món dùng lựa chọn ô đơn giản. Biểu tượng là emoji thay thế tạm thời, chưa có chiến binh Chibi riêng, âm thanh hoặc ảnh món chính thức.
- Giá là số liệu mẫu. Loại trừ chỉ xét mã món. Không dùng bản thử để kết luận món an toàn đối với người có dị ứng.
- Đây là phiên bản cục bộ, chưa đủ điều kiện phục vụ Internet. Không chuyển tiếp cổng hay đặt sau đường hầm công khai. Đọc docs/security.md trước khi lập kế hoạch triển khai.
