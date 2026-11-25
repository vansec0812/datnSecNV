# Hợp đồng HTTP của bản cơ bản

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
