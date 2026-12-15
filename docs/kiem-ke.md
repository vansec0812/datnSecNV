# Kiểm kê nghĩa trang theo phiên

Người quét phải biết mình còn thiếu tư liệu ở đâu khi đang làm nhiệm vụ. Vì vậy, đầu vào là một chuỗi khung hình. Mỗi vị trí có thể xuất hiện nhiều lần. Tín hiệu thiết bị, ảnh và quyết định kiểm tra có vòng đời riêng. Chỉ người tạo và người nhận nhiệm vụ được xem phiên. Kết quả không làm thay đổi hồ sơ thân nhân hay tác vụ ADN.

## Đường đi của một lần quét

1. Video mẫu, tệp tại máy và webcam đều đi qua bộ lấy mẫu trong `scanner.ts`. Trình duyệt lấy một khung hình mỗi 190 ms khi phát, bỏ qua khung đã đọc.
2. jsQR đọc định dạng `VN-DEMO:A01` đến `VN-DEMO:A06`. Dùng các góc mã để cắt phần chữ bên phải về 288 × 136 px. Mã QR xác định vị trí, không phải kết quả suy luận AI.
3. So độ biến thiên mức sáng quanh nét chữ trên ba lần nhìn ổn định. Chọn ảnh có điểm cao nhất. Ngưỡng 80 chỉ hiệu chỉnh cho thẻ giả lập. Thẻ nghiêng mạnh, lóa hoặc quá xa có thể làm sai điểm. Thuật toán không nhận diện bia ngoài thực địa.
4. Spring Boot kiểm tra người được giao, trạng thái mở, mã ô, kích thước và định dạng JPEG. Mã UUID của lượt giữ nguyên khi gửi lại. Mỗi lần thấy lại sau khi rời khung là lượt mới. PostgreSQL khóa phiên khi cập nhật và giữ một ô hiện hành cho mỗi cặp phiên, vị trí. Ảnh rõ thay được ảnh mờ hoặc ảnh cán bộ đã yêu cầu chụp lại.
5. PaddleOCR chạy cục bộ trên ảnh đã cắt, không nhận mã QR làm đáp án. Khi có lỗi gọi mô hình, cán bộ được kiểm tra bằng mắt. Phản hồi chỉ cập nhật lượt còn chờ đúng mã. Không dùng kết quả AI thay người duyệt.

## Giao tiếp

Mọi đường dẫn dưới đây có tiền tố `/api/kiem-ke`. Sử dụng phiên đăng nhập hiện tại và CSRF cho yêu cầu POST. Danh sách tài khoản trong README áp dụng cho môi trường mô phỏng.

| Yêu cầu | Nội dung và kết quả |
|---|---|
| GET, POST tại đường dẫn gốc | Danh sách theo người dùng. Cán bộ tạo bằng trường boolean `volunteer`, nhận `id`. Giá trị true giao cho tài khoản demo tinhnguyen. |
| GET /{id} | Trả phiên, các ô hiện hành và lịch sử lượt. Giao diện cập nhật sau 2,5 giây khi phiên còn mở. |
| POST /{id}/ping | Trình duyệt gửi mỗi 4,5 giây trong khi quét. Màn hình hiển thị tín hiệu trong 12 giây gần nhất, không xác nhận camera vật lý. |
| POST /{id}/scan | Gửi id, position, source, sharpness và jpeg dạng base64. Nguồn DEMO, EXTRA, FILE hoặc CAMERA. Kết quả CLEAR, BLUR hoặc DUPLICATE. |
| POST /{id}/review | Trường event trỏ đến lượt hiện hành. approve bằng true để duyệt hoặc false để yêu cầu quét lại. |
| POST /{id}/close | Khóa phiên đã đủ sáu ô APPROVED. Cập nhật phiên đã đóng trả 409. |

## Kiểm tra và tái tạo dữ liệu

Từ thư mục gốc đã cấu hình theo README, chạy các lệnh PowerShell sau khi dịch vụ AI, web và API sẵn sàng.

```powershell
Set-Location tests/e2e
npm.cmd ci
$env:PW_CHANNEL="chrome"
$env:TEST_AI="1"
npm.cmd test -- inventory.spec.ts
```

Bài thử ngắt một yêu cầu gửi ảnh và kiểm tra khả năng thử lại. Đối chiếu riêng ảnh mờ A03, lượt lặp A02, vị trí thiếu A06 và số ô đã duyệt. Để đo giá trị sử dụng, ghi thời gian từ mở phiên đến duyệt xong trên cùng bộ thẻ cho cả nhập tay và quét. Báo tỷ lệ mã OCR đúng trước khi con người sửa. Tách kết quả webcam và video.

Thẻ PNG và video WebM đã có trong mã nguồn. Khi muốn tạo lại, chạy `python scripts/inventory-fixtures.py` với Pillow, qrcode và imageio-ffmpeg trong môi trường riêng. Việc tạo lại sẽ thay các tệp mẫu. Đổi bố cục thẻ cần cập nhật tọa độ cắt, sau đó đo lại ngưỡng. Để thử thực địa cần quyền thu hình, quy tắc lưu giữ và tập đối chứng riêng.
