# Trợ lý tra cứu

Trợ lý là một AI agent cho cán bộ. Mô hình ngôn ngữ tự chọn công cụ để đọc dữ liệu, máy chủ quyết định mỗi công cụ được trả về những gì. Trợ lý trả lời ba loại câu hỏi: việc nào cần làm trước, hồ sơ còn thiếu gì, quy định nào áp dụng.

## Bật trợ lý

Cần ít nhất một khóa. Mở `.env`, điền rồi khởi động lại API:

| Biến | Ý nghĩa |
|---|---|
| GEMINI_API_KEY | Khóa tạo tại [Google AI Studio](https://aistudio.google.com/apikey) |
| ANTHROPIC_API_KEY | Khóa tạo tại [Claude Console](https://platform.claude.com). Gói Claude Code hoặc claude.ai không thay cho khóa này, vì API chạy trong container cần khóa riêng và tính tiền riêng |
| AGENT_PROVIDER | `auto` dùng Gemini trước, khi lỗi thì chuyển sang Claude. `gemini` hoặc `claude` để chỉ dùng một bên |
| GEMINI_MODEL, CLAUDE_MODEL | Bỏ trống thì dùng `gemini-3.8-flash` và `claude-opus-5-6` |
| AGENT_DAILY_LIMIT | Số câu hỏi mỗi cán bộ trong 24 giờ, mặc định 30 |

```powershell
docker compose up -d api
```

Không có khóa thì trang **Trợ lý tra cứu** báo chưa cấu hình. Các chức năng khác không phụ thuộc trợ lý. Không đưa `.env` lên Git, không dán khóa vào mã nguồn hay ảnh chụp màn hình.

## Cách hoạt động

```mermaid
sequenceDiagram
    actor CB as Cán bộ
    participant API as API Spring Boot
    participant LLM as Gemini hoặc Claude
    participant DB as PostgreSQL
    CB->>API: Câu hỏi, hồ sơ, đồng ý gửi ra ngoài
    API->>DB: Xếp hàng
    loop Tối đa 8 lượt gọi mô hình
        API->>LLM: Câu hỏi và danh sách công cụ
        LLM-->>API: Muốn gọi công cụ nào
        API->>DB: Đọc theo phạm vi cho phép, ghi lại từng bước
    end
    LLM-->>API: Câu trả lời kèm mã căn cứ
    CB->>API: Sửa bản nháp và quyết định
    API->>DB: Ghi vào hồ sơ dưới tên cán bộ
```

| Công cụ | Trả về |
|---|---|
| hang_doi | Số hồ sơ theo trạng thái, việc của tôi, hạn giám định, đề nghị chưa trả lời |
| xem_ho_so | Trạng thái, mốc thời gian, số tư liệu. Lời kể chỉ có khi cán bộ tích ô cho đúng hồ sơ đang chọn |
| kiem_tra_thieu | Mục còn thiếu theo Điều 5 Thông tư 205, do máy chủ tìm từ khóa |
| tra_can_cu | Tóm tắt văn bản trong [can-cu.json](../apps/api/src/main/resources/can-cu.json) |
| kho_va_kien, kiem_ke | Trạm đo, cảnh báo, kiện đang đi, phiên kiểm kê |
| soan_de_xuat | Lưu bản nháp ghi chú hoặc yêu cầu bổ sung. Chưa có hiệu lực |

## Giới hạn được đặt ở máy chủ

- **Không có công cụ** đổi trạng thái, cấp quyền, đóng hồ sơ, ghi kết quả giám định hay kết luận danh tính. Lời kể chứa câu lệnh lạ cũng không mở thêm quyền cho mô hình.
- Bản nháp chỉ vào hồ sơ khi cán bộ bấm dùng, và đi qua đúng thao tác thông thường với quyền của cán bộ đó.
- Mỗi người chỉ xem được câu hỏi của mình. Mỗi lần trợ lý đọc hồ sơ được ghi vào nhật ký truy cập.
- Căn cứ hiển thị chỉ gồm các mã có trong kho. Mã do mô hình tự nghĩ ra không được hiện thành liên kết.

## Dữ liệu rời khỏi máy

Khi đặt câu hỏi, nội dung câu hỏi và kết quả công cụ được gửi tới Google hoặc Anthropic. Email, số điện thoại Việt Nam và số giấy tờ 9 hoặc 12 chữ số được che trước. **Tên người và địa danh không che được tự động.** Với khóa Gemini miễn phí, Google có thể dùng nội dung để cải thiện sản phẩm và yêu cầu không gửi dữ liệu cá nhân. Vì vậy chức năng này chỉ dùng với dữ liệu mô phỏng. Dùng dữ liệu thật cần căn cứ pháp lý, đánh giá tác động và hợp đồng xử lý dữ liệu, hoặc thay bằng mô hình chạy trong hạ tầng của đơn vị.

## Đã kiểm tra và chưa kiểm tra

Bài `agent.spec.ts` dùng máy chủ mô hình giả nói đúng định dạng của hai nhà cung cấp. Bài này kiểm tra vòng gọi công cụ, chuyển dự phòng, quyền, che dữ liệu và bản nháp. **Chưa chạy với khóa thật**, nên chưa có số liệu về chất lượng câu trả lời, thời gian chờ hay chi phí. Nên đo trên khoảng 20 câu hỏi có đáp án trước khi đưa số vào báo cáo.

Chạy bài thử này khi API đang trỏ vào máy chủ giả:

```powershell
$env:GEMINI_API_KEY='khoa-gia'; $env:ANTHROPIC_API_KEY='khoa-gia'; $env:GEMINI_BASE_URL='http://host.docker.internal:18099'; $env:ANTHROPIC_BASE_URL='http://host.docker.internal:18099'; docker compose up -d api
```

Sau đó chạy `npx.cmd playwright test agent` với `$env:TEST_AGENT='1'` trong `tests/e2e`. Chạy xong, mở cửa sổ PowerShell mới và `docker compose up -d api` để trở về cấu hình trong `.env`.
