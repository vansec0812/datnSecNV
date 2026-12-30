# Kiểm kê nghĩa trang theo phiên

Người quét phải biết mình còn thiếu tư liệu ở đâu khi đang làm nhiệm vụ. Vì vậy, đầu vào là một chuỗi khung hình. Mỗi vị trí có thể xuất hiện nhiều lần. Tín hiệu thiết bị, ảnh và quyết định kiểm tra có vòng đời riêng. Chỉ người tạo và người nhận nhiệm vụ được xem phiên. Kết quả không làm thay đổi hồ sơ thân nhân hay tác vụ ADN.

## AI nhận diện bia không cần QR

Chọn **AI nhận diện bia** khi tạo phiên mới. Video có sẵn, tệp người dùng chọn và webcam cùng đi qua bộ phát hiện trong trình duyệt. Tệp video không rời máy. Đặt từng bia đứng gần chính diện, chiếm hơn nửa chiều cao ảnh. Chỉ đưa tư liệu mô phỏng được phép sử dụng vào khung.

1. Trình duyệt lấy mẫu khoảng 245 ms một lần khi đang phát. Với mỗi khung, hệ thống thử năm kích thước, quét cửa sổ 48 × 64 điểm ảnh. Mỗi cửa sổ được biểu diễn bằng 288 giá trị mô tả hướng cạnh sáng tối (HOG).
2. Mạng nơ-ron có một lớp ẩn gồm 12 nút (MLP) chấm điểm từng vùng. Điểm được dùng để chọn ứng viên, không phải xác suất xác định đúng danh tính. Mô hình không đọc QR. Hệ thống cần ít nhất 12 cửa sổ gần nhau trên nhiều kích thước cùng ủng hộ một vùng. Chỉ giữ một bia lớn mỗi lần.
3. Sau ba khung có vùng chồng nhau ổn định, trình duyệt chọn ảnh có chữ rõ nhất, cắt vùng bia về JPEG 320 × 400, rồi tạm dừng video hoặc tắt webcam. Vùng cắt có thể rộng hơn khung hiển thị để tránh mất chữ. Nếu nhìn thấy người, biển số hoặc giấy tờ, bấm **Bỏ qua**.
4. Từng ô do người quét chọn. Chỉ sau khi bấm **Lưu ảnh bia** thì ảnh cắt mới vào hàng đợi gửi. Phiên đăng nhập và tín hiệu hoạt động vẫn cập nhật khi quét. Máy chủ từ chối ảnh sai kích thước, người quét sai nhiệm vụ hoặc phiên đã đóng.
5. Sau khi lưu, dịch vụ PaddleOCR chạy trên máy đọc phần chữ. Cán bộ có thể ghi phần đã đối chiếu khi duyệt. Kết quả này lưu trên lượt được duyệt, tách khỏi bản nháp OCR. Để trống khi chưa đọc rõ. Cán bộ có thể yêu cầu quét lại. Không sử dụng chữ AI đọc để kết luận danh tính hoặc tự định vị.

### Giới hạn và số đo ngày 16/12/2026

Mô hình huấn luyện trên 19.200 vùng tổng hợp bằng bộ sinh có hạt giống cố định. Ví dụ âm gồm nền, cạnh, bảng chữ, cửa sổ và ô tương phản. Trên 1.800 vùng riêng thuộc cùng bộ sinh, mô hình nhận đúng 583/600 vùng có bia, bỏ sót 17 và báo nhầm 1/1.200 vùng âm. Đây là phép thử phân loại từng vùng cắt.

Với video ba bia do dự án tạo, lấy một khung sau mỗi ba khung. Tính phần giao chia phần hợp (IoU) giữa khung dự đoán và hộp bao bia trong bộ tạo video. Tại ngưỡng IoU 0,50, kết quả là 42/42 khung có bia đạt, 0/12 khung nền báo nhầm, IoU trung bình khoảng 0,784. Video này đã được dùng để điều chỉnh bộ lọc và các khung liên tiếp có nội dung tương tự nhau. Đây là kiểm tra hồi quy, không phải số liệu đánh giá thực địa.

Chưa đánh giá trên bia mòn, bia nằm ngang, cảnh nhiều bia sát nhau, góc xiên lớn hoặc thiết bị ngoài thực địa. Người quét có thể gán nhầm cùng một bia vào hai ô. Hệ thống chống trùng theo mã sự kiện và vị trí, chưa nhận biết cùng một vật thể qua hai lượt quét cách xa nhau. Dấu tiếng Việt trong bản OCR có thể sai ngay cả khi khoanh đúng bia. Cần tập ảnh độc lập được cấp phép, tách theo nghĩa trang và có người gán nhãn trước khi đánh giá khả năng dùng thật.

### Tái lập

Ứng dụng đã kèm trọng số và video mẫu. Chỉ làm các bước tạo lại dưới đây trong bản sao phát triển. Hai lệnh Python sẽ thay các tệp mẫu tương ứng. Dùng Python 3.12 với NumPy 2.3.5, Pillow 13.0.0 và imageio-ffmpeg 0.8.2. Các phép tính trên CPU khác nhau có thể thay đổi nhẹ. Chạy từ thư mục gốc của kho mã.

```powershell
$env:OPENBLAS_NUM_THREADS="1"
python scripts/vision/train.py
python scripts/vision/demo.py
Set-Location apps/web
npm.cmd run format
Set-Location ../../tests/e2e
node measure-vision.mjs
```

Đo khung hình chỉ cần Node.js 24, Chrome và các gói trong thư mục kiểm thử. Bộ đo dùng nhãn hình học từ bộ sinh video để đối chiếu sau dự đoán. Mã nhận diện chạy trong ứng dụng không có nhãn hay lịch xuất hiện của bia.

