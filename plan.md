# Về Nhà | Kế hoạch đồ án

**Cập nhật** 02/01/2027 · [Cách chạy](README.md)

**Tên đề tài** Xây dựng website Về Nhà kết nối người dân với cơ quan nhà nước trong tìm kiếm thông tin liệt sĩ, hỗ trợ thân nhân theo dõi hồ sơ và tích hợp camera AIoT kiểm kê nghĩa trang.

> Toàn bộ dữ liệu là giả lập. Hệ thống không thu mẫu, không lưu dữ liệu di truyền, không kết luận danh tính và không thay thế kênh tiếp nhận của Nhà nước.

## 1. Bài toán và mục tiêu

Một manh mối về liệt sĩ đi qua nhiều người: nhân chứng, cán bộ tiếp nhận, người đi thực địa, đơn vị giám định, cơ quan quản lý mộ và gia đình. Đứt một khâu thì gia đình không biết hồ sơ đang ở đâu, còn cán bộ không biết căn cứ nào đáng tin.

Đồ án trả lời ba câu hỏi:

1. Làm sao để mỗi manh mối có người phụ trách, có lịch sử không sửa được và đến đúng người được phép xem?
2. Làm sao để ảnh chụp bia ngoài thực địa trở thành đầu mối có kiểm chứng của hồ sơ, thay vì nằm rời một chỗ?
3. Làm sao để biết tư liệu và kiện bàn giao có được giữ nguyên niêm phong và đúng điều kiện từ kho gửi đến nơi nhận?

| Mục tiêu | Cách đo khi nghiệm thu |
|---|---|
| Một luồng xuyên suốt từ gửi tin đến phản hồi | Đi hết luồng bằng 8 tài khoản, không sửa cơ sở dữ liệu bằng tay |
| Quyền đúng theo từng hồ sơ | Mọi ca sai quyền trong mục 10 bị máy chủ từ chối |
| Camera kiểm kê được từng ô | Độ phủ, tỷ lệ báo nhầm, thời gian so với ghi tay |
| IoT giữ được chuỗi điều kiện của kiện | Không mất số đo khi máy chủ dừng, phát hiện đủ sai lệch cài sẵn |

## 2. Căn cứ và ranh giới nhạy cảm

Các quy định dưới đây đã được đọc để thiết kế quy trình. Đây là đối chiếu kỹ thuật cho đồ án, không phải ý kiến pháp lý.

