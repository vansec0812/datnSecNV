# Báo cáo kiểm thử bản cục bộ ngày 14/12/2026

**Giai đoạn 8 · Kiểm thử toàn hệ thống · ĐANG THỰC HIỆN**

## 1. Mục tiêu

Xác minh bản mở rộng từ trang hướng dẫn tới bàn xử lý, bảo đảm người dùng chỉ thấy thông tin theo vai trò. Dùng dữ liệu giả lập, kiểm tra luồng chính và các trường hợp cần từ chối.

## 2. Đã thực hiện

Dựng giao diện React, máy chủ Java, PostgreSQL và dịch vụ AI bằng Docker Compose. Kiểm tra định dạng Java, biên dịch TypeScript, ESLint, bản dựng Vite, kiểm thử Maven và Playwright trên Chrome. Kiểm tra bố cục bằng ảnh chụp của trình duyệt. Đọc lại cấu trúc OpenAPI bằng bộ phân tích YAML.

## 3. Kết quả

| Lần kiểm tra | Kết quả quan sát |
|---|---|
| Maven verify | 2 bài kiểm thử chuyển trạng thái và 4 bài kiểm tra quy tắc trạm đo đạt. Bao gồm thiếu số đo, khoảng trống thời gian, mất tín hiệu và khóa độc lập. |
| Hồ sơ và quyền theo dõi | Đạt. Gửi lặp, bổ sung, mở lại, truy cập tệp, CSRF, quyền gia đình và việc thu hồi. |
| Người dân trên điện thoại | Đạt. Đăng nhập, gửi tin, tải lại, xem dòng thời gian và đăng xuất ở 390 px. |
| Trang chủ | Đạt. Mở cả ba ảnh tư liệu và chuyển vòng về ảnh đầu, kiểm tra đường dẫn gọi 1800 8022, menu, 5 tin và văn bản, mốc hiệu lực, hướng dẫn BCD QUOCGIA. Đo chiều rộng 320, 375, 430, 701, 768, 820, 1024, 1280, 1440 và 1920 px. |
| Phối hợp | Đạt. Kiểm tra liên vai trò với 7 tài khoản. Chặn thiếu căn cứ, thiếu thông báo đối khớp, bỏ bước chuyển giữa hai nơi quản lý, tự duyệt, thiếu giấy báo, sai người nhận, lặp số và mất quyền. Thử đính chính, trả duyệt, nhiệm vụ và duyệt đúng bản ảnh. |
| AI qua dịch vụ nội bộ | Đạt trên mẫu thử. Trích được chuỗi 2026 trong ảnh chữ mẫu, tìm thấy hồ sơ liên quan trong gợi ý, xác nhận bản nháp và kiểm tra trạng thái hồ sơ không tự thay đổi. |
| Bàn cán bộ và IoT | Đạt. Chuyển dạng danh sách và bảng, mở hồ sơ, thử ba kịch bản cảm biến, thay ngưỡng, ghi nhận cảnh báo. Kiểm tra chiều rộng 320, 390, 768, 912 và 1280 px cho các màn hình đã thử. |
| Trạm thử qua API | Đạt. Từ chối sai trạm, khóa, giá trị, thời gian và quyền. Kiểm tra chống gửi trùng và tạo cảnh báo, bảo vệ CSRF, giữ người xác nhận sau tải lại, chặn xác nhận lặp, kết thúc cảnh báo khi số đo ổn định. Trên trình duyệt, phát nhanh chuỗi 68%, 71%, 75%, ghi nhận cảnh báo và gửi 52%. Kiểm tra dữ liệu trạm thiết bị không đổi. |

Lần chạy chung Playwright với TEST_AI=1 đạt 7/7 kịch bản. Không thực hiện cuộc gọi đến tổng đài. Không có tin nhắn hoặc hồ sơ chuyển tới cơ quan nhà nước. Dữ liệu thử được giữ lại trong môi trường cục bộ để trình diễn.

## 4. Vấn đề còn tồn tại

- Chưa thử thiết bị vật lý, Safari, Firefox, trình đọc màn hình, tải nhiều người dùng hoặc khôi phục từ bản sao lưu.
- Chưa đánh giá chất lượng OCR chữ viết tay, ảnh mờ và gợi ý trên tập dữ liệu có nhãn. Kiểm thử không chứng minh độ chính xác trên hồ sơ thật.
- Khi chạy nhiều lần với cùng hai trích đoạn, các hồ sơ có nội dung trùng nhau chiếm nhiều vị trí trong 5 gợi ý đầu. Bài kiểm thử gắn mã sổ riêng cho mỗi cặp để kiểm tra đúng hồ sơ liên quan. Chức năng gợi ý vẫn có thể đưa ra nhiều bản trùng và cần người đối chiếu.
- Trạm IoT dùng dữ liệu mô phỏng. Trình diễn quy trình một đơn vị, chưa có liên thông hành chính. Không xác thực được tư cách hoặc tính pháp lý của văn bản ngoài đời.
- Chưa có thẩm định pháp lý, đánh giá bảo mật độc lập, nghiệm thu người dùng hoặc phê duyệt triển khai. Xem [bảng rà soát](chinh-sach.md).

## 5. Điều kiện chuyển bước

Trước khi triển khai thật cần được phép, có đơn vị chịu trách nhiệm, hoàn thành các kiểm tra còn thiếu, xác minh quy định đang áp dụng và có phương án phục hồi đã diễn tập.

## 6. Bước tiếp theo

Dùng [hướng dẫn trình diễn](../README.md) để thử với giảng viên, ghi nhận điểm khó sử dụng, kiểm tra lại thông báo và văn bản trước buổi bảo vệ.

## 7. Trạng thái

Bản trình diễn cục bộ đã chạy. Giai đoạn kiểm thử tổng thể đang thực hiện. Chưa chuyển sang triển khai công khai.