## Quét đối chứng bằng thẻ QR

1. Video mẫu, tệp tại máy và webcam đều đi qua bộ lấy mẫu trong `scanner.ts`. Trình duyệt lấy một khung hình mỗi 190 ms khi phát, bỏ qua khung đã đọc.
2. jsQR đọc định dạng `VN-DEMO:A01` đến `VN-DEMO:A06`. Dùng các góc mã để cắt phần chữ bên phải về 288 × 136 px. Mã QR xác định vị trí, không phải kết quả suy luận AI.
3. So độ biến thiên mức sáng quanh nét chữ trên ba lần nhìn ổn định. Chọn ảnh có điểm cao nhất. Ngưỡng 80 chỉ hiệu chỉnh cho thẻ giả lập. Thẻ nghiêng mạnh, lóa hoặc quá xa có thể làm sai điểm. Thuật toán không nhận diện bia ngoài thực địa.
4. Spring Boot kiểm tra người được giao, trạng thái mở, mã ô, kích thước và định dạng JPEG. Mã UUID của lượt giữ nguyên khi gửi lại. Mỗi lần thấy lại sau khi rời khung là lượt mới. PostgreSQL khóa phiên khi cập nhật và giữ một ô hiện hành cho mỗi cặp phiên, vị trí. Ảnh rõ thay được ảnh mờ hoặc ảnh cán bộ đã yêu cầu chụp lại.
5. PaddleOCR chạy cục bộ trên ảnh đã cắt, không nhận mã QR làm đáp án. Khi có lỗi gọi mô hình, cán bộ được kiểm tra bằng mắt. Phản hồi chỉ cập nhật lượt còn chờ đúng mã. Không dùng kết quả AI thay người duyệt.

## Giao tiếp

Mọi đường dẫn dưới đây có tiền tố `/api/kiem-ke`. Sử dụng phiên đăng nhập hiện tại và CSRF cho yêu cầu POST. Danh sách tài khoản trong README áp dụng cho môi trường mô phỏng.

| Yêu cầu | Nội dung và kết quả |
|---|---|
| GET, POST tại đường dẫn gốc | Danh sách theo người dùng. Cán bộ tạo với `area`, `volunteer` và `assignee` là tài khoản tình nguyện viên, nhận `id`. Danh mục khu ở GET /khu. |
| GET /{id} | Trả phiên, các ô hiện hành và lịch sử lượt. Giao diện cập nhật sau 2,5 giây khi phiên còn mở. |
| POST /{id}/ping | Trình duyệt gửi mỗi 4,5 giây trong khi quét. Màn hình hiển thị tín hiệu trong 12 giây gần nhất, không xác nhận camera vật lý. |
| POST /{id}/scan | Gửi id, position, source, sharpness và jpeg dạng base64. Nguồn DEMO, EXTRA, FILE hoặc CAMERA. Với bia trực tiếp, detection là HOG_MLP_V1, score từ 0 đến 1 và JPEG 320 × 400. Với QR, bỏ trống score và gửi ảnh 288 × 136. Kết quả CLEAR, BLUR hoặc DUPLICATE. |
| POST /{id}/review | Trường event trỏ đến lượt hiện hành. approve bằng true để duyệt hoặc false để yêu cầu quét lại. inscription là phần chữ đã đối chiếu, tối đa 1.200 ký tự, chỉ dùng khi duyệt ảnh bia trực tiếp. |
| POST /{id}/close | Khóa phiên khi mọi ô của khu đã APPROVED. Cập nhật phiên đã đóng trả 409. |

## Kiểm tra và tái tạo dữ liệu

Từ thư mục gốc đã cấu hình theo README, chạy các lệnh PowerShell sau khi dịch vụ AI, web và API sẵn sàng.

```powershell
Set-Location tests/e2e
npm.cmd ci
$env:PW_CHANNEL="chrome"
$env:TEST_AI="1"
npm.cmd test -- inventory.spec.ts vision.spec.ts
```

Bài thử ngắt một yêu cầu gửi ảnh và kiểm tra khả năng thử lại. Đối chiếu riêng ảnh mờ A03, lượt lặp A02, vị trí thiếu A06 và số ô đã duyệt. Để đo giá trị sử dụng, ghi thời gian từ mở phiên đến duyệt xong trên cùng bộ thẻ cho cả nhập tay và quét. Báo tỷ lệ mã OCR đúng trước khi con người sửa. Tách kết quả webcam và video.

Thẻ PNG và video WebM đã có trong mã nguồn. Khi muốn tạo lại, chạy `python scripts/inventory-fixtures.py` với Pillow, qrcode và imageio-ffmpeg trong môi trường riêng. Việc tạo lại sẽ thay các tệp mẫu. Đổi bố cục thẻ cần cập nhật tọa độ cắt, sau đó đo lại ngưỡng. Để thử thực địa cần quyền thu hình, quy tắc lưu giữ và tập đối chứng riêng.

## Nối với hồ sơ

Sau khi duyệt một ô, người tạo phiên mở mục **Gắn ảnh A01 vào hồ sơ** (theo mã ô đang chọn), chọn hồ sơ chưa đóng và ghi vì sao ảnh liên quan. Ảnh hiện ở mục **Đầu mối từ thực địa** của hồ sơ, chỉ cán bộ xem được. Gỡ ảnh phải ghi lý do, lịch sử vẫn còn. Đây là manh mối cần xác minh, không phải kết luận danh tính.

Danh mục mẫu có khu A sáu ô và khu B bốn ô. Bộ thẻ QR chỉ dùng cho khu A.