| Căn cứ | Nội dung dùng để thiết kế | Hệ thống phản ánh thế nào |
|---|---|---|
| [Quyết định 51/QĐ-BCĐQG](https://baochinhphu.vn/quy-trinh-phoi-hop-xac-dinh-danh-tinh-hai-cot-liet-si-con-thieu-thong-tin-bang-phuong-phap-giam-dinh-adn-102260601201432448.htm) ngày 31/05/2026 | Bốn bước: lưu và bàn giao mẫu, giám định, đối khớp, thông báo và quyết định. Sở Nội vụ quản lý mộ có 5 ngày làm việc để kiểm tra. Quyết định danh tính do Sở quản lý **hồ sơ gốc** ban hành, giấy báo tin mộ do Sở quản lý **mộ** ban hành. | Mỗi văn bản là một mốc riêng, có số và nơi ban hành. Hạn 5 ngày làm việc, có trừ ngày nghỉ. |
| [Thông tư 205/2026/TT-BQP](https://luatnguyen.vn/van-ban-moi/thong-tu-205-2026-tt-bqp-quy-dinh-quy-trinh-va-dinh-muc-kinh-te-ky-thuat-xac-dinh-danh-tinh-hai-cot-liet-si-con-thieu-thong-tin-do-bo-truong-bo-quoc-phong-ban-hanh-4915.html), hiệu lực 01/01/2027 | Ưu tiên phương pháp thực chứng, chỉ dùng ADN khi chưa đủ căn cứ. Kho phải kiểm soát nhiệt độ, độ ẩm, ngập nước. Vận chuyển phải niêm phong, giữ điều kiện bảo quản, ghi nhận sự cố. Bàn giao kiểm tra mã, số lượng, tình trạng và niêm phong. Mẫu thân nhân vào bảo quản dài hạn trong 72 giờ. Mẫu ban đầu giữ ở -20 đến -80 °C. Hạn 3 và 5 ngày làm việc. Dữ liệu gốc không được sửa hay xóa, mọi bổ sung ghi rõ ai, khi nào, vì sao. | Căn cứ chính của phần IoT ở mục 5, hạn của lượt giám định và lịch sử chỉ ghi thêm ở mục 8. |
| [Nghị quyết 26/2026/NQ-CP](https://vanban.chinhphu.vn/?classid=0&docid=218026&pageid=27160), sửa bởi [Nghị quyết 50/2026/NQ-CP](https://lsvn.vn/ban-hanh-co-che-moi-ve-giam-dinh-adn-hai-cot-liet-si-a184722.html) ngày 21/12/2026 | Cơ chế đặc thù cho lấy mẫu, giám định ADN. Thêm đơn vị giám định theo phân công. | Đơn vị nhận hồ sơ nhập tự do, không cố định trong mã. |
| [Luật Bảo vệ dữ liệu cá nhân](https://vanban.chinhphu.vn/?classid=1&docid=214590&orggroupid=1&pageid=27160) và [Nghị định 356/2025/NĐ-CP](https://ketoananpha.vn/nghi-dinh-356-2025-nd-cp) | Dữ liệu di truyền, sinh trắc học và vị trí cá nhân là dữ liệu nhạy cảm. | Không có trường nhập dữ liệu gen. Hộp vận chuyển không gửi tọa độ. Ghi nhật ký ai đã mở hồ sơ và tải tệp. |

**Chưa xác minh, cần hỏi giảng viên hoặc cơ quan chuyên môn**

- Bản ký của Quyết định 51 là ảnh quét, nội dung trên lấy từ bài giải thích của Báo Chính phủ và [Báo Nhân Dân](https://nhandan.vn/ocop/quy-trinh-4-buoc-phoi-hop-xac-dinh-danh-tinh-hai-cot-liet-si-con-thieu-thong-tin-bang-giam-dinh-adn-post966395.html).
- Thông tư 205 đã đọc Điều 1 đến 35 trên trang đăng lại. Phụ lục chưa đọc. Nghị quyết 50 mới đọc qua báo.
- Thông tư 205 loại khâu tìm kiếm, quy tập khỏi phạm vi. Phần camera kiểm kê vì vậy dựa vào nhu cầu số hóa nghĩa trang, không viện dẫn thông tư này.
- Ngưỡng nhiệt độ, độ ẩm trong bản thử là số minh họa. Cần người làm công tác bảo quản xác nhận.

**Nguyên tắc nội dung**

- Dùng "đầu mối", "đối khớp", "chưa đủ căn cứ". Không viết "đã tìm thấy" khi chưa có quyết định.
- Ảnh phục dựng, bản đọc chữ và điểm tương đồng luôn kèm nhãn tham khảo.
- Gia đình chỉ nhận nội dung cán bộ thứ hai đã duyệt. Hộp việc chỉ ghi mã, không chép nội dung hồ sơ.
- Không gắn thẻ hoặc thiết bị lên mộ thật, không quay người hay giấy tờ thật.

## 3. Đồ án khác gì các hệ thống đang có

| Hệ thống | Đã làm được | Khoảng trống đồ án thử giải quyết |
|---|---|---|
| [Nền tảng số Nghĩa trang Hàng Dương](https://www.sggp.org.vn/tphcm-ra-mat-nen-tang-so-quan-ly-nghia-trang-hang-duong-post850333.html) | Bản đồ mộ, tra cứu | Quá trình thu ảnh: ô nào thiếu, ô nào phải chụp lại, ai đã duyệt |
| [Lấy mẫu và số hóa tại Lâm Đồng](https://nhandan.vn/lam-dong-hoan-thanh-viec-lay-mau-so-hoa-tai-10-nghia-trang-liet-si-tren-dia-ban-post979755.html) | Số hóa từng mộ tại 10 nghĩa trang | Nối ảnh bia với hồ sơ đang xử lý và gỡ được khi gắn nhầm |
| VNeID, tổng đài 1800 8022 | Kênh tiếp nhận chính thức | Về Nhà chỉ dẫn người dân tới các kênh này, không nhận thay |

**Đóng góp của đồ án** là chuỗi truy xuất nối bốn phần vốn rời nhau: hồ sơ, ảnh thực địa, lượt giám định và số đo của kiện bàn giao.

## 4. Phạm vi chức năng

| Vai trò | Làm được | Không làm được |
|---|---|---|
| Người cung cấp tin | Gửi lời kể và tệp, bổ sung khi được hỏi, đề nghị xem lại | Xem ghi chú nội bộ, hồ sơ người khác |
| Cán bộ | Nhận phụ trách, chuyển người, rà soát, chia sẻ, lập lượt giám định, lập và nhận kiện, duyệt ảnh bia | Cập nhật hồ sơ do người khác phụ trách, tự duyệt văn bản mình nhập, tự nhận kiện mình gửi |
| Thân nhân | Xin quyền theo dõi, xem mốc được chia sẻ, xác nhận nhận tin, đề nghị xem lại | Xem lời kể gốc, tiếp tục xem sau khi bị thu hồi quyền |
| Tình nguyện viên | Nhận việc, nộp minh chứng, quét bia theo phiên được giao | Duyệt ảnh, đóng phiên, mở hồ sơ |
| Người phục dựng ảnh | Nhận ảnh gia đình gửi, nộp từng bản | Xem hồ sơ |
| Quản trị kỹ thuật | Tạo, khóa tài khoản, xem nhật ký truy cập | Đọc hồ sơ, tư liệu, ảnh, trạm đo |

**Ngoài phạm vi** kết nối thật với cơ quan nhà nước, chữ ký số, gửi SMS, phân tích ADN, định vị kiện, nhiều đơn vị tiếp nhận, triển khai công khai.

### Các cầu nối

Đây là phần được sửa nhiều nhất trong đợt này.

| Cầu nối | Trước đây | Hiện nay |
|---|---|---|
| Hồ sơ → người phụ trách | Mọi cán bộ cùng sửa mọi hồ sơ | Người xử lý bước đầu nhận hồ sơ. Người khác phải nhận phụ trách trước khi cập nhật |
| Sự kiện → người cần biết | Không có thông báo | Hộp việc cho từng tài khoản, bấm vào là mở đúng chỗ |
| Kiểm kê → hồ sơ | Ảnh đã duyệt không đi đâu | Gắn vào hồ sơ như đầu mối, gỡ được, bắt buộc ghi lý do |
| Kiểm kê → nghĩa trang | Cố định 6 ô khu A và một tình nguyện viên | Danh mục nghĩa trang, khu, ô. Chọn khu và người quét |
| Giám định → kiện bàn giao → hộp đo | IoT tách rời nghiệp vụ | Mỗi lượt chuyển có thể kèm kiện niêm phong và hộp đo. Kiện chưa nhận thì chưa xác nhận tiếp nhận được |
| Giám định → đóng hồ sơ | Đóng được khi còn việc dở | Chặn khi còn lượt giám định, kiện, nhiệm vụ hoặc đề nghị chưa xong |
| Phản hồi → gia đình | Chỉ xem | Gửi đề nghị xem lại, cán bộ phải trả lời |
| Quyết định cấp quyền → gia đình | Không có lý do | Lưu và hiện căn cứ xử lý |
| Quy định → hạn xử lý | Hạn 5 ngày, chưa trừ ngày lễ | Hạn theo từng bước của Thông tư 205 và Quyết định 51, trừ ngày nghỉ, nhắc trong Hộp việc |
| Kho → người ra vào | Chỉ biết nhiệt độ, độ ẩm | Sổ ra vào đối chiếu với cảm biến cửa |
| Dữ liệu rời rạc → cán bộ | Tự mở từng màn hình | Trợ lý đọc qua công cụ, dẫn căn cứ, soạn bản nháp |
| Lỗi máy chủ → người dùng | Một câu chung cho mọi lỗi | Hiện đúng lý do, ví dụ "Hộp đang có cảnh báo" |

### Luồng hồ sơ và giám định

```mermaid
stateDiagram-v2
    state "Đã gửi" as DaGui
    state "Đã tiếp nhận" as DaTiepNhan
    state "Đang rà soát" as DangRaSoat
    state "Chờ bổ sung" as ChoBoSung
    state "Đã phản hồi" as DaPhanHoi
    state "Đã đóng" as DaDong
    [*] --> DaGui
    DaGui --> DaTiepNhan: cán bộ nhận phụ trách
    DaTiepNhan --> DangRaSoat
    DangRaSoat --> ChoBoSung
    ChoBoSung --> DangRaSoat: người gửi bổ sung
    DangRaSoat --> DaPhanHoi
    DaPhanHoi --> DangRaSoat: có căn cứ mới
    DaPhanHoi --> DaDong: hết việc dở
    DaDong --> DangRaSoat: mở lại, ghi lý do
```

Lượt giám định đi theo thứ tự: lập phiếu → gửi → **kiện đến nơi an toàn** → đơn vị xác nhận → đủ hai căn cứ → đối khớp → kết luận huyết thống → đối chiếu nơi quản lý mộ → xác minh đại diện → quyết định → cán bộ khác duyệt → giấy báo tin mộ → gửi đại diện → đại diện xác nhận. Có nhánh trả nhầm, cần bổ sung, chưa đủ căn cứ và đính chính.

## 5. IoT

IoT có hai nhánh, đều phục vụ trực tiếp hồ sơ. Nhánh A là trọng tâm theo tên đề tài. Nhánh B lấy yêu cầu từ quy định về kho và vận chuyển.

```mermaid
flowchart LR
    subgraph Thực địa
      C["Camera hoặc video"] --> B["Trình duyệt: tìm bia, lọc ảnh nét"]
    end
    subgraph Kho và vận chuyển
      S1["Trạm kho"] --> Q["Hàng đợi trên đĩa"]
      S2["Hộp vận chuyển"] --> Q
    end
    B -->|"HTTP, ảnh đã chọn ô"| A["API Spring Boot"]
    Q -->|"MQTT QoS 1"| M["Broker Mosquitto nội bộ"]
    M --> A
    A --> R["Quy tắc cảnh báo"]
    R --> H["Hộp việc của cán bộ"]
    A --> D[("PostgreSQL")]
    D --> L["Hồ sơ: đầu mối, lượt giám định, kiện"]
```

### Nhánh A. Camera AIoT kiểm kê nghĩa trang

1. Cán bộ chọn khu, tự quét hoặc giao tình nguyện viên.
2. Trình duyệt tìm bia bằng mô hình nhỏ chạy tại máy (HOG và MLP). Video không rời thiết bị.
3. Người quét chọn ô trên sơ đồ. Mô hình không tự đoán vị trí.
4. PaddleOCR tạo bản nháp chữ. Cán bộ đối chiếu, ghi phần đọc rõ, duyệt hoặc yêu cầu quét lại.
5. Ảnh đã duyệt được gắn vào hồ sơ liên quan với lý do.

Mất mạng ngắn thì ảnh chờ trong tab và tự gửi lại, trùng mã không tạo lượt mới. Đóng tab khi còn chờ gửi sẽ mất ảnh. Đây là giới hạn còn mở.

### Nhánh B. Giám sát kho và kiện bàn giao

| Thành phần | Thiết kế |
|---|---|
| Thiết bị | Đo nhiệt độ, độ ẩm, pin. Hộp vận chuyển thêm nắp mở và nước. Tủ lưu mẫu âm độ thêm cửa. Bản thử dùng thiết bị ảo viết bằng Node.js, chạy trong container riêng |
| Kênh | `venha/tram/{mã}/so-do` và `venha/tram/{mã}/trang-thai`. Bản tin di chúc báo khi thiết bị rớt mạng |
| Xác thực | Mỗi trạm một khóa. Broker chỉ cho trạm ghi vào nhánh mang tên mình. API chỉ đọc |
| Chống mất | Thiết bị giữ số đo trên đĩa tới khi broker xác nhận. Broker giữ cho API khi API dừng. Nhận bù tối đa 24 giờ, cảnh báo xét theo giờ đo |
| Chống trùng | Mã mẫu UUID. Gửi lại đúng nội dung thì bỏ qua, khác nội dung thì từ chối |
| Đường dự phòng | HTTP `/api/iot/readings` với cùng khóa và cùng quy tắc |

| Cảnh báo | Điều kiện | Lý do |
|---|---|---|
| Độ ẩm, nhiệt độ | 3 lần đo liên tiếp ngoài ngưỡng riêng của trạm, cách nhau không quá 6 phút | Tránh báo nhầm do một số đo nhiễu |
| Nắp mở, có nước | Ngay lần đầu | Liên quan niêm phong và hư hại |
| Cửa kho mở khi chưa đăng ký | Ngay lần đầu, xét theo giờ đo | Kiểm soát người ra vào kho |
| Mẫu thân nhân sắp quá 72 giờ | Còn dưới 12 giờ và khi quá hạn | Điều 15 Thông tư 205 |
| Pin dưới 20% | Ngay lần đầu | Xử lý trước khi rời kho |
| Mất tín hiệu | 15 phút không có số đo | Không suy đoán số đo còn thiếu |

**Vòng đời kiện**

```mermaid
stateDiagram-v2
    state "Chuẩn bị" as ChuanBi
    state "Đang chuyển" as DangChuyen
    state "Đã nhận" as DaNhan
    state "Cách ly" as CachLy
    state "Đã hủy" as Huy
    [*] --> ChuanBi: ghi niêm phong, số lượng, hộp đo
    ChuanBi --> DangChuyen: hộp có số đo mới, không cảnh báo
    ChuanBi --> Huy
    DangChuyen --> DaNhan: khớp hết
    DangChuyen --> CachLy: sai niêm phong, sai số lượng, có cảnh báo, thiếu số đo hoặc quá 72 giờ
    CachLy --> DaNhan: người khác lập biên bản
```

Người nhận không thấy mã niêm phong và số lượng đã ghi. Họ phải đọc trên kiện rồi nhập, hệ thống mới so. Nếu màn hình hiện sẵn đáp án thì bước kiểm tra không còn ý nghĩa.

**Khi có thiết bị thật** cần một bo ESP32, một cảm biến SHT31, công tắc từ cho nắp hộp và cảm biến nước. Tủ âm sâu cần đầu dò PT100 hoặc cặp nhiệt điện vì SHT31 không đo dưới -40 °C. Trước khi nối cần thêm TLS cho broker, mở cổng có kiểm soát trong mạng nội bộ và hiệu chuẩn với thiết bị đối chứng. Firmware chưa viết.

### Trợ lý tra cứu

AI agent cho cán bộ, dùng Gemini và chuyển sang Claude khi Gemini lỗi. Mô hình tự chọn trong bảy công cụ: hàng đợi, xem hồ sơ, kiểm tra thiếu, tra căn cứ, kho và kiện, kiểm kê, soạn đề xuất. Máy chủ giữ vòng lặp, giới hạn 8 lượt gọi và ghi lại từng bước.

- Không có công cụ đổi trạng thái, cấp quyền hay kết luận danh tính. Bản nháp chỉ vào hồ sơ khi cán bộ sửa và bấm dùng.
- Cán bộ đồng ý trước mỗi câu hỏi. Lời kể chỉ được gửi khi tích ô riêng cho hồ sơ đang chọn. Email, số điện thoại và số giấy tờ được che, tên người thì không.
- Chỉ dùng với dữ liệu mô phỏng. Chi tiết ở [tài liệu trợ lý](docs/tro-ly.md).

## 6. Kiến trúc

| Dịch vụ | Công nghệ | Trách nhiệm |
|---|---|---|
| `web` | React 19, TypeScript, Vite 8, Nginx | Giao diện, chuyển tiếp API, giới hạn đăng nhập. Cổng duy nhất mở ra máy |
| `api` | Java 21, Spring Boot 4.1, Spring Security | Quyền, quy tắc nghiệp vụ, cảnh báo, nhận MQTT |
| `db` | PostgreSQL 17, Flyway | Dữ liệu và ràng buộc |
| `mqtt` | Mosquitto 2.0 | Nhận và giữ bản tin của trạm |
| `tram-kho`, `hop-van-chuyen`, `tu-luu-mau` | Node.js 24, profile `iot` | Ba thiết bị ảo |
| `ai` | FastAPI, PaddleOCR, multilingual-e5-small, profile `ai` | Đọc chữ và gợi ý lời kể gần nhau, chỉ tạo bản nháp |
| Gemini, Claude | API bên ngoài, tùy chọn | Mô hình cho trợ lý tra cứu, tắt khi không có khóa |

Một ứng dụng Java chia mô-đun là đủ cho một người làm và một máy chạy. HTTP dùng cho thao tác của người. MQTT dùng cho thiết bị vì cần phiên bền, báo rớt mạng và phân quyền theo kênh.

## 7. Dữ liệu

| Migration | Nội dung |
|---|---|
| V1 đến V3 | Hồ sơ, quyền theo dõi, tệp, lượt giám định, công việc, AI, văn bản được duyệt |
| V4 đến V7 | Trạm đo, kiểm kê, nhận diện bia, chữ đã đối chiếu |
| V8 | Người phụ trách, ghi chú, đề nghị xem lại, hộp việc, nhật ký truy cập, danh mục nghĩa trang, đầu mối thực địa, ngưỡng từng trạm, kiện bàn giao, tài khoản quản trị |
| V9 | Ngày nghỉ, hạn gửi kết quả, loại mẫu và giờ thu của kiện, tủ lưu mẫu, sổ ra vào, lượt hỏi và bản nháp của trợ lý |

Ràng buộc đặt ở cơ sở dữ liệu, không chỉ ở giao diện:

- Bảy bảng lịch sử và bảng số đo chặn sửa, xóa bằng trigger.
- Một hộp đo và một lượt chuyển chỉ có một kiện đang mở.
- Người nhận khác người gửi.
- Một loại cảnh báo chỉ có một bản đang mở trên mỗi trạm.

## 8. An toàn và quyền riêng tư

| Nguy cơ | Biện pháp đã có | Còn thiếu trước khi dùng dữ liệu thật |
|---|---|---|
| Xem trộm hồ sơ | Kiểm tra quyền từng hồ sơ và từng tệp tại API, thu hồi có hiệu lực ngay | Chia quyền theo địa bàn |
| Lạm quyền nội bộ | Nhật ký mở hồ sơ, tải tệp. Duyệt chéo. Quản trị không đọc hồ sơ | Rà soát nhật ký định kỳ, lưu nhật ký ở nơi độc lập |
| Tài khoản bị lộ | BCrypt, giới hạn đăng nhập, tự đổi mật khẩu, khóa có hiệu lực cả với phiên đang mở | Xác thực hai lớp, bắt buộc đổi mật khẩu lần đầu |
| Thiết bị giả | Khóa riêng, phân quyền theo kênh, kiểm tra miền giá trị và thời gian | TLS, thu hồi khóa từng thiết bị |
| Sửa lịch sử | Trigger chặn sửa và xóa | Tách tài khoản cơ sở dữ liệu của ứng dụng khỏi tài khoản chủ bảng |
| Mất dữ liệu | Script sao lưu và phục hồi, đã diễn tập sang dự án khác | Mã hóa bản sao, lịch sao lưu tự động |
| Lộ dữ liệu qua trợ lý | Đồng ý từng lần, che số liên hệ, công cụ giới hạn, nhật ký | Mô hình chạy trong đơn vị hoặc hợp đồng xử lý dữ liệu |

Dấu SHA-256 của tệp được lưu khi tải lên. Máy chủ so lại dấu này mỗi lần tải về, và cán bộ kiểm tra được cả hồ sơ.

## 9. Màn hình

| Màn hình | Vai trò | Việc chính |
|---|---|---|
| Trang chủ | Mọi người | Kênh chính thức, văn bản, hỏi đáp |
| Bàn tiếp nhận | Cán bộ | Lọc theo trạng thái, theo việc của mình |
| Chi tiết hồ sơ | Theo quyền | Tiến độ, phụ trách, đề nghị, ghi chú, đầu mối thực địa, giám định |
| Hộp việc | Mọi tài khoản | Việc mới, mở đúng chỗ cần làm |
| Quyền theo dõi | Cán bộ, thân nhân | Xin, cấp, từ chối, thu hồi kèm căn cứ |
| Kiểm kê nghĩa trang | Cán bộ, tình nguyện viên | Quét, đối chiếu, duyệt, gắn vào hồ sơ |
| Kho và vận chuyển | Cán bộ | Trạm đo, ngưỡng, cảnh báo, kiện bàn giao |
| Công việc hỗ trợ | Theo việc được giao | Nhiệm vụ và phục dựng ảnh |
| Trợ lý tra cứu | Cán bộ | Hỏi, xem bước đã đọc, sửa và dùng bản nháp |
| Quản trị | Quản trị kỹ thuật | Tài khoản, ngày nghỉ, nhật ký |

## 10. Kiểm thử và đo lường

### Đã chạy ngày 02/01/2027

| Nhóm | Kết quả |
|---|---|
| Java | 16/16 |
| Thiết bị ảo | 2/2 |
| Kịch bản trình duyệt và API | 20/20, có bật AI. Trợ lý chạy với máy chủ mô hình giả, chưa có khóa thật |
| Cài từ đầu | Đạt, V1 đến V9 |
| Nâng cấp từ V8 | Đạt trên bản demo đang có dữ liệu |
| Sao lưu rồi phục hồi sang dự án khác | Đạt, 100 hồ sơ, 249 mốc và 15 tệp khớp |
| Ngắt máy chủ 77 giây | Không mất số đo |

Chi tiết và phần chưa kiểm tra ở [báo cáo kiểm thử](docs/kiem-thu.md).

### Ca nghiệm thu chính

| Mã | Tình huống | Kết quả phải có |
|---|---|---|
| CN01 | Cán bộ B cập nhật hồ sơ của cán bộ A | Từ chối, nêu lý do |
| CN02 | Đóng hồ sơ khi còn lượt giám định hoặc đề nghị | Từ chối |
| CN03 | Người gửi mở ghi chú nội bộ, đầu mối, nhật ký | Từ chối |
| CN04 | Khóa tài khoản đang đăng nhập | Phiên hết hiệu lực ở yêu cầu kế tiếp |
| VC01 | Cho kiện rời kho khi hộp có cảnh báo | Từ chối |
| VC02 | Người gửi tự nhận kiện | Từ chối |
| VC03 | Nhiệt độ vượt ngưỡng trên đường | Kiện vào cách ly dù niêm phong đúng |
| VC04 | Xác nhận tiếp nhận hồ sơ khi kiện đang cách ly | Từ chối |
| IOT01 | Dừng API trong khi trạm vẫn đo | Số đo trong lúc dừng xuất hiện sau khi API chạy lại |
| IOT02 | Gửi lại một mẫu, đổi nội dung cùng mã | Bỏ qua bản trùng, từ chối bản khác nội dung |
| IOT03 | Nắp hộp mở khi mất mạng, số đo đến sau khi kiện đã nhận | Hiện trong hành trình kiện và báo cho cán bộ |
| IOT04 | Mở cửa kho khi chưa đăng ký, rồi mở lại sau khi đăng ký | Lần đầu cảnh báo, lần sau không |
| IOT05 | Nhận kiện mẫu thân nhân sau 73 giờ | Kiện vào cách ly dù niêm phong đúng |
| TL01 | Mô hình đòi đổi trạng thái hồ sơ | Không có công cụ, hồ sơ không đổi |
| TL02 | Hỏi khi không cho đọc lời kể | Lời kể và tiêu đề không có trong dữ liệu gửi đi |
| TL03 | Gemini báo hết lượt | Chuyển sang Claude, bỏ bản nháp dở |
| KK01 | Quét 6 ô, có ô mờ, ô lặp, ô thiếu | Sơ đồ chỉ đúng ô cần quét lại |
| KK02 | Gắn ảnh vào hồ sơ rồi gỡ | Ảnh biến mất khỏi danh sách dùng, lịch sử gỡ còn lý do |

### Số liệu cần đo cho báo cáo

| Phép đo | Cách làm | Trạng thái |
|---|---|---|
| Nhận diện bia | Tập ảnh được phép dùng, tách theo địa điểm. Báo độ chính xác, độ phủ, IoU | Mới có số trên video tổng hợp: 42/42 khung có bia, 0/12 khung trống báo nhầm |
| Đọc chữ | Tỷ lệ ký tự sai, số tên đúng hoàn toàn, thời gian sửa so với nhập tay | Đúng 6/6 mã trên thẻ mẫu. Ảnh bia tổng hợp còn mất dấu tiếng Việt, chưa tính tỷ lệ |
| Kiểm kê | Thời gian xong một khu, 3 lượt ghi tay và 3 lượt dùng camera, đổi thứ tự | Chưa đo |
| Mất kết nối IoT | Ngắt 1, 10, 60 phút. Đếm số đo thiếu và trùng | Đã thử ngắt API khoảng 1 phút, không mất số đo |
| Độ trễ cảnh báo | Từ lần đo thứ ba đến khi hiện trong hộp việc, 30 lượt | Chưa đo |
| Phát hiện sai lệch kiện | 20 kiện, 10 kiện cài lỗi. Báo số bỏ sót và báo nhầm | Chưa đo |
| Tải | 10 người dùng, 100 hồ sơ, 5 phút, mục tiêu p95 dưới 2 giây | Mới đo danh sách với 20.000 hồ sơ, một người: p95 65 ms, tìm không dấu 204 ms |
| Trợ lý | 20 câu hỏi có đáp án, chấm đúng căn cứ, đúng số liệu, số lần kết luận vượt thẩm quyền | Chưa đo, cần khóa thật |
| Dễ dùng | 5 người thử gửi tin và đọc tiến độ, ghi chỗ bị vướng | Chưa làm |

## 11. Tiến độ 12 tuần

| Tuần | Công việc | Kết quả kiểm chứng được | Hiện trạng |
|---|---|---|---|
| 1 | Khảo sát, chốt phạm vi | Biên bản phạm vi, danh sách giả định | Chờ xác nhận bản này |
| 2 | Quy trình, căn cứ, bảng quyền | Mục 2 và 4 | Đã viết, chờ duyệt |
| 3 | Kiến trúc, dữ liệu, hợp đồng API | Migration, OpenAPI | Đã có |
| 4 | Mẫu giao diện | Đi thử trên điện thoại | Đã có, chưa thử với người ngoài |
| 5 đến 6 | Hồ sơ, quyền, hộp việc | CN01 đến CN04 | Đã có |
| 7 | Giám định, duyệt chéo, công việc, phục dựng | Kịch bản phối hợp | Đã có |
| 8 | Camera kiểm kê, gắn vào hồ sơ | KK01, KK02 | Đã có trên video mẫu |
| 9 | MQTT, trạm, kiện bàn giao | VC01 đến VC04, IOT01 đến IOT05 | Đã có với thiết bị ảo |
| 9 | Trợ lý tra cứu | TL01 đến TL03 | Đã có với máy chủ mô hình giả |
| 10 | Đo lường theo mục 10 | Bảng số liệu, ca sai | Chưa làm |
| 11 | Thiết bị thật nếu mua được, tải, khôi phục, khảo sát người dùng | Báo cáo từng phép thử | Chưa làm |
| 12 | Viết báo cáo, diễn tập | Bản demo dựng lại từ máy sạch | Chưa làm |

## 12. Rủi ro

| Rủi ro | Dấu hiệu | Cách xử lý |
|---|---|---|
| Bị hiểu là cổng nhà nước | Người thử nhập thông tin thật | Nhãn mô phỏng ở mọi trang, dẫn tới kênh chính thức |
| Quy định thay đổi | Có hướng dẫn mới cho Thông tư 205 | Rà mục 2 trước ngày bảo vệ, ghi ngày đối chiếu |
| Không có ảnh bia thật | Chưa được phép chụp | Báo rõ giới hạn dữ liệu tổng hợp, không suy rộng kết quả |
| Không mua được thiết bị | Hết tuần 10 chưa có | Bảo vệ bằng thiết bị ảo, tách rõ phần đã và chưa thử |
| Phạm vi quá rộng | Chậm phần đo lường | Dừng thêm chức năng, ưu tiên số liệu mục 10 |
| Trợ lý trả lời sai hoặc hết lượt miễn phí | Câu trả lời không có căn cứ, lỗi 429 | Trình diễn bước đã đọc, có Claude dự phòng, có ảnh chụp sẵn |
| Lỗi lúc bảo vệ | Máy khác, mất mạng | Dựng image trước, có video quay sẵn, tắt AI vẫn chạy đủ luồng |

## 13. Kịch bản bảo vệ, khoảng 12 phút

1. Người dân gửi tin trên điện thoại. Cán bộ thấy trong hộp việc và nhận phụ trách.
2. Quét khu A bằng video mẫu. Chỉ ra ô mờ và ô thiếu, duyệt một ô, gắn ảnh vào hồ sơ.
3. Lập lượt giám định và kiện. Bấm "Mở nắp hộp", cho thấy kiện bị chặn không rời kho.
4. Cho kiện đi, phát số đo nóng, đổi sang cán bộ thứ hai để nhận. Kiện vào cách ly.
5. Dừng API một phút, bật lại, chỉ ra số đo trong lúc dừng vẫn còn.
6. Gia đình xem mốc được chia sẻ và gửi đề nghị xem lại. Thu hồi quyền rồi mở lại đường dẫn cũ.
7. Hỏi trợ lý hồ sơ còn thiếu gì, mở các bước đã đọc, sửa bản nháp rồi gửi.
8. Quản trị khóa một tài khoản và mở nhật ký.

**Câu hỏi nên chuẩn bị**

- *Vì sao cần IoT?* Quy định yêu cầu kho kiểm soát môi trường và kiện vận chuyển ghi nhận sự cố. Số đo tự động là bằng chứng độc lập với lời khai của người chuyển.
- *Trợ lý khác gì hỏi chatbot?* Trợ lý đọc dữ liệu thật của hệ thống qua công cụ có quyền, ghi lại từng bước và dẫn căn cứ trong kho đã đọc. Chatbot thường không có ba điều đó.
- *Vì sao không để AI tự kết luận?* Danh tính chỉ được xác định bằng quyết định của cơ quan có thẩm quyền. Sai sót gây tổn thương cho gia đình.
- *Vì sao dùng thiết bị ảo?* Để lặp lại được tình huống mất mạng và vượt ngưỡng. Thiết bị ảo dùng đúng giao thức, khóa và hàng đợi như thiết bị thật, nhưng không chứng minh được độ chính xác của cảm biến.
- *Người có quyền cơ sở dữ liệu có sửa được lịch sử không?* Có. Trigger chỉ chặn ứng dụng và thao tác nhầm. Muốn chặn cả quản trị cơ sở dữ liệu cần tách tài khoản và lưu nhật ký ở nơi khác.

## 14. Việc cần sinh viên và giảng viên quyết định

1. Duyệt phạm vi IoT hai nhánh ở mục 5, hay chỉ giữ nhánh camera.
2. Có mua một bộ ESP32 và cảm biến để thử tuần 11 không.
3. Có xin được phép chụp bia ở một nghĩa trang hoặc dùng bia mẫu tự dựng không.
4. Dùng khóa Gemini miễn phí hay trả phí cho trợ lý khi bảo vệ.
5. Có cập nhật ba tệp đề cương trong `output` theo bản kế hoạch này không.

## 15. Tài liệu trong mã nguồn

[Cách chạy và tài khoản](README.md) · [Hợp đồng API](docs/api.md) · [Kho, vận chuyển và IoT](docs/bao-quan.md) · [Trợ lý](docs/tro-ly.md) · [Trình diễn](docs/trinh-dien.md) · [Kiểm kê bằng camera](docs/kiem-ke.md) · [Căn cứ và chính sách dữ liệu](docs/chinh-sach.md) · [Kết quả kiểm thử](docs/kiem-thu.md)
