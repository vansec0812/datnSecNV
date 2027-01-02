# Báo cáo kiểm thử ngày 02/01/2027

Chạy trên máy cá nhân, Docker Compose, Chrome, dữ liệu giả lập.

## Kết quả

| Nhóm | Kết quả |
|---|---|
| Java | 16/16. Chuyển trạng thái, ngưỡng và thứ tự cảnh báo, cửa kho, khóa trạm, ngày làm việc có ngày lễ, hạn 72 giờ, che dữ liệu và căn cứ của trợ lý |
| Thiết bị ảo | 2/2. Giữ thứ tự hàng đợi, đọc lại sau khi khởi động lại |
| Giao diện | TypeScript, ESLint và Prettier sạch |
| Playwright | 20/20 kịch bản đạt, có bật AI. 19 kịch bản chạy khi trợ lý nối máy chủ mô hình giả, 1 kịch bản chạy khi chưa có khóa |
| Cài mới | Dựng từ volume trống, V1 đến V9 chạy xong, không có lỗi trong nhật ký |
| Nâng cấp | V9 chạy trên bản demo đang có dữ liệu V8 |
| Sao lưu, phục hồi | Sao lưu rồi phục hồi sang một dự án Compose khác: 100 hồ sơ, 249 mốc, 15 tệp khớp. Lần phục hồi thứ hai bị từ chối vì nơi nhận đã có dữ liệu |
| Tủ lưu mẫu ảo | tu-01 gửi khoảng -50 °C qua MQTT, máy chủ ghi nhận |
| Ngắt máy chủ | Dừng API 77 giây khi tu-01 vẫn đo. Số đo gửi trong lúc dừng xuất hiện sau khi API chạy lại |

## Playwright kiểm tra gì

| Tệp | Nội dung |
|---|---|
| casework.spec.ts | Gửi tin, gửi lặp, bổ sung, quyền theo dõi, tải tệp sau thu hồi, trang chủ, luồng giám định đầy đủ, tình nguyện, phục dựng, AI |
| connected.spec.ts | Phụ trách, ghi chú, kiện niêm phong, cảnh báo trên đường, cách ly, số đo gửi bù sau khi nhận, chặn đóng hồ sơ, đề nghị xem lại, khóa tài khoản |
| circular.spec.ts | Đổi mật khẩu, ngày nghỉ, tủ âm độ, sổ ra vào, hạn 3 và 5 ngày, mẫu quá 72 giờ, tìm không dấu, chia trang, tệp bị sửa |
| agent.spec.ts | Quyền, đồng ý, công cụ, lời kể chứa chỉ dẫn lạ, che số điện thoại, bản nháp, giới hạn vòng lặp, chuyển Gemini sang Claude, trạng thái chưa có khóa |
| desk.spec.ts | Các màn hình cán bộ trên năm chiều rộng từ 320 đến 1280 px |
| station.spec.ts | Khóa trạm, chống trùng, miền giá trị, quyền, lịch sử cảnh báo |
| inventory.spec.ts | Hai video, ô mờ, ô lặp, quét bù, gắn và gỡ ảnh khỏi hồ sơ, giao tình nguyện viên |
| vision.spec.ts | Bia không QR, khung trống, webcam ảo, tệp riêng |

## Danh sách với 20.000 hồ sơ

Cơ sở dữ liệu tạm, một người gọi lần lượt, 30 lần mỗi loại, qua Nginx trên cùng máy.

| Yêu cầu | Trung vị | p95 | Kích thước |
|---|---|---|---|
| Trang đầu | 41 ms | 60 ms | 5 KB |
| Trang 500 | 41 ms | 65 ms | 5 KB |
| Việc của tôi và trạng thái | 32 ms | 42 ms | 6 KB |
| Tìm không dấu | 162 ms | 204 ms | 5 KB |
| Ô chọn 500 hồ sơ mới nhất | 64 ms | 183 ms | 122 KB |

Hai mươi yêu cầu tìm kiếm gửi cùng lúc xong sau khoảng 0,6 giây. Đây chưa phải thử tải với nhiều người dùng.

## Đọc chữ

Sáu thẻ mẫu được đọc đúng cả sáu mã. Ảnh cắt từ bia tổng hợp bị mất dấu tiếng Việt, ví dụ "LIỆT SĨ" thành "LIT SÎ". Vì vậy bản đọc chỉ là bản nháp và cán bộ phải đối chiếu. Hai ảnh là quá ít để tính tỷ lệ sai.

## Lỗi và thiếu sót đã sửa trong đợt này

- Hạn xử lý chưa trừ ngày lễ và chưa có các hạn của Thông tư 205.
- Kho chỉ đo môi trường, chưa biết ai ra vào. Chưa có ngưỡng cho tủ âm độ. Kiện chưa biết mẫu thân nhân đã thu bao lâu.
- Danh sách tải toàn bộ hồ sơ về trình duyệt và tìm kiếm phân biệt dấu.
- SHA-256 được lưu nhưng không bao giờ được so lại.
- Người dùng không tự đổi được mật khẩu. Chưa có cách sao lưu và phục hồi.

## Lưu ý khi chạy lại

- Nginx giới hạn 10 lần đăng nhập mỗi phút. Các bài thử tự chờ khi gặp 429, nên chạy nhiều bài cùng lúc sẽ lâu hơn.
- Bài quét video cần máy rảnh. Dừng ba thiết bị ảo trước khi chạy.
- Chrome trên máy thử mất hơn 30 giây để đóng ở một số lượt. Thời gian đó không thuộc ứng dụng.

## Chưa kiểm tra

- **Trợ lý với khóa Gemini hoặc Claude thật.** Chưa có số liệu chất lượng, thời gian chờ và chi phí.
- Thiết bị thật, webcam vật lý, bia thật, chữ khắc mờ.
- Safari, Firefox, trình đọc màn hình.
- Tải nhiều người dùng, mất mạng nhiều giờ.
- Khảo sát người dùng, đánh giá bảo mật độc lập, thẩm định pháp lý.
