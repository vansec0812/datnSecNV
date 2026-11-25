# Về Nhà

Bản web cơ bản cho đồ án tốt nghiệp của Nguyễn Văn Séc. Một người dân gửi đầu mối về liệt sĩ, cán bộ tiếp nhận và chia sẻ diễn biến với thân nhân đã được cấp quyền. Bản demo chạy trên máy cá nhân với một đơn vị tiếp nhận mô phỏng.

## Chạy trên Windows

Cần Docker Desktop đang chạy Linux containers. Lần dựng đầu cần Internet để tải image và thư viện. Tại thư mục chứa `compose.yaml`, mở PowerShell và chạy lần lượt:

```powershell
.\scripts\init-demo.ps1
docker compose up --build -d --wait
docker compose ps
Select-String -Path .env -Pattern '^WEB_PORT='
```

Mở `http://localhost:8080` nếu giá trị là 8080. Nếu cổng đó đang được sử dụng, script gợi ý 18080 cho lần cài đầu. Có thể chỉnh `WEB_PORT` trong `.env` trước khi chạy Compose. Dừng bằng `docker compose down`. Lần sau dùng `docker compose up -d`. Compose lưu hồ sơ và tệp trong hai volume riêng.

## Đăng nhập và trình diễn

Mật khẩu được sinh riêng trên máy trong lần đầu chạy script. Mở tệp `.env` cục bộ, lấy giá trị bên phải dấu bằng đầu tiên của biến tương ứng. Giữ tệp này riêng. Các tài khoản được tạo khi khởi động lần đầu trên cơ sở dữ liệu mới.

| Tên đăng nhập | Biến mật khẩu trong .env | Công việc |
|---|---|---|
| nguoidan | REPORTER_PASSWORD | Gửi đầu mối, bổ sung lời kể và tư liệu |
| canbo | OFFICER_PASSWORD | Tiếp nhận, yêu cầu bổ sung, duyệt quyền, chia sẻ tệp và phản hồi |
| thannhan | FAMILY_PASSWORD | Đề nghị theo dõi và xem hồ sơ được cấp quyền |
| giadinh2 | SECOND_FAMILY_PASSWORD | Thử tình huống một gia đình khác mở cùng đường dẫn |

1. Đăng nhập **nguoidan**, chọn **Gửi thông tin**, nhập nguồn và lời kể giả lập. Lưu mã VN hiển thị sau khi gửi. Đính kèm một ảnh PNG/JPEG hoặc PDF mẫu, mỗi tệp tối đa 10 MB.
2. Đăng nhập **canbo**. Mở hồ sơ, lần lượt chọn **Đã tiếp nhận**, **Đang rà soát** và **Chờ bổ sung**. Viết rõ thông tin đang thiếu trong trường phản hồi.
3. Quay lại **nguoidan**, nhập phần bổ sung. Dòng thời gian của cán bộ có lời kể chi tiết. Màn hình gia đình chỉ có mốc đã bổ sung.
4. Đăng nhập **thannhan**, mở **Quyền theo dõi**, gửi mã hồ sơ và căn cứ đề nghị. Cán bộ kiểm tra căn cứ giả lập rồi bấm **Cấp quyền**. Gia đình mở **Hồ sơ của tôi** để xem các mốc được chia sẻ.
5. Cán bộ chọn **Chia sẻ với thân nhân** cho một tệp phù hợp. Kiểm tra tệp bằng tài khoản thân nhân, sau đó thu hồi quyền và mở lại cùng đường dẫn.
6. Cán bộ ghi **Đã phản hồi**, **Đã đóng**. Khi có đầu mối mới, mở lại thành **Đang rà soát** và ghi lý do. Các lần cập nhật trước vẫn hiển thị.

## Cấu trúc và công nghệ

| Đường dẫn | Nội dung |
|---|---|
| `apps/web` | React 19, TypeScript, Vite 8, React Router, TanStack Query, React Hook Form và Zod. Nginx phục vụ giao diện và chuyển tiếp API cùng nguồn. |
| `apps/api` | Java 21, Spring Boot 4.1.3, Spring Security, Spring Data JPA và JDBC. Mật khẩu băm BCrypt, đăng nhập theo phiên và bảo vệ CSRF. Maven Wrapper 3.9.11. |
| `apps/api/src/main/resources/db/migration` | Flyway tạo bảng trên PostgreSQL 17.11. Mã hồ sơ, khóa chống gửi lặp và lịch sử cập nhật nằm trong cơ sở dữ liệu. |
| `docs` | [Hợp đồng OpenAPI](docs/openapi.yaml), [quy tắc chuyển trạng thái và phạm vi truy cập](docs/api.md). |
| `tests/e2e` | Playwright chạy kịch bản API liên vai trò và kịch bản người dân gửi hồ sơ bằng trình duyệt điện thoại mô phỏng. |
| `scripts` | Tạo cấu hình và mật khẩu riêng cho máy demo. |

Kho mã dùng cách tách ứng dụng, tài liệu và kiểm thử tham khảo từ [DX-Desk](https://github.com/TLU-OpenCoreSQN/dx-desk). Chỉ Nginx mở cổng trên địa chỉ loopback của máy. Mọi yêu cầu tải tệp kiểm tra lại quyền tại Java. Mỗi tệp mới có phạm vi nội bộ cho đến khi cán bộ chia sẻ.

## Chạy kiểm tra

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

Nếu máy có Google Chrome, có thể dùng `$env:PW_CHANNEL='chrome'` trước `npm.cmd test`. Các bài thử dùng tài khoản trong `.env`, tạo hồ sơ mô phỏng mới trên bản demo và giữ lại để xem. Khi gặp lỗi, kiểm tra dịch vụ bằng `docker compose logs --tail 80 api`. Dữ liệu nguồn và tệp đính kèm cần được sao lưu cùng một mốc.

## Phạm vi phiên bản

Bản này bàn giao luồng cốt lõi của mốc tuần 6 trong kế hoạch. Các mốc tuần 7–12 bao gồm sổ chuyển giám định ADN, nhiệm vụ tình nguyện viên, quy trình phục dựng ảnh, OCR và gợi ý tin liên quan. Các chức năng đó còn ở giai đoạn kế hoạch. Bản cục bộ dùng HTTP trên loopback và tài khoản mô phỏng. Vận hành thật cần hạ tầng HTTPS, chính sách dữ liệu, cơ chế xác minh đại diện và đơn vị tiếp nhận được phê duyệt.
