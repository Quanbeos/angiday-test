# Phạm vi bảo mật

Bản thử chỉ dùng trên một máy đáng tin cậy với dữ liệu minh họa. Không có cam kết hết lỗi hoặc miễn nhiễm trước tấn công. Tài liệu này mô tả các kiểm soát đã lập trình, các giả định và phần việc còn thiếu.

## Kiểm soát hiện có

| Rủi ro | Kiểm soát | Kiểm tra |
| --- | --- | --- |
| Cấp quyền không đúng | Máy chủ tự xác định phiên theo phòng, kiểm tra chủ phòng với từng lệnh và từ chối lệnh ngoài danh sách | rooms.test.mjs, http.test.mjs |
| Lộ lựa chọn | Chỉ trả các trường công khai. Giữ kín chiêu hiện tại, phiếu riêng và danh sách thích của người khác | rooms.test.mjs |
| Sửa điểm, đổi chiêu muộn, ghi hai phiếu | Kiểm tra cấu trúc chính xác, trạng thái, hạn hiệp và khóa lần gửi đầu | rooms.test.mjs, http.test.mjs |
| Dùng cấu hình cũ | Kiểm tra phiên bản khi lưu, hoàn tác và bắt đầu phòng | catalog.test.mjs, rooms.test.mjs |
| Lộ bí mật quản trị | Tắt mặc định, chỉ cấp mã trực tiếp trong Terminal, đổi sang phiên ngắn hạn, không ghi token vào URL hoặc tệp cấu hình | security.test.mjs, http.test.mjs |
| Phát nhầm tệp | Danh sách đường dẫn cố định cho từng cổng, không phục vụ cả thư mục gốc | http.test.mjs |
| Dữ liệu quá lớn hoặc sai kiểu | Giới hạn JSON 4 KiB, từ chối kiểu ngoài dự kiến, giới hạn tốc độ theo nhóm thao tác và giới hạn 100 phòng | security.test.mjs, http.test.mjs |
| Yêu cầu từ trang ngoài | Kiểm tra Host, Origin và thông tin nguồn do trình duyệt gửi. Không bật CORS. Tất cả thay đổi qua POST JSON | security.test.mjs, http.test.mjs |
| Hiển thị chuỗi do người khác nhập | DOM thuần văn bản, không chèn HTML động. Chính sách CSP chỉ tải mã và CSS cùng nguồn | check-structure.mjs, http.test.mjs |

## Biên tin cậy và dữ liệu riêng

- Máy chủ chỉ nhận kết nối tại 127.0.0.1. Chạy qua HTTP cục bộ. Cookie người chơi HttpOnly, SameSite=Strict và giới hạn đường dẫn theo phòng. Chưa dùng Secure vì chưa có HTTPS. Cookie không phân tách theo cổng. Việc đổi cổng không thay thế kiểm tra quyền.
- SessionStorage chỉ lưu mã phòng mời để hỗ trợ tải lại thẻ. Khóa phiên thành viên nằm trong cookie. Phiên Admin chỉ nằm trong bộ nhớ JavaScript của trang quản trị. Không dùng máy chung hoặc công khai mã trên màn hình.
- Lời mời cho phép vào phòng đang chờ nếu còn chỗ. Chưa có danh sách khách được chủ duyệt. Một người có thể dùng nhiều hồ sơ trình duyệt. Biệt danh không xác minh danh tính.
- Cả phòng nhìn thấy món còn dùng được. Người chơi có thể suy đoán món bị loại, nhất là trong nhóm nhỏ. Không nhập dữ liệu sức khỏe, vị trí chính xác hay thông tin thanh toán.
- Giới hạn tốc độ và dữ liệu phòng dùng bộ nhớ của một tiến trình. Không có bảo vệ DDoS phân tán, nhật ký kiểm toán bền vững hoặc khôi phục sau sự cố. Một tiến trình cục bộ có quyền đọc Terminal hay trình duyệt nằm ngoài phạm vi bảo vệ.

## Tiêu chí đề xuất trước khi cho người thật sử dụng

1. Bổ sung môi trường thử nghiệm độc lập, HTTPS, cookie Secure và cấu hình miền riêng. Kiểm tra vòng đời phiên, xác thực đa yếu tố cho Admin và phân quyền tối thiểu theo từng nhiệm vụ.
2. Bổ sung quản lý bí mật, theo dõi thay đổi, nhật ký loại bỏ mã phiên và dữ liệu nhạy cảm, cảnh báo bất thường, giới hạn theo tài khoản và hạ tầng mạng.
3. Kiểm thử trình duyệt thật, thiết bị yếu, ngắt mạng, tải đồng thời và thao tác cạnh tranh. Dùng ràng buộc dữ liệu và xử lý giao dịch khi chạy nhiều tiến trình.
4. Có quy trình cập nhật thư viện và nền tảng, sao lưu, diễn tập khôi phục và thu hồi quyền. Trước khi thêm AI, ảnh tải lên hoặc thanh toán, cần đánh giá riêng từng luồng.
5. Kiểm tra theo phạm vi OWASP ASVS đã lựa chọn, có đánh giá độc lập. Không phát hành khi còn lỗi nghiêm trọng đã biết. Ghi nhận rõ rủi ro còn lại và người chịu trách nhiệm.

## Tài liệu tham khảo

- [OWASP ASVS](https://asvs.owasp.org/)
- [Phân quyền](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)
- [An toàn API](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html)
- [Xác thực](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [Phiên đăng nhập](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)

Áp dụng một phần hướng dẫn OWASP không đồng nghĩa với chứng nhận hoặc kết luận đã đáp ứng đầy đủ tiêu chuẩn.
