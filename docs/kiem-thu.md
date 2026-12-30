# Báo cáo kiểm thử ngày 31/12/2026

Chạy trên máy cá nhân, Docker Compose, Chrome, dữ liệu giả lập.

## Kết quả

| Nhóm | Kết quả |
|---|---|
| Java | 10/10. Chuyển trạng thái, ngưỡng và thứ tự cảnh báo, khóa trạm, ngày làm việc |
| Thiết bị ảo | 2/2. Giữ thứ tự hàng đợi, đọc lại sau khi khởi động lại |
| Giao diện | TypeScript, ESLint và Prettier sạch |
| Playwright | 14/14 kịch bản đạt trong một lượt chạy, có bật AI |
| Cài mới | Dựng từ volume trống. V1 đến V8 chạy xong, hai trạm ONLINE, nhận được mẫu đo đầu tiên |
| Nâng cấp | Chạy V8 trên bản sao dữ liệu demo cũ. Số bản ghi của 8 bảng chính không đổi, trong đó có 39 hồ sơ và 125 sự kiện |
| Ngắt máy chủ | Dừng API khoảng 67 giây khi trạm vẫn đo. Số đo gửi trong lúc dừng xuất hiện sau khi API chạy lại |
| Lịch sử | Lệnh sửa `case_event` và xóa `preservation_reading` trực tiếp trong cơ sở dữ liệu bị từ chối |

## Playwright kiểm tra gì

| Tệp | Nội dung |
|---|---|
| casework.spec.ts | Gửi tin, gửi lặp, bổ sung, quyền theo dõi, tải tệp sau thu hồi, trang chủ, luồng giám định đầy đủ, tình nguyện, phục dựng, AI |
| connected.spec.ts | Phụ trách, ghi chú, kiện niêm phong, cảnh báo trên đường, cách ly, số đo gửi bù sau khi nhận, chặn đóng hồ sơ, đề nghị xem lại, khóa tài khoản |
| desk.spec.ts | Bàn tiếp nhận, trạm đo và kiện trên nhiều chiều rộng |
| station.spec.ts | Khóa trạm, chống trùng, miền giá trị, quyền, lịch sử cảnh báo |
| inventory.spec.ts | Hai video, ô mờ, ô lặp, quét bù, gắn và gỡ ảnh khỏi hồ sơ, giao tình nguyện viên |
| vision.spec.ts | Bia không QR, khung trống, webcam ảo, tệp riêng |

## Đọc chữ

Sáu thẻ mẫu được đọc đúng cả sáu mã. Ảnh cắt từ bia tổng hợp bị mất dấu tiếng Việt, ví dụ "LIỆT SĨ" thành "LIT SÎ". Vì vậy bản đọc chỉ là bản nháp và cán bộ phải đối chiếu. Hai ảnh là quá ít để tính tỷ lệ sai.

## Lỗi tìm ra trong đợt này và đã sửa

- Số đo gửi bù trước đây bị xét theo giờ hiện tại, nên việc mở nắp trong lúc mất mạng không thành cảnh báo. Nay xét theo giờ đo và báo cho cán bộ nếu kiện đã được nhận.
- Thiết bị ảo gửi mẫu đầu trước khi API đăng ký kênh thì mẫu bị mất. Nay thiết bị chờ API sẵn sàng.
- Người nhận kiện nhìn thấy trước số lượng trong lịch sử. Nay được ẩn cho đến khi nhận.
- Hồ sơ đã đóng vẫn nhận mốc giám định và nhiệm vụ mới, và vẫn đóng được khi kiện chưa kết thúc.

## Lưu ý khi chạy lại

- Nginx giới hạn 10 lần đăng nhập mỗi phút. Bài `connected` và `desk` tự chờ khi gặp 429. Các bài khác có thể cần chạy lại sau một phút.
- Bài quét video cần máy rảnh. Một lượt chạy cùng lúc với việc biên dịch đã bỏ sót khung hình và lỗi, chạy lại khi máy rảnh thì đạt.
- Dừng hai thiết bị ảo trước khi chạy.

## Chưa kiểm tra

- Thiết bị thật, webcam vật lý, bia thật, chữ khắc mờ.
- Safari, Firefox, trình đọc màn hình.
- Tải nhiều người dùng, mất mạng nhiều giờ, khôi phục từ bản sao lưu.
- Khảo sát người dùng, đánh giá bảo mật độc lập, thẩm định pháp lý.
