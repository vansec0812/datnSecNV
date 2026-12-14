# Hợp đồng HTTP của Về Nhà

Đường dẫn dưới đây đặt sau `/api`. Yêu cầu ghi kèm cookie phiên và tiêu đề CSRF do `GET /csrf` cung cấp. Đọc lại token sau khi đăng nhập. Tên trường và giá trị trạng thái tương ứng với API đang chạy.

| Phương thức và đường dẫn | Dữ liệu gửi | Kết quả |
|---|---|---|
| GET /csrf | — | JSON có header và token |
| POST /login | Form URL encoded gồm username, password | 204 khi tạo phiên thành công, 401 nếu sai |
| GET /me · POST /logout | Cookie phiên | Tài khoản hiện tại hoặc kết thúc phiên |
| GET /ho-so | Cookie phiên | Các hồ sơ được phép xem theo thứ tự mới nhất |
| POST /ho-so | JSON title, location, source, story. Header Idempotency-Key là UUID | 201 với id và code. Gửi lặp cùng nội dung trả 200 và mã ban đầu. Đổi nội dung với cùng khóa trả 409 |
| GET /ho-so/{id}/tien-do | Mã nội bộ UUID | Hồ sơ, version, events, files. Thân nhân chỉ thấy dữ liệu đã chia sẻ |
| POST /ho-so/{id}/trang-thai | JSON status, message, version | 204 nếu đúng quyền và phiên bản. Thay đổi đồng thời hoặc sai bước trả 409 |
| POST /theo-doi | Thân nhân gửi JSON code, reason | 202 xác nhận gửi. Cán bộ ghi nhận yêu cầu có mã hợp lệ |
| GET /theo-doi | Cookie phiên | Gia đình xem yêu cầu của mình. Cán bộ xem danh sách của đơn vị mô phỏng |
| POST /theo-doi/{id}/{username} | Cán bộ gửi state là GRANTED, DENIED hoặc REVOKED | 204. Cập nhật quyền và lưu lịch sử quyết định trong một giao dịch |
| POST /ho-so/{id}/tep | Multipart trường file | 201 và mã tệp. Máy chủ kiểm tra chữ ký đầu tệp, giới hạn loại và dung lượng |
| PUT /tep/{id}/chia-se?shared=true | Cán bộ đặt giá trị true hoặc false | 204. Quyền tải yêu cầu cả quyền trên hồ sơ và quyền chia sẻ tệp |
| GET /tep/{id} | Cookie phiên | Tệp tải xuống, chỉ thị bộ đệm no-store. Hồ sơ không thuộc quyền trả 404 |

## Chuyển trạng thái

Cán bộ đi theo SUBMITTED → RECEIVED → REVIEW. Từ REVIEW có thể yêu cầu bổ sung (WAITING) hoặc phát hành phản hồi (ANSWERED). Người gửi trả lời WAITING để quay về REVIEW. Cán bộ đóng ANSWERED thành CLOSED và có thể mở lại thành REVIEW. Ghi sự kiện, người thực hiện và cập nhật phiên bản trong cùng giao dịch. API khóa bản ghi trước khi so sánh phiên bản của người thực hiện.

Bản này giả định toàn bộ cán bộ demo cùng một đơn vị. Lời kể gốc, nguồn tin, lời bổ sung nguyên văn và tệp chưa chia sẻ dành cho người gửi và cán bộ. Thân nhân được cấp quyền thấy tiêu đề, địa danh, tiến độ, nội dung phản hồi công bố và tệp cán bộ đã chia sẻ. Thu hồi quyền có hiệu lực ở lần đọc kế tiếp.

## Công việc hỗ trợ

| Phương thức và đường dẫn | Mục đích |
|---|---|
| GET /cong-viec/nhan-su?kind=PHOTO hoặc VOLUNTEER | Gia đình chọn người phục dựng, cán bộ chọn tình nguyện viên. |
| GET /cong-viec và GET /cong-viec/{id} | Danh sách theo quyền và chi tiết kèm lịch sử. Người được giao không xem được bản nháp. |
| POST /cong-viec | JSON gồm kind, title, instructions, assignee. VOLUNTEER yêu cầu caseId, PHOTO không được gắn caseId. Trả 201 kèm id. |
| POST /cong-viec/{id}/actions | Multipart gồm action, version, note. SEND yêu cầu consent=true và file ảnh. SUBMIT cần file khi phục dựng. APPROVE ảnh yêu cầu selected trỏ tới một bản đã nộp của cùng công việc. Trả 204. |
| GET /cong-viec/{id}/tep/{key} | Kiểm tra đồng thời công việc, tệp và quyền. Người phục dựng chưa nhận việc, đã từ chối hoặc đã bàn giao không tải được ảnh. |

