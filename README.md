# Về Nhà

Ứng dụng web cho đồ án tốt nghiệp của Nguyễn Văn Séc. Một người dân gửi đầu mối về liệt sĩ, cán bộ tiếp nhận và chia sẻ diễn biến với thân nhân đã được cấp quyền. Bản demo chạy trên máy cá nhân với một đơn vị tiếp nhận mô phỏng.

Trang chủ công khai giới thiệu kênh tiếp nhận, hướng dẫn VNeID và văn bản có nguồn. Nội dung được đối chiếu thủ công ngày 14/12/2026. Kế hoạch đầy đủ ở [plan.md](plan.md). Xem [quy trình, căn cứ và giới hạn](docs/chinh-sach.md) trước khi trình diễn. Chỉ dùng dữ liệu giả lập.

## Chạy trên Windows

Cần Docker Desktop đang chạy Linux containers. Lần dựng đầu cần Internet để tải image và thư viện. Tại thư mục chứa `compose.yaml`, mở PowerShell và chạy lần lượt:

```powershell
.\scripts\init-demo.ps1
docker compose up --build -d --wait
docker compose ps
Select-String -Path .env -Pattern '^WEB_PORT='
```

Mở `http://localhost:8080` nếu giá trị là 8080. Nếu cổng đó đang được sử dụng, script gợi ý 18080 cho lần cài đầu. Có thể chỉnh `WEB_PORT` trong `.env` trước khi chạy Compose. Dừng bằng `docker compose down`. Lần sau dùng `docker compose up -d`. Compose lưu hồ sơ và tệp trong hai volume riêng.

Để bật thêm dịch vụ AI, chạy `docker compose --profile ai up --build -d --wait`. Khi đã có đủ image, dùng `docker compose --profile ai up -d --wait`. Dừng cả AI bằng `docker compose --profile ai down`. Lần đầu tải mô hình cần Internet, dung lượng ổ đĩa và thời gian chờ. Chưa bật dịch vụ thì tác vụ AI sẽ thử lại tối đa ba lần và báo lỗi. Các chức năng hồ sơ vẫn dùng được.

**Cập nhật từ bản cũ.** Chạy lại `.\scripts\init-demo.ps1` để bổ sung mật khẩu và khóa mới vào `.env`, sau đó dựng lại. Sao lưu cơ sở dữ liệu trước, vì Flyway sẽ chạy thêm V8.

Để bật hai thiết bị ảo gửi MQTT, thêm `--profile iot` vào lệnh dựng.

## Đăng nhập và trình diễn

Mật khẩu được sinh riêng trên máy trong lần đầu chạy script. Mở tệp `.env` cục bộ, lấy giá trị bên phải dấu bằng đầu tiên của biến tương ứng. Giữ tệp này riêng. Các tài khoản được tạo nếu còn thiếu khi API khởi động. Script giữ nguyên các biến đã có, không đặt lại mật khẩu của tài khoản cũ.

| Tên đăng nhập | Biến mật khẩu trong .env | Công việc |
|---|---|---|
| nguoidan | REPORTER_PASSWORD | Gửi đầu mối, bổ sung lời kể và tư liệu |
| canbo | OFFICER_PASSWORD | Tiếp nhận, yêu cầu bổ sung, duyệt quyền, chia sẻ tệp và phản hồi |
| thannhan | FAMILY_PASSWORD | Đề nghị theo dõi và xem hồ sơ được cấp quyền |
| giadinh2 | SECOND_FAMILY_PASSWORD | Thử tình huống một gia đình khác mở cùng đường dẫn |
| nguoiduyet | REVIEWER_PASSWORD | Cán bộ thứ hai để duyệt hoặc trả lại văn bản |
| tinhnguyen | VOLUNTEER_PASSWORD | Nhận nhiệm vụ và nộp minh chứng |
| quantri | ADMIN_PASSWORD | Quản lý tài khoản, xem nhật ký truy cập |
| phucdung | RESTORER_PASSWORD | Nhận việc phục dựng và nộp các phiên bản ảnh |

