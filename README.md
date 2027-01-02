# Về Nhà

Website kết nối người dân với cơ quan nhà nước trong tìm kiếm thông tin liệt sĩ, hỗ trợ thân nhân theo dõi hồ sơ và tích hợp camera AIoT kiểm kê nghĩa trang. Đồ án tốt nghiệp của Nguyễn Văn Séc.

> **Toàn bộ dữ liệu là giả lập.** Đây không phải kênh tiếp nhận của Nhà nước. Hệ thống không thu mẫu, không lưu dữ liệu di truyền và không kết luận danh tính. Người có thông tin thật hãy gọi **1800 8022** (miễn phí) hoặc dùng VNeID.

[Bối cảnh](#1-bối-cảnh-và-số-liệu) · [Căn cứ](#2-nghị-quyết-quyết-định-thông-tư) · [Chức năng](#3-chức-năng) · [IoT](#4-iot-có-phù-hợp-đề-tài-không) · [Trợ lý AI](#5-ai-trong-đồ-án) · [Mở rộng](#6-kiến-trúc-và-khả-năng-mở-rộng) · [Cài đặt](#7-cài-đặt-trên-windows) · [Kiểm thử](#9-kiểm-thử) · [Còn thiếu](#10-còn-thiếu-gì)

## 1. Bối cảnh và số liệu

Một manh mối về liệt sĩ đi qua nhiều người: nhân chứng, cán bộ tiếp nhận, người đi thực địa, đơn vị giám định, cơ quan quản lý mộ và gia đình. Đứt một khâu thì gia đình không biết hồ sơ đang ở đâu, còn cán bộ không biết căn cứ nào đáng tin.

| Số liệu công bố | Thời điểm | Nguồn |
|---|---|---|
| Hơn 76.300 mẫu hài cốt đã tiếp nhận, lưu trữ. Khoảng 18.000 mẫu cần giám định ADN, mới làm hơn 2.000 | 09/12/2026 | [Báo Chính phủ](https://baochinhphu.vn/quyet-tam-hoan-thanh-vuot-cac-muc-tieu-chien-dich-500-ngay-dem-truoc-27-7-2027-tao-dot-pha-xac-dinh-danh-tinh-liet-si-102261209133245769.htm) |
| 35 trường hợp xác định được danh tính bằng ADN, hơn 800 bằng phương pháp thực chứng | 09/12/2026 | Như trên |
| Hơn 342.000 mẫu thân nhân đã thu | 09/12/2026 | Như trên |
| 207.656 hài cốt đã lấy mẫu, 265.761 mẫu thân nhân | Cuối tháng 9/2026 | [VietnamPlus](https://www.vietnamplus.vn/tang-nang-luc-giam-dinh-adn-de-hon-207000-hai-cot-liet-sy-co-them-co-hoi-duoc-xac-dinh-danh-tinh-post1140512.amp) |

Hai con số cho thấy trọng tâm của đồ án:

- **Thực chứng cho kết quả nhiều hơn ADN** ở thời điểm hiện nay. Vì vậy việc gom đủ đơn vị, ngày và nơi hy sinh, nơi an táng ban đầu là phần đầu tiên của hệ thống.
- **Số mẫu phải giữ lớn hơn nhiều số mẫu đã giám định.** Mẫu nằm trong kho và trên đường lâu, nên theo dõi điều kiện kho và chuỗi bàn giao có ý nghĩa thực tế.

## 2. Nghị quyết, quyết định, thông tư

Bảng này nêu nội dung đã dùng để thiết kế. Đây là đối chiếu kỹ thuật cho đồ án, không phải ý kiến pháp lý. Chi tiết từng điều ở [docs/chinh-sach.md](docs/chinh-sach.md).

### Trực tiếp về xác định danh tính

| Văn bản | Nội dung chính | Phần mềm phản ánh |
|---|---|---|
| [Nghị quyết 26/2026/NQ-CP](https://vanban.chinhphu.vn/?classid=0&docid=218026&pageid=27160) (06/05/2026) | Cơ chế đặc thù tháo gỡ vướng mắc lấy mẫu, giám định ADN | Khung bối cảnh, hiển thị ở Tin và hướng dẫn |
| [Nghị quyết 50/2026/NQ-CP](https://lsvn.vn/ban-hanh-co-che-moi-ve-giam-dinh-adn-hai-cot-liet-si-a184722.html) (21/12/2026) | Sửa Nghị quyết 26: thêm đơn vị giám định, cho dùng công nghệ mới khi được duyệt, thực hiện đến hết 31/7/2027 | Đơn vị nhận hồ sơ nhập tự do, không cố định trong mã |
| [Quyết định 27/QĐ-BCĐQG](https://vanban.chinhphu.vn/?docid=217307&orggroupid=2&pageid=27160) (22/03/2026) | Kế hoạch Chiến dịch 500 ngày đêm | Khung bối cảnh |
| [Quyết định 51/QĐ-BCĐQG](https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/6/51-bcd.signed.pdf) (31/05/2026) | Quy trình phối hợp bốn bước. Sở Nội vụ quản lý mộ kiểm tra trong 5 ngày làm việc | Các mốc của lượt giám định, hạn 5 ngày |
| [Thông tư 205/2026/TT-BQP](https://vanban.chinhphu.vn/?classid=1&docid=220416&pageid=27160&typegroupid=6), hiệu lực **01/01/2027**, thay Thông tư 119/2023/TT-BQP | Quy trình kỹ thuật từ thực chứng, lưu mẫu, vận chuyển đến kết luận | Xem bảng dưới |
| [Công văn 12126/VPCP-KGVX](https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/11/12126_vpcp-kgvx_24112026_1-signed.signed.pdf) (24/11/2026), [Thông báo 173/TB-VPCP](https://vanban.chinhphu.vn/?docid=217517&orggroupid=2&pageid=27160) | Chỉ đạo phối hợp và thông báo kết quả đối khớp | Khung bối cảnh |

### Thông tư 205 đi vào phần mềm ở đâu

| Điều | Yêu cầu | Chức năng |
|---|---|---|
| 5 | Thực chứng trước, ADN khi chưa đủ căn cứ | Lượt giám định chỉ lập từ hồ sơ đang rà soát. Trợ lý có danh mục thông tin còn thiếu |
| 8 | Mẫu hài cốt niêm phong, giữ điều kiện trên đường, sự cố phải ghi nhận | Kiện niêm phong, hộp đo đi kèm, cách ly khi có sai lệch |
| 12 | Kho kiểm soát nhiệt độ, độ ẩm, ngập nước, người ra vào, có cảnh báo | Trạm đo, ngưỡng riêng, sổ ra vào, cảnh báo cửa mở khi chưa đăng ký |
| 15 | Mẫu thân nhân vào bảo quản dài hạn trong 72 giờ | Kiện ghi giờ thu mẫu, nhắc khi còn 12 giờ, quá hạn thì cách ly |
| 16 | Mẫu ban đầu giữ ở -20 đến -80 °C, tối thiểu 50 năm | Trạm tủ lưu mẫu `tu-01` với ngưỡng âm độ |
| 21 | Kết luận huyết thống là một căn cứ, cơ quan có thẩm quyền quyết định | Kết luận và quyết định là hai mốc riêng, cán bộ thứ hai duyệt |
| 23 | Hạn 3 ngày gửi kết quả, 5 ngày kết luận | Hạn theo ngày làm việc, trừ ngày lễ, có nhắc |
| 25 | Truy xuất được, không sửa dữ liệu gốc, phân quyền, sao lưu | Lịch sử chỉ ghi thêm, kiểm tra SHA-256 của tệp, sao lưu và phục hồi |

Hạn 3 ngày gửi thông báo sau đối khớp thuộc đơn vị quản lý dữ liệu thân nhân, ngoài phạm vi theo dõi của đơn vị mô phỏng.

### Khung pháp luật liên quan

| Văn bản | Ảnh hưởng tới thiết kế |
|---|---|
| [Pháp lệnh Ưu đãi người có công, văn bản hợp nhất 123/2026](https://vanban.chinhphu.vn/?docid=219109&pageid=27160) | Khái niệm liệt sĩ, thân nhân, thẩm quyền ra quyết định |
| [Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15](https://vanban.chinhphu.vn/?classid=1&docid=214590&orggroupid=1&pageid=27160), [Nghị định 356/2025/NĐ-CP](https://vanban.chinhphu.vn/?docid=216387&pageid=27160) | Không có trường dữ liệu gen, kiện không gửi tọa độ, có nhật ký truy cập, hỏi đồng ý trước khi gửi dữ liệu cho trợ lý |
| [Luật Trí tuệ nhân tạo 134/2025/QH15](https://vanban.chinhphu.vn/?docid=216334&pageid=27160&typegroupid=3), [Nghị định 142/2026/NĐ-CP](https://vanban.chinhphu.vn/?classid=0&docid=218029&pageid=27160) | AI chỉ tạo bản nháp, con người quyết định, lưu lại từng bước |
| [Luật An ninh mạng 116/2025/QH15](https://vanban.chinhphu.vn/?classid=&docid=216499&pageid=27160), [Luật Lưu trữ 33/2024/QH15](https://vanban.chinhphu.vn/?classid=1&docid=211191&orggroupid=1&pageid=27160), [Luật Bảo vệ bí mật nhà nước 117/2025/QH15](https://vanban.chinhphu.vn/?classid=1&docid=216500&orggroupid=1&pageid=27160) | Các việc phải rà soát trước khi dùng dữ liệu thật |

**Mức độ đối chiếu.** Thông tư 205 đã đọc toàn văn Điều 1 đến 35 trên [trang đăng lại](https://luatnguyen.vn/van-ban-moi/thong-tu-205-2026-tt-bqp-quy-dinh-quy-trinh-va-dinh-muc-kinh-te-ky-thuat-xac-dinh-danh-tinh-hai-cot-liet-si-con-thieu-thong-tin-do-bo-truong-bo-quoc-phong-ban-hanh-4915.html), chưa đọc phụ lục. Nghị quyết 50 mới đọc qua báo. Bản ký Quyết định 51 là ảnh quét nên dựa vào bài giải thích của Báo Chính phủ. Cần đối chiếu bản ký trước ngày bảo vệ.

## 3. Chức năng

| Vai trò | Làm được |
|---|---|
| Người cung cấp tin | Gửi lời kể và tệp, bổ sung khi được hỏi, đề nghị xem lại |
| Cán bộ | Nhận phụ trách, rà soát, chia sẻ, lập lượt giám định và kiện, duyệt ảnh bia, theo dõi kho, hỏi trợ lý |
| Thân nhân | Xin quyền theo dõi, xem mốc và tệp được chia sẻ, xác nhận đã nhận tin |
| Tình nguyện viên | Nhận việc, nộp minh chứng, quét bia theo phiên được giao |
| Người phục dựng ảnh | Nhận ảnh gia đình gửi, nộp từng bản để gia đình chọn |
| Quản trị kỹ thuật | Tài khoản, ngày nghỉ, nhật ký truy cập. Không đọc được hồ sơ |

Các phần nối với nhau thành một chuỗi: lời kể → hồ sơ có người phụ trách → ảnh bia đã duyệt → lượt giám định → kiện có hộp đo → quyết định được duyệt chéo → thông báo cho gia đình.

**Vừa bổ sung ngày 02/01/2027**

- Trợ lý tra cứu là AI agent dùng Gemini, dự phòng bằng Claude.
- Hạn theo Thông tư 205 có trừ ngày lễ, kèm nhắc trong Hộp việc.
- Tủ lưu mẫu âm độ, sổ ra vào kho, hạn 72 giờ của mẫu thân nhân.
- Danh sách hồ sơ tìm không dấu và chia trang ở máy chủ.
- Kiểm tra tệp còn nguyên vẹn, người dùng tự đổi mật khẩu, sao lưu và phục hồi.

## 4. IoT có phù hợp đề tài không?

Có, vì mỗi nhánh trả lời một câu hỏi của hồ sơ. IoT không đứng riêng như một bảng nhiệt độ.

| Nhánh | Câu hỏi | Gắn với hồ sơ thế nào |
|---|---|---|
| Camera AIoT kiểm kê nghĩa trang (trọng tâm theo tên đề tài) | Ô mộ nào đã có ảnh rõ, ô nào phải chụp lại? | Ảnh đã duyệt gắn vào hồ sơ làm đầu mối, gỡ được và phải ghi lý do |
| Kho và tủ lưu mẫu | Mẫu và tư liệu có được giữ đúng điều kiện, ai đã vào? | Cảnh báo vào Hộp việc, có sổ ra vào |
| Hộp đo đi cùng kiện | Trên đường có mở nắp, quá nhiệt, quá 72 giờ không? | Kiện sai lệch bị cách ly, lượt giám định chưa ghi được tiếp nhận |

Số đo đi từ thiết bị qua MQTT QoS 1 tới Mosquitto rồi tới API. Thiết bị giữ số đo trên đĩa khi mất mạng, máy chủ nhận bù tối đa 24 giờ và xét cảnh báo theo giờ đo.

**Điểm cần nói thẳng khi bảo vệ**

- Ba trạm đang chạy là **thiết bị ảo**. Chúng dùng đúng giao thức, khóa và hàng đợi, nhưng không chứng minh được độ chính xác của cảm biến.
- Thông tư 205 không quy định việc tìm kiếm, quy tập. Nhánh camera dựa vào nhu cầu số hóa nghĩa trang, không viện dẫn thông tư này.
- Ngưỡng mặc định là số minh họa, trừ khoảng -80 đến -20 °C lấy từ Điều 16.
- Không gắn thẻ hay thiết bị lên mộ thật.

Chi tiết trạm, cảnh báo và thiết bị thật ở [docs/bao-quan.md](docs/bao-quan.md), camera ở [docs/kiem-ke.md](docs/kiem-ke.md).

## 5. AI trong đồ án

| Phần | Chạy ở đâu | Làm gì | Ai quyết định |
|---|---|---|---|
| Phát hiện bia | Trình duyệt (HOG và MLP) | Khoanh vùng bia, chọn khung rõ. Video không rời máy | Người quét chọn ô |
| Đọc chữ, gợi ý lời kể gần nhau | Máy chủ nội bộ (PaddleOCR, multilingual-e5-small) | Tạo bản nháp | Cán bộ đối chiếu |
| **Trợ lý tra cứu (AI agent)** | Gemini hoặc Claude qua API | Tự chọn công cụ để xếp việc, chỉ ra thông tin thiếu, dẫn căn cứ, soạn bản nháp | Cán bộ sửa và gửi |

Trợ lý có bảy công cụ do máy chủ kiểm soát. Không công cụ nào đổi trạng thái, cấp quyền hay ghi kết luận. Cán bộ phải đồng ý trước mỗi câu hỏi, lời kể chỉ được gửi khi tích thêm một ô riêng. Xem [thiết kế, giới hạn và dữ liệu gửi ra ngoài](docs/tro-ly.md).

## 6. Kiến trúc và khả năng mở rộng

```mermaid
flowchart LR
  U["Trình duyệt"] --> W["web: Nginx, React"]
  W --> A["api: Spring Boot"]
  A --> D[("PostgreSQL")]
  A --> F[("Tệp đính kèm")]
  A --> I["ai: PaddleOCR, e5"]
  A -->|"khi có khóa và đồng ý"| G["Gemini hoặc Claude"]
  T["Trạm kho, tủ, hộp đo"] -->|MQTT| M["Mosquitto"] --> A
```

| Đường dẫn | Nội dung |
|---|---|
| `apps/web` | React 19, TypeScript, Vite 8, TanStack Query. Nginx là cổng duy nhất mở ra máy |
| `apps/api` | Java 21, Spring Boot 4.1, Spring Security, Flyway. Mô-đun `cases`, `dna`, `iot`, `agent`, `files`, `admin` |
| `apps/ai` | FastAPI đọc chữ và xếp hạng trích đoạn trên CPU |
| `apps/mqtt`, `apps/device` | Broker và thiết bị ảo có hàng đợi trên đĩa |
| `tests/e2e`, `scripts`, `docs` | Kịch bản Playwright, cài đặt và sao lưu, tài liệu |

Kho mã tham khảo cách tách ứng dụng, tài liệu và kiểm thử từ [DX-Desk](https://github.com/TLU-OpenCoreSQN/dx-desk).

**Đo với 20.000 hồ sơ mô phỏng** trên máy cá nhân, một người gọi lần lượt, 30 lần mỗi loại:

| Yêu cầu | Trung vị | p95 |
|---|---|---|
| Một trang danh sách, kể cả trang 500 | 41 ms | 65 ms |
| Tìm không dấu trên toàn bộ | 162 ms | 204 ms |

Phép đo này chỉ cho danh sách hồ sơ, chưa phải thử tải nhiều người dùng.

| Muốn mở rộng | Hiện nay | Việc cần làm |
|---|---|---|
| Thêm nghĩa trang, khu, ô | Là dữ liệu trong bảng | Thêm dòng, chưa có màn hình quản lý |
| Thêm trạm đo | Ngưỡng và loại là dữ liệu, khóa nằm trong cấu hình | Một migration, một khóa. Nên chuyển khóa vào bảng có băm khi vượt vài trạm |
| Đổi mô hình cho trợ lý | Một giao diện `Chat`, hai bộ nối | Viết thêm bộ nối, ví dụ mô hình chạy trong đơn vị |
| Nhiều đơn vị, nhiều tỉnh | **Chưa hỗ trợ.** Mọi cán bộ cùng một đơn vị | Thêm đơn vị vào tài khoản, hồ sơ, kiện và mọi kiểm tra quyền |
| Chạy nhiều bản API | **Chưa hỗ trợ.** Phiên nằm trong bộ nhớ, tệp trên đĩa, một kết nối MQTT | Lưu phiên vào cơ sở dữ liệu, tệp vào kho đối tượng, dùng shared subscription |
| Kết nối VNeID, cơ sở dữ liệu quốc gia | Ngoài phạm vi | Cần thỏa thuận và thẩm quyền |

Một ứng dụng Java chia mô-đun phù hợp với một người làm và một đơn vị. Hai dòng **chưa hỗ trợ** là điều kiện bắt buộc trước khi nói tới quy mô cả nước.

## 7. Cài đặt trên Windows

Cần Docker Desktop chạy Linux containers. Lần dựng đầu cần Internet. Mở PowerShell tại thư mục có `compose.yaml`.

Tạo cấu hình và mật khẩu riêng cho máy:

```powershell
.\scripts\init-demo.ps1
```

Dựng và chạy:

```powershell
docker compose up --build -d --wait
```

Xem cổng, mặc định 8080 hoặc 18080 nếu 8080 đang bận:

```powershell
Select-String -Path .env -Pattern '^WEB_PORT='
```

| Muốn bật thêm | Lệnh |
|---|---|
| Đọc chữ và gợi ý lời kể | `docker compose --profile ai up --build -d --wait` |
| Ba trạm đo ảo | `docker compose --profile iot up --build -d --wait` |
| Trợ lý tra cứu | Điền `GEMINI_API_KEY` hoặc `ANTHROPIC_API_KEY` vào `.env`, rồi `docker compose up -d api` |
| Dừng, giữ dữ liệu | `docker compose --profile ai --profile iot down` |

**Cập nhật từ bản cũ.** Sao lưu trước, chạy lại `init-demo.ps1` để thêm khóa mới, rồi dựng lại. Flyway tự nâng cơ sở dữ liệu lên V9.

### Sao lưu và phục hồi

```powershell
.\scripts\sao-luu.ps1 -Project ve-nha
```

```powershell
.\scripts\phuc-hoi.ps1 -BanSao .\sao-luu\<thư-mục> -Project ve-nha-thu
```

`-Project` là tên dự án Compose, xem bằng `docker compose ls`. Phục hồi từ chối ghi đè nơi đã có dữ liệu, trừ khi thêm `-GhiDe`. Bản sao chứa toàn bộ hồ sơ và **chưa mã hóa**, không đưa lên Git hay dịch vụ lưu trữ công cộng.

## 8. Tài khoản

Mật khẩu nằm trong `.env`, lấy phần bên phải dấu bằng đầu tiên. Mỗi người tự đổi được ở mục **Đổi mật khẩu**.

| Tên đăng nhập | Biến trong .env | Vai trò |
|---|---|---|
| nguoidan | REPORTER_PASSWORD | Người cung cấp tin |
| canbo | OFFICER_PASSWORD | Cán bộ tiếp nhận |
| nguoiduyet | REVIEWER_PASSWORD | Cán bộ thứ hai, duyệt chéo và nhận kiện |
| thannhan | FAMILY_PASSWORD | Đại diện gia đình |
| giadinh2 | SECOND_FAMILY_PASSWORD | Gia đình khác, để thử sai quyền |
| tinhnguyen | VOLUNTEER_PASSWORD | Tình nguyện viên |
| phucdung | RESTORER_PASSWORD | Người phục dựng ảnh |
| quantri | ADMIN_PASSWORD | Quản trị kỹ thuật |

Các bước trình diễn từng luồng ở [docs/trinh-dien.md](docs/trinh-dien.md).

## 9. Kiểm thử

Kết quả, phép đo và phần chưa kiểm tra ở [docs/kiem-thu.md](docs/kiem-thu.md). Docker build của API đã gồm các bài Java. Kịch bản trình duyệt cần Node.js 24 và bản demo đang mở. Dừng các trạm ảo trước khi chạy:

```powershell
docker compose stop tram-kho hop-van-chuyen tu-luu-mau
```

```powershell
Set-Location tests/e2e; npm.cmd ci; npx.cmd playwright install chromium; npm.cmd test
```

Thêm `$env:TEST_AI='1'` khi đã bật dịch vụ AI. Bài thử tạo hồ sơ giả lập mới và để lại trên bản demo.

## 10. Còn thiếu gì?

| Phần | Vì sao quan trọng | Khi nào cần |
|---|---|---|
| Thử với cảm biến, webcam và bia thật | Chưa có số liệu độ chính xác ngoài thực địa | Trước khi kết luận về phần AIoT |
| Chạy trợ lý bằng khóa thật, đo chất lượng | Mới thử với máy chủ mô hình giả | Trước khi bảo vệ |
| Khảo sát người dùng, thử tải nhiều người | Chưa chứng minh dễ dùng và chịu tải | Trước khi bảo vệ |
| Quyền theo địa bàn, nhiều đơn vị | Mọi cán bộ đang cùng một đơn vị | Trước khi thử với đơn vị thật |
| Xác thực hai lớp, TLS cho broker | Mật khẩu và mạng nội bộ chưa đủ | Trước khi dùng dữ liệu thật |
| Thời hạn lưu, xóa, quyền của chủ thể dữ liệu | Yêu cầu của luật dữ liệu cá nhân | Trước khi dùng dữ liệu thật |
| Ảnh chờ gửi còn khi đóng tab | Mất ảnh nếu rời trang lúc mất mạng | Khi đi thực địa |

Có chủ ý không làm: kết luận danh tính bằng AI, nhập dữ liệu gen, ký số thay cơ quan, định vị kiện, nhận tin thay kênh chính thức.

## Tài liệu

[Kế hoạch](plan.md) · [Trình diễn](docs/trinh-dien.md) · [Trợ lý](docs/tro-ly.md) · [Căn cứ và dữ liệu](docs/chinh-sach.md) · [Kho, vận chuyển, IoT](docs/bao-quan.md) · [Kiểm kê bằng camera](docs/kiem-ke.md) · [API](docs/api.md) · [OpenAPI](docs/openapi.yaml) · [Kiểm thử](docs/kiem-thu.md) · [Ảnh tư liệu](docs/anh-tu-lieu.md)
