# Tổ chức mã nguồn ANGIDAY

## Phạm vi từng thư mục

| Thư mục | Trách nhiệm | Giới hạn |
| --- | --- | --- |
| data | Kho thực đơn JSON và luật mặc định đọc lúc khởi động | Không chứa dữ liệu thành viên hoặc mật khẩu |
| shared | Kiểm tra dữ liệu, lọc món, tên trò, bảng khắc chế, phạm vi cấu hình | Mã có thể chuyển xuống trình duyệt, không chứa bí mật |
| server | Khởi động, HTTP, bảo vệ yêu cầu, trạng thái cấu hình | Chỉ lắng nghe trên máy cá nhân |
| server/rooms | Xác định thành viên, chuyển trạng thái và xử lý luật của ba trò nhóm | Luôn kiểm tra lại trên máy chủ |
| web/player | Trang chọn món, hai trò cá nhân, phòng nhóm | Chỉ gửi hành động và hiển thị kết quả |
| web/admin | Đăng nhập cục bộ, sửa luật và hoàn tác | Mặc định không bật |
| web/common | Kết nối API, phần tử giao diện, kiểu chữ và màu sắc | Không gán HTML từ tên người dùng |
| scripts | Kiểm tra danh sách tệp, cú pháp và import tĩnh | Chỉ hỗ trợ quy ước của dự án này |
| tests | Kiểm thử bằng node:test, không phụ thuộc dịch vụ bên ngoài | Không mô phỏng được mọi thiết bị hoặc hành vi người thật |

## Luồng dữ liệu

1. Máy chủ kiểm tra kho món và cấu hình khi khởi động. Cổng 4380 phát trang người chơi, thực đơn và đúng những tài nguyên trong danh sách được duyệt.
2. Hộp bí mật và Gắp món xử lý trong trình duyệt. Không gắn phần thưởng, giao dịch hoặc điểm xếp hạng vào các kết quả cục bộ.
3. Máy chủ tạo phòng bằng POST /api/rooms, chụp lại luật hiện hành và cấp cookie riêng theo phòng. Các thành viên thao tác bằng POST /api/rooms/{mã phòng}. Mã chỉ đóng vai trò lời mời trong phòng chờ.
4. Người chơi gửi danh sách món cần loại. Danh sách chung được tính lại theo tất cả thành viên. Nếu tập món đổi, số phiên bản bộ lọc tăng và mọi xác nhận cũ được hủy. Chủ phòng bắt đầu bằng phiên bản đang xem. Người được chuyển quyền chủ phòng có thể sửa lại lựa chọn.
5. Trình duyệt hỏi trạng thái mỗi 600 mili giây khi còn chơi. Thời gian tính ở máy chủ. Mỗi lần nhận yêu cầu hợp lệ của thành viên, máy chủ xử lý các hiệp đã qua trước khi nhận hành động mới. Thay đổi trạng thái diễn ra đồng bộ trong một tiến trình.
6. Cổng 4381 chỉ chạy khi quản trị được bật rõ ràng. Cấu hình được kiểm tra theo giới hạn và phiên bản. Phòng cũ tiếp tục dùng bản đã lưu lúc tạo.

## Quyết định về luật

- Đại chiến cho 2–10 người, mặc định 3 hiệp, mỗi hiệp 5 giây. Mỗi người chọn 1 chiêu mỗi hiệp. Mỗi đối thủ bị thắng mang lại 1 điểm, nhân đôi ở hiệp chính cuối. Các cặp có người bỏ lượt không tính điểm. Người cùng món vẫn thi riêng. Nếu cả nhóm cùng chọn một món thì chốt ngay.
- Khi hòa, chỉ nhóm dẫn đầu tiếp tục tối đa hai hiệp phụ. Nếu vẫn hòa thì bốc thăm trong nhóm dẫn đầu. Không có hiệp nào đủ hai người ra chiêu thì không công bố người thắng.
- Cả hội chọn món nhận phiếu đến khi đủ thành viên hoặc phòng hết hạn. Hòa lần đầu thì chỉ bầu lại giữa các món dẫn đầu. Sau đó trả các món đồng hạng nếu vẫn hòa.
- Cặp đôi ăn ý đợi hai danh sách rồi chỉ trả phần giao. Lựa chọn rỗng hợp lệ.
- Thành viên chủ động rời ở phòng chờ sẽ được xóa. Nếu chủ phòng rời, thành viên kế tiếp tiếp quản. Chủ động rời giữa trận kết thúc trận cho cả nhóm. Đóng tab mà không bấm rời sẽ giữ chỗ đến khi hết hạn. Có thể tải lại thẻ cùng phiên để tiếp tục.
- Chốt món sau kết quả hiện chỉ là thao tác cá nhân. Chưa có lịch sử ăn uống dùng chung.

## Tự phản biện và lộ trình

| Vấn đề | Quyết định hiện tại | Việc cần làm khi mở rộng |
| --- | --- | --- |
| Quản trị và người chơi dùng một nguồn | Tách tài nguyên và hai cổng cục bộ | Tách miền, danh tính, quyền máy chủ và kiểm toán độc lập |
| Người chơi tự báo điểm | Chỉ gửi chiêu, máy chủ tính điểm | Kiểm thử đồng thời trên nhiều tiến trình và lưu sự kiện có giao dịch |
| Bỏ phiếu trùng khi người dùng nhấn nhanh | Phiếu khóa theo thành viên và vòng | Bổ sung danh tính xác minh nếu trao giải có giá trị |
| Chờ thành viên mất kết nối | Khôi phục trong cùng phiên và đặt hạn phòng | Cơ chế vắng mặt, chuyển quyền và đồng thuận hủy trận |
| Dữ liệu ẩm thực | 30 món mẫu, lọc theo loại, ngân sách và mã loại trừ | Mã địa phương hiện hành và cũ, nguồn xác minh, giá theo quán, ảnh và chiến binh duyệt riêng |
| Chi phí vận hành | Chưa gọi AI hay dịch vụ bên ngoài | Xếp hàng, duyệt thủ công, chặn ngân sách và dùng kho đã duyệt khi dịch vụ lỗi |

Các chức năng cộng đồng, tài khoản, thông báo, bản đồ, voucher, AI, thanh toán và các nhóm quản trị còn lại là quy hoạch. Chúng chưa được kích hoạt hoặc mô phỏng bằng nút giả.