1. Đăng nhập **nguoidan**, chọn **Gửi thông tin**, nhập nguồn và lời kể giả lập. Lưu mã VN hiển thị sau khi gửi. Đính kèm một ảnh PNG/JPEG hoặc PDF mẫu, mỗi tệp tối đa 10 MB.
2. Đăng nhập **canbo**. Mở hồ sơ, lần lượt chọn **Đã tiếp nhận**, **Đang rà soát** và **Chờ bổ sung**. Viết rõ thông tin đang thiếu trong trường phản hồi.
3. Quay lại **nguoidan**, nhập phần bổ sung. Dòng thời gian của cán bộ có lời kể chi tiết. Màn hình gia đình chỉ có mốc đã bổ sung.
4. Đăng nhập **thannhan**, mở **Quyền theo dõi**, gửi mã hồ sơ và căn cứ đề nghị. Cán bộ kiểm tra căn cứ giả lập rồi bấm **Cấp quyền**. Gia đình mở **Hồ sơ của tôi** để xem các mốc được chia sẻ.
5. Cán bộ chọn **Chia sẻ với thân nhân** cho một tệp phù hợp. Kiểm tra tệp bằng tài khoản thân nhân, sau đó thu hồi quyền và mở lại cùng đường dẫn.
6. Cán bộ ghi **Đã phản hồi**, **Đã đóng**. Khi có đầu mối mới, mở lại thành **Đang rà soát** và ghi lý do. Các lần cập nhật trước vẫn hiển thị.

## Trình diễn camera AIoT kiểm kê nghĩa trang

