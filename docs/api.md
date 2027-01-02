# Hợp đồng HTTP của Về Nhà

Đường dẫn dưới đây đặt sau `/api`. Yêu cầu ghi kèm cookie phiên và tiêu đề CSRF do `GET /csrf` cung cấp. Đọc lại token sau khi đăng nhập. Tên trường và giá trị trạng thái tương ứng với API đang chạy.

| Phương thức và đường dẫn | Dữ liệu gửi | Kết quả |
|---|---|---|
| GET /csrf | — | JSON có header và token |
| POST /login | Form URL encoded gồm username, password | 204 khi tạo phiên thành công, 401 nếu sai |
| GET /me · POST /logout | Cookie phiên | Tài khoản hiện tại hoặc kết thúc phiên |
| GET /ho-so | Cookie phiên | Tối đa 500 hồ sơ mới nhất được phép xem, dùng cho ô chọn |
| GET /ho-so/hang-doi | q, status, mine, page | Mỗi trang 20 hồ sơ, tìm không dấu. Trả items, counts theo trạng thái, all, total, size |
| GET /ho-so/{id}/toan-ven | Cán bộ | Từng tệp kèm state là OK, CHANGED, MISSING hoặc UNKNOWN khi tệp cũ chưa có mã SHA-256 |
| POST /toi/mat-khau | JSON current, next (12 ký tự trở lên, tối đa 72 byte) | 204. Mọi phiên của tài khoản hết hiệu lực |
| POST /ho-so | JSON title, location, source, story. Header Idempotency-Key là UUID | 201 với id và code. Gửi lặp cùng nội dung trả 200 và mã ban đầu. Đổi nội dung với cùng khóa trả 409 |
| GET /ho-so/{id}/tien-do | Mã nội bộ UUID | Hồ sơ, version, events, files. Thân nhân chỉ thấy dữ liệu đã chia sẻ |
| POST /ho-so/{id}/trang-thai | JSON status, message, version | 204 nếu đúng quyền và phiên bản. Thay đổi đồng thời hoặc sai bước trả 409 |
| POST /theo-doi | Thân nhân gửi JSON code, reason | 202 xác nhận gửi. Cán bộ ghi nhận yêu cầu có mã hợp lệ |
| GET /theo-doi | Cookie phiên | Gia đình xem yêu cầu của mình. Cán bộ xem danh sách của đơn vị mô phỏng |
| POST /theo-doi/{id}/{username} | Cán bộ gửi state là GRANTED, DENIED hoặc REVOKED, kèm note là căn cứ | 204. Cập nhật quyền và lưu lịch sử quyết định trong một giao dịch |
| POST /ho-so/{id}/tep | Multipart trường file | 201 và mã tệp. Máy chủ kiểm tra chữ ký đầu tệp, giới hạn loại và dung lượng, lưu SHA-256. Hồ sơ đã đóng trả 409 |
| PUT /tep/{id}/chia-se?shared=true | Cán bộ đặt giá trị true hoặc false | 204. Quyền tải yêu cầu cả quyền trên hồ sơ và quyền chia sẻ tệp |
| GET /tep/{id} | Cookie phiên | Tệp tải xuống, chỉ thị bộ đệm no-store. Hồ sơ không thuộc quyền trả 404. Tệp không khớp SHA-256 trả 409 và báo cho người phụ trách |

## Chuyển trạng thái

Cán bộ đi theo SUBMITTED → RECEIVED → REVIEW. Từ REVIEW có thể yêu cầu bổ sung (WAITING) hoặc phát hành phản hồi (ANSWERED). Người gửi trả lời WAITING để quay về REVIEW. Cán bộ đóng ANSWERED thành CLOSED, hoặc đưa ANSWERED hay CLOSED về REVIEW khi có căn cứ mới. Ghi sự kiện, người thực hiện và cập nhật phiên bản trong cùng giao dịch. API khóa bản ghi trước khi so sánh phiên bản của người thực hiện.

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
- RESULT_SENT ghi việc đã gửi kết quả hài cốt sang đơn vị đối khớp. Mốc này không đổi bước, chỉ kết thúc hạn 3 ngày làm việc.
- Khi lượt đang có hạn, GET B trả thêm due_at, due_days và due_basis. Hạn bỏ qua cuối tuần và các ngày trong `/quan-tri/ngay-nghi`.
- RETURN khi gửi nhầm. NEED_INFO và INCONCLUSIVE tạm dừng. RESUME trở lại mốc chuyên môn tương ứng. REVISE yêu cầu rà soát, CORRECT tạo lần duyệt mới.
- Ghi nhận từng lần gửi và nhận bằng sự kiện độc lập. Xem [giới hạn quy trình và nguồn](chinh-sach.md).

## Tác vụ AI

GET và POST `/ho-so/{id}/ai` dành cho cán bộ. POST yêu cầu permitted=true và kind bằng OCR kèm file là UUID ảnh thuộc hồ sơ hoặc RANK kèm excerpt tối đa 2.000 ký tự. Trả 202 và id. Hàng đợi trong PostgreSQL, tối đa ba lần thử. Kết quả DRAFT cần cán bộ gửi note tới POST `/ho-so/{id}/ai/{job}/duyet`. Nội dung không tự ghi vào hồ sơ. RANK so sánh tối đa 100 trích đoạn đã lưu và hiển thị tối đa 5 gợi ý. Thiếu ứng viên có thể cho danh sách rỗng.

Dịch vụ Python dùng riêng trong mạng Docker.

Hồ sơ đã đóng không nhận thêm nhiệm vụ, tệp hay mốc giám định. Riêng đại diện vẫn xác nhận được thông báo đã gửi.

## Trợ lý tra cứu