Gia đình dùng SEND. Người thực hiện chọn ACCEPT hoặc DECLINE, sau đó SUBMIT nếu đã nhận. Chủ việc chọn REVISE để nộp lại hoặc APPROVE để duyệt. Gia đình xác nhận bàn giao bằng RECEIVE. Cán bộ trong cùng đơn vị mô phỏng có thể duyệt nhiệm vụ tình nguyện.

## Theo dõi giám định bằng tham chiếu văn bản

Đặt B là `/ho-so/{id}/luot-adn`. GET B/dai-dien trả tài khoản có quyền theo dõi. Cán bộ POST B với destination, recipient khi hồ sơ ở REVIEW. GET B và GET B/{referral}/su-kien cho phép đọc theo phạm vi. Gia đình chỉ thấy các mốc đã chia sẻ của đúng người nhận.

POST B/{referral}/su-kien nhận JSON gồm action, version, reference và note. DECISION và CORRECT cần thêm issuer và issuedOn theo định dạng năm-tháng-ngày. NOTIFY và ACK chỉ cần action và version. Máy chủ lấy văn bản đã được người khác duyệt, bỏ qua nội dung thay thế do trình duyệt gửi ở bước này. Khi thêm mốc thành công trả 204 và tăng phiên bản. Sai quyền, sai bước, lặp căn cứ quyết định hoặc phiên bản cũ bị từ chối.

- SEND → ACCEPT → REMAINS và RELATIVE theo thứ tự bất kỳ → MATCH → CONCLUSION → GRAVE_SAME hoặc GRAVE_FORWARD → VERIFY → DECISION → APPROVE → NOTICE → NOTIFY → ACK.
- RETURN khi gửi nhầm. NEED_INFO và INCONCLUSIVE tạm dừng. RESUME trở lại mốc chuyên môn tương ứng. REVISE yêu cầu rà soát, CORRECT tạo lần duyệt mới.
- Ghi nhận từng lần gửi và nhận bằng sự kiện độc lập. Xem [giới hạn quy trình và nguồn](chinh-sach.md).

## Tác vụ AI

GET và POST `/ho-so/{id}/ai` dành cho cán bộ. POST yêu cầu permitted=true và kind bằng OCR kèm file là UUID ảnh thuộc hồ sơ hoặc RANK kèm excerpt tối đa 2.000 ký tự. Trả 202 và id. Hàng đợi trong PostgreSQL, tối đa ba lần thử. Kết quả DRAFT cần cán bộ gửi note tới POST `/ho-so/{id}/ai/{job}/duyet`. Nội dung không tự ghi vào hồ sơ. RANK so sánh tối đa 100 trích đoạn đã lưu và hiển thị tối đa 5 gợi ý. Thiếu ứng viên có thể cho danh sách rỗng.

Dịch vụ Python dùng riêng trong mạng Docker.

## IoT bảo quản tư liệu

Chỉ POST `/iot/readings` nhận bản tin không dùng phiên. Yêu cầu hai header `X-Station-Id` và `X-Station-Key` đúng cặp. Các đường dẫn còn lại chỉ cho tài khoản cán bộ, yêu cầu ghi vẫn cần CSRF. Không đặt khóa trong URL.

| Đường dẫn sau /api | Kết quả |
|---|---|
| POST /iot/readings | JSON gồm sampleId dạng UUID, measuredAt dạng ISO 8601 có múi giờ, humidity và temperature dạng số. Trả 201 khi nhận mới, 204 khi gửi lại cùng mẫu, 400 khi ngoài miền dữ liệu, 409 khi mã hoặc thời điểm xung đột. |
| GET /iot/stations/{station} | Trả trạng thái cấu hình, cờ simulated, ngưỡng thử nghiệm, 24 lần đo gần nhất theo thứ tự thời gian và 12 cảnh báo gần nhất theo thứ tự mới trước. |
| POST /iot/simulate | Cán bộ gửi JSON với scenario bằng NORMAL hoặc HUMID. Chỉ ghi trạm thử lab-01. Tạo một số đo bình thường hoặc ba lần đo ẩm cao liên tiếp trong một giao dịch. Trả 204 khi thành công. |
| POST /iot/stations/{station}/alerts/{id}/ack | Ghi nhận tài khoản và giờ máy chủ trên cảnh báo mở đúng trạm. Trả 204 khi thành công, 409 khi đã xác nhận, đã kết thúc hoặc không khớp trạm. |

Trạm thử là `lab-01`. Cổng cho thiết bị `archive-01` dùng khóa riêng và tắt mặc định. Xem [cách thử và giới hạn vận hành](bao-quan.md).