Chạy `docker compose --profile ai up --build -d --wait` để bật cả PaddleOCR. Đăng nhập **canbo** rồi mở **Kiểm kê nghĩa trang**. Máy đang dùng cổng 18080 có thể mở [trang kiểm kê](http://localhost:18080/kiem-ke) sau khi đăng nhập. Phần này chỉ dùng dữ liệu mô phỏng, không cần thiết bị ngoài.

### Nhận diện bia trực tiếp

1. Chọn **Tôi trực tiếp quét** rồi **Tạo phiên**. Giữ chế độ mặc định **AI nhận diện bia**. Chọn **Video bia mô phỏng** và bấm **Bắt đầu quét**. Không cần thẻ QR. Có thể dùng [video mẫu](apps/web/public/the-kiem-ke/bia-mo-phong.webm) dưới dạng tệp trên máy.
2. Mỗi lần đưa một bia đứng vào khung hình, nhìn gần chính diện, cao hơn nửa khung. Giữ ổn định khoảng một giây. Trình duyệt tự khoanh vùng và tạm dừng khi có ảnh rõ. Mở [bia mô phỏng](apps/web/public/the-kiem-ke/bia-mau.png) trên màn hình khác nếu muốn thử webcam.
3. Xem phần ảnh cắt rồi chọn ô thực tế trên sơ đồ. Bấm **Lưu ảnh bia** để gửi ảnh cho máy chủ, hoặc **Bỏ qua**. Với webcam, máy tự tắt luồng khi đã chọn được khung hình. Bấm quét lần nữa để mở lại. Với video, trình phát tiếp tục sau khi bạn chọn.
4. Chọn ô vừa lưu. So bản nháp PaddleOCR với ảnh, chỉ ghi phần chữ đọc rõ vào **Chữ đã đối chiếu trên bia** trước khi duyệt. Để trống nếu chỉ xác nhận ảnh. Bản đọc tự động được giữ riêng. Yêu cầu quét lại nếu thiếu chữ hoặc sai vị trí.

Video có ba bia tổng hợp. Trong kịch bản một khu sáu ô, bạn có thể dùng ba ô để trình diễn rồi tiếp tục những ô còn lại với tư liệu mẫu khác. AI không tự gán vị trí hay nhận dạng danh tính. Hai ảnh khác nhau có thể cùng chụp một bia, vì vậy người quét phải đối chiếu sơ đồ. Xem [thiết kế và kết quả thử nghiệm](docs/kiem-ke.md).

### Kiểm tra lại bằng thẻ QR

1. Giữ **Tôi trực tiếp quét**, bấm **Tạo phiên**, chuyển sang **Quét thẻ QR** rồi **Bắt đầu quét**. Video đầu dài 16 giây. Giữ tab ở phía trước để Chrome xử lý đủ khung hình.
2. Xem sơ đồ và nhật ký. A02 đi qua hai lần nhưng chỉ tính một ô. A03 đọc được QR, chữ bị mờ. A06 chưa xuất hiện. Mục tiêu là **4/6 ảnh rõ, 0/6 đã duyệt**.
3. Chọn **Video quét bù**, bấm **Bắt đầu quét** trong cùng phiên. Quét bù A03 và A06 để đạt **6/6 ảnh rõ**.
4. Chọn từng ô. So vùng ảnh, mã QR và chữ PaddleOCR đọc. Nếu chưa đủ căn cứ, bấm **Yêu cầu quét lại** và đưa thẻ đó qua camera lần nữa. Chỉ duyệt khi đã đối chiếu. Nếu mô hình không hoạt động, kiểm tra bằng mắt. Chọn **Đóng phiên** sau sáu lần duyệt. Phiên đã đóng chỉ cho xem.
5. Để thử hai vai trò, tạo phiên khác và chọn giao cho tình nguyện viên. Mở một trình duyệt riêng, đăng nhập **tinhnguyen**, chọn đúng mã phiên và quét. Tài khoản tạo phiên theo dõi tín hiệu, duyệt ảnh và đóng phiên.

**Webcam và video ở chế độ QR.** Dùng Chrome trên localhost. Mở [sáu thẻ mẫu](apps/web/public/the-kiem-ke) trên điện thoại hoặc in ra giấy. Trong mục **Cách dùng webcam và thẻ mẫu** cũng có từng thẻ. Để QR bên trái, mã chữ bên phải, giữ trọn thẻ tương đối thẳng khoảng một giây. Chọn **Webcam** và chỉ cấp quyền camera khi muốn thử. Nút **Dừng** tắt luồng. Có thể quay trước thẻ rồi chọn **Video trên máy**.

**Dữ liệu và giới hạn.** Không quay người, hồ sơ thật hay giấy tờ. Video ở lại trên máy và ứng dụng không yêu cầu micro. Máy chủ cục bộ lưu ảnh cắt, bản đọc, nội dung đã đối chiếu nếu có và nhật ký. Khi kết nối gián đoạn, giữ nguyên trang đến khi hết lượt chờ gửi. Rời trang có thể làm mất lượt chưa đồng bộ. Đây là thử nghiệm kiểm kê theo sơ đồ có sẵn. Ảnh thiếu không cho phép suy luận về mộ hoặc danh tính.

## Kịch bản mở rộng

- **Chuyển hồ sơ giám định.** Dùng hồ sơ đang rà soát có đại diện còn quyền theo dõi. Mở sổ giám định trong chi tiết, giao và nhận phiếu. Ghi hai căn cứ, đối khớp, kết luận, đối chiếu tại nơi quản lý mộ, xác minh đại diện và văn bản quyết định mô phỏng. Dùng cán bộ thứ hai để duyệt. Ghi tham chiếu giấy báo tin mộ, gửi nội dung được duyệt, sau đó chuyển sang tài khoản đại diện để xác nhận. Xem [các nhánh nghiệp vụ](docs/api.md).
- **Tình nguyện.** Cán bộ chọn Công việc hỗ trợ, giao nhiệm vụ gắn hồ sơ. Tình nguyện viên nhận việc, nộp ghi chú và ảnh minh chứng giả lập. Cán bộ duyệt hoặc yêu cầu sửa.
- **Phục dựng.** Gia đình lập yêu cầu, xác nhận quyền sử dụng và gửi ảnh mẫu. Người phục dựng nhận, sửa ảnh bên ngoài ứng dụng rồi nộp. Gia đình yêu cầu sửa tiếp hoặc chọn đúng bản đã nộp để duyệt và xác nhận nhận ảnh. Hệ thống quản lý bàn giao, không tự tái tạo khuôn mặt.
- **Trợ lý AI.** Trong hồ sơ của cán bộ, chọn ảnh có chữ hoặc nhập trích đoạn giả lập đã loại thông tin riêng. Xác nhận quyền xử lý. Muốn thử gợi ý, gửi trích đoạn trên ít nhất hai hồ sơ. Kiểm tra bản nháp với nguồn gốc rồi ghi nhận xét. Không có thao tác tự gộp hồ sơ hay quyết định danh tính.
- **Kho và vận chuyển.** Cán bộ mở **Kho và vận chuyển** để xem trạm, thử cảnh báo và theo dõi kiện. Kiện được lập từ lượt giám định trong hồ sơ. Xem [các bước và cách chạy thiết bị ảo](docs/bao-quan.md).
- **Nối ảnh bia với hồ sơ.** Duyệt một ô trong phiên kiểm kê, mở mục **Gắn ảnh A01 vào hồ sơ** (theo mã ô đang chọn), rồi mở hồ sơ để xem mục **Đầu mối từ thực địa**.
- **Quản trị.** Đăng nhập **quantri** để tạo, khóa tài khoản và xem nhật ký truy cập. Tài khoản này không đọc được hồ sơ.

## Cấu trúc và công nghệ

| Đường dẫn | Nội dung |
|---|---|
| `apps/web` | React 19, TypeScript, Vite 8, React Router, TanStack Query, React Hook Form và Zod. Nginx phục vụ giao diện và chuyển tiếp API cùng nguồn. |
| `apps/ai` | FastAPI chạy trên CPU. PaddleOCR đọc chữ và multilingual-e5-small xếp hạng trích đoạn. Chỉ dịch vụ Java gọi qua mạng nội bộ Compose với mã xác thực. |
| `apps/api` | Java 21, Spring Boot 4.1.3, Spring Security, Spring Data JPA và JDBC. Mật khẩu băm BCrypt, đăng nhập theo phiên và bảo vệ CSRF. Maven Wrapper 3.9.11. |
| `apps/api/src/main/resources/db/migration` | Flyway tạo bảng trên PostgreSQL 17.11. Mã hồ sơ, khóa chống gửi lặp và lịch sử cập nhật nằm trong cơ sở dữ liệu. |
| `apps/mqtt` | Broker Mosquitto nội bộ, mỗi trạm một khóa và một nhánh kênh. |
| `apps/device` | Thiết bị ảo có hàng đợi trên đĩa. |
| `docs` | [Hợp đồng OpenAPI](docs/openapi.yaml), [quy tắc chuyển trạng thái và phạm vi truy cập](docs/api.md). |
| `tests/e2e` | Playwright chạy kịch bản API liên vai trò và kịch bản người dân gửi hồ sơ bằng trình duyệt điện thoại mô phỏng. |
| `scripts` | Tạo cấu hình và mật khẩu riêng cho máy demo. |

Kho mã dùng cách tách ứng dụng, tài liệu và kiểm thử tham khảo từ [DX-Desk](https://github.com/TLU-OpenCoreSQN/dx-desk). Chỉ Nginx mở cổng trên địa chỉ loopback của máy. Mọi yêu cầu tải tệp kiểm tra lại quyền tại Java. Mỗi tệp mới có phạm vi nội bộ cho đến khi cán bộ chia sẻ.

## Chạy kiểm tra

Xem [báo cáo kiểm thử bản mở rộng](docs/kiem-thu.md) để biết phạm vi đã chạy và các tình huống còn cần kiểm chứng.

Docker build API chạy Maven verify, bao gồm bài kiểm thử luật chuyển trạng thái. Để chạy Java ngoài Docker, dùng JDK 21 rồi chạy `.\mvnw.cmd spotless:check verify` trong `apps/api`. Để kiểm tra giao diện trên máy có Node.js 24:

```powershell
Set-Location apps/web
npm.cmd ci
npm.cmd run format:check
npm.cmd run lint
npm.cmd run build
```

Với bản demo đang mở, chạy trong **tests/e2e** bằng Node.js 24:

```powershell
npm.cmd ci
npx.cmd playwright install chromium
npm.cmd test
```

Nếu máy có Google Chrome, có thể dùng `$env:PW_CHANNEL='chrome'` trước `npm.cmd test`. Dừng hai thiết bị ảo trước khi thử để số đo không xen vào bài kiểm tra. Các bài thử dùng tài khoản trong `.env`, tạo hồ sơ mô phỏng mới trên bản demo và giữ lại để xem. Khi gặp lỗi, kiểm tra dịch vụ bằng `docker compose logs --tail 80 api`. Dữ liệu nguồn và tệp đính kèm cần được sao lưu cùng một mốc.

Để chạy cả thử nghiệm AI, bật dịch vụ AI trước, đặt `$env:TEST_AI='1'` rồi chạy `npm.cmd test`. Bài thử này tạo hai hồ sơ giả lập và một ảnh chữ, đợi bản nháp và rà soát kết quả. Khi đăng nhập liên tiếp, cơ chế giới hạn của Nginx có thể trả 429. Thử lại sau khi hết giới hạn.

## Phạm vi phiên bản

Bản cục bộ dùng HTTP trên loopback và tài khoản mô phỏng. Các mốc ADN phản ánh văn bản, không có chức năng xử lý dữ liệu di truyền. Hai trạm IoT gửi dữ liệu mô phỏng, đầu nhận thiết bị thật tắt mặc định. Trang chủ dùng [ảnh chụp có nguồn và giấy phép](docs/anh-tu-lieu.md). Chưa triển khai công khai, chưa đánh giá độ chính xác mô hình trên bộ dữ liệu thực tế, chưa nghiệm thu với cơ quan có thẩm quyền. Cần xác minh quy trình địa phương và rà soát pháp lý, bảo mật, sao lưu và phục hồi trước khi mở rộng phạm vi.