Chỉ cán bộ. Xem [thiết kế và giới hạn](tro-ly.md).

| Đường dẫn | Kết quả |
|---|---|
| GET /tro-ly | providers, remaining trong 24 giờ, 20 câu hỏi gần nhất của mình |
| POST /tro-ly | question, caseId nếu có, allowStory, consent=true. Trả 202 và id. 409 khi chưa có khóa, hết lượt hoặc còn câu hỏi đang chạy |
| GET /tro-ly/{id} | Trạng thái QUEUED, RUNNING, DONE hoặc FAILED, câu trả lời, từng bước, bản nháp, căn cứ. Người khác nhận 404 |
| POST /tro-ly/de-xuat/{id}/dung | body đã sửa, version của hồ sơ khi là yêu cầu bổ sung. Đi qua cùng quy tắc với thao tác thông thường |
| POST /tro-ly/de-xuat/{id}/bo | 204 |

## Phụ trách, ghi chú, đề nghị và hộp việc

| Đường dẫn | Ai dùng | Kết quả |
|---|---|---|
| GET /ho-so/can-bo | Cán bộ | Danh sách cán bộ đang hoạt động |
| POST /ho-so/{id}/phu-trach | Cán bộ gửi username | 204. Ghi vào ghi chú nội bộ và báo cho người nhận |
| POST /ho-so/{id}/ghi-chu | Cán bộ gửi body | 201. Chỉ cán bộ đọc được, không sửa hay xóa |
| POST /ho-so/{id}/de-nghi | Thân nhân hoặc người gửi | 201 khi hồ sơ đã phản hồi hoặc đã đóng. 409 khi còn đề nghị chưa trả lời |
| POST /ho-so/{id}/de-nghi/{request} | Cán bộ gửi body | 204. Báo cho người đề nghị |
| GET /ho-so/{id}/nhat-ky | Cán bộ | 100 lượt mở hồ sơ và tải tệp gần nhất |
| GET, POST /ho-so/{id}/dau-moi | Cán bộ gửi run, event, note | Gắn ảnh bia đã duyệt trong phiên do chính mình tạo |
| POST /ho-so/{id}/dau-moi/{lead}/go | Cán bộ gửi reason | 204. Giữ lại lịch sử gỡ |
| GET /hop-viec · POST /hop-viec/da-xem?id= | Mọi tài khoản | 50 việc mới nhất. Bỏ id để đánh dấu tất cả |

Cán bộ xử lý bước đầu tự động nhận phụ trách. Cán bộ khác nhận 409 cho tới khi nhận phụ trách. Chuyển sang CLOSED bị chặn khi còn lượt giám định hoặc kiện chưa kết thúc, nhiệm vụ tình nguyện hoặc đề nghị chưa trả lời. Khi từ chối vì quy tắc nghiệp vụ, phản hồi có trường `message` bằng tiếng Việt.

## Quản trị

Chỉ vai trò ADMIN. GET, POST `/quan-tri/tai-khoan`, POST `/quan-tri/tai-khoan/{username}` với active, GET `/quan-tri/nhat-ky`. GET, POST `/quan-tri/ngay-nghi` với day, name, source và DELETE `/quan-tri/ngay-nghi/{day}`. Không tạo được ADMIN qua API. Khóa tài khoản có hiệu lực ngay với phiên đang mở. ADMIN không đọc được hồ sơ, tệp, kiểm kê, kiện hay trạm đo.

## IoT và kiện bàn giao

Chỉ POST `/iot/readings` nhận bản tin không dùng phiên, với hai header `X-Station-Id` và `X-Station-Key`. Số đo cũng đến qua MQTT, xem [đường đi của số đo](bao-quan.md). Các đường dẫn còn lại chỉ dành cho cán bộ và yêu cầu CSRF khi ghi.

| Đường dẫn | Kết quả |
|---|---|
| POST /iot/readings | sampleId, measuredAt, humidity, temperature, và battery, lidOpen, water nếu có. 201 khi mới, 204 khi gửi lại đúng mẫu, 400 khi ngoài miền, 409 khi xung đột |
| GET /iot/stations | Danh sách trạm, trạng thái đường truyền, số cảnh báo đang mở |
| GET /iot/stations/{station} | Ngưỡng, 24 số đo và 12 cảnh báo gần nhất |
| PUT /iot/stations/{station}/nguong | humidityMax, temperatureMin, temperatureMax |
| POST /iot/simulate | scenario là NORMAL, HUMID, HOT, LID_OPEN hoặc WATER. station mặc định lab-01, chỉ nhận trạm mô phỏng |
| POST /iot/stations/{station}/ra-vao | Trạm kho, gửi purpose. Mở một lượt ra vào |
| POST /iot/stations/{station}/ra-vao/ket-thuc | Kết thúc lượt của mình |
| POST /iot/stations/{station}/alerts/{id}/ack | 204, hoặc 409 khi cảnh báo đã đổi |
| GET, POST /kien | Danh sách, có thể lọc bằng referral. Lập kiện với referralId, station, sealCode, itemCount, content là REMAINS hoặc RELATIVE. RELATIVE bắt buộc có collectedAt |
| GET /kien/{id} | Chi tiết, lịch sử, tóm tắt số đo từ lúc rời đi đến lúc nhận |
| POST /kien/{id}/buoc | action là DEPART, RECEIVE, RELEASE hoặc CANCEL, kèm version và note. RECEIVE cần sealCode và itemCount |

Kiện RELATIVE trả thêm store_before, bằng giờ thu cộng 72 giờ. Nhận sau mốc này thì kiện vào cách ly.

Khi kiện đang đi, người không phải người gửi không thấy niêm phong và số lượng. ACCEPT của lượt giám định trả 409 khi kiện chưa nhận hoặc đang cách ly.
