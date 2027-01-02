# Kho, vận chuyển và IoT

## Bài toán

Tư liệu giấy và kiện bàn giao cần được giữ trong điều kiện phù hợp, còn nguyên niêm phong và truy được ai giao, ai nhận. Trạm đo cho biết điều kiện tại kho. Hộp đo đi cùng kiện ghi lại điều kiện trên đường. Số đo gắn với mã kiện, không gắn với tên liệt sĩ, thân nhân hay tọa độ.

Căn cứ thiết kế và phần chưa xác minh nằm trong [chính sách](chinh-sach.md).

## Trạm

| Mã | Loại | Nguồn số đo | Khóa trong .env |
|---|---|---|---|
| lab-01 | Kho | Thiết bị ảo hoặc nút trên web | IOT_LAB_KEY |
| box-01 | Hộp vận chuyển | Thiết bị ảo hoặc nút trên web | IOT_BOX_KEY |
| tu-01 | Tủ lưu mẫu, -80 đến -20 °C | Thiết bị ảo hoặc nút trên web | IOT_COLD_KEY |
| archive-01 | Kho | Dành cho thiết bị thật, tắt mặc định | IOT_DEVICE_KEY |

Mỗi khóa ngẫu nhiên từ 32 ký tự và phải khác nhau. Hai trạm trùng khóa thì trạm khai báo sau bị tắt.

## Chạy thiết bị ảo

```powershell
docker compose --profile iot up --build -d --wait
```

Ba container `tram-kho`, `hop-van-chuyen` và `tu-luu-mau` đo mỗi phút, gửi MQTT QoS 1 tới broker nội bộ. Dừng thiết bị ảo:

```powershell
docker compose stop tram-kho hop-van-chuyen tu-luu-mau
```

Đặt `IOT_SCENARIO=HUMID` hoặc `HOT` trong `.env` rồi chạy lại để trạm phát số đo vượt ngưỡng. Khi trình diễn bằng nút trên web, nên dừng thiết bị ảo để hai nguồn không xen nhau.

## Thử trên web

1. Đăng nhập **canbo**, mở **Kho và vận chuyển**, chọn trạm **lab-01**.
2. Bấm **Phát 3 số đo ẩm cao**. Cảnh báo hiện ở trạm và trong **Hộp việc**.
3. Bấm **Ghi nhận cảnh báo**. Ghi nhận nghĩa là đã xem. Cảnh báo chỉ kết thúc khi số đo trở lại bình thường.
4. Mở **Ngưỡng cảnh báo** để đổi ngưỡng của trạm. Lần đổi được ghi vào nhật ký.

## Sổ ra vào kho

Điều 12 và 16 Thông tư 205 yêu cầu kiểm soát người ra vào kho. Cán bộ đăng ký mục đích trước khi mở cửa và bấm kết thúc khi ra. Cảm biến cửa báo mở mà không có ai đăng ký thì thành cảnh báo ngay. Sau khi kết thúc có 2 phút để đóng cửa. Sổ dựa vào người đăng ký tự khai, không thay khóa cửa hay thẻ từ.

## Kiện bàn giao

1. Trong hồ sơ đang rà soát có đại diện gia đình, lập lượt giám định rồi mở lượt đó, chọn **Lập kiện có niêm phong và hộp đo**.
2. Mở kiện, bấm **Cho kiện rời đi**. Máy chủ từ chối nếu hộp không có số đo trong 15 phút hoặc đang có cảnh báo.
3. Đăng nhập **nguoiduyet**, nhập mã niêm phong và số lượng đọc trên kiện. Màn hình không hiện số liệu người gửi đã ghi.
4. Kiện vào **Cách ly** nếu sai niêm phong, sai số lượng, có cảnh báo trên đường hoặc không có số đo. Cán bộ khác người nhận ghi biên bản để kết thúc cách ly.
5. Lượt giám định chỉ xác nhận tiếp nhận được khi kiện đã nhận.

Kiện mẫu thân nhân phải ghi giờ thu mẫu sớm nhất. Điều 15 Thông tư 205 giới hạn 72 giờ từ lúc thu đến khi bảo quản dài hạn. Hệ thống nhắc khi còn dưới 12 giờ, nhắc lại khi quá hạn và đưa kiện vào cách ly nếu nhận trễ.

## Quy tắc cảnh báo

| Cảnh báo | Điều kiện |
|---|---|
| Độ ẩm cao, nhiệt độ ngoài ngưỡng | 3 lần đo liên tiếp, cách nhau tối đa 6 phút |
| Nắp mở (hộp vận chuyển), có nước, pin dưới 20% | Ngay lần đo đầu |
| Cửa kho mở khi chưa đăng ký | Ngay lần đo đầu, tính theo giờ đo |
| Mất tín hiệu | 15 phút không có số đo. Các cảnh báo khác giữ nguyên vì chưa biết tình trạng tại chỗ |

Khoảng -80 đến -20 °C của tủ lưu mẫu lấy từ Điều 16 Thông tư 205. Các ngưỡng mặc định khác là số minh họa. Cần người làm công tác bảo quản xác nhận trước khi dùng thật.

## Đường đi của số đo

- Kênh `venha/tram/{mã}/so-do` chứa `sampleId`, `measuredAt`, `humidity`, `temperature`, `battery`, `lidOpen`, `water`. Ba trường cuối không bắt buộc.
- Kênh `venha/tram/{mã}/trang-thai` chứa `ONLINE` hoặc `OFFLINE`. Broker tự phát `OFFLINE` khi thiết bị rớt mạng.
- Broker chỉ cho trạm ghi vào nhánh mang đúng tên đăng nhập. API chỉ đọc. Broker không mở cổng ra máy.
- Thiết bị giữ số đo trên đĩa tới khi broker xác nhận. Broker giữ bản tin cho API khi API dừng, tối đa 5.000 bản tin.
- Máy chủ nhận số đo cũ tối đa 24 giờ, đúng thứ tự thời gian. Gửi lại đúng mẫu thì bỏ qua. Cùng mã khác nội dung thì từ chối.
- Có thể gửi qua HTTP bằng `node scripts/tram-thu.mjs --once` khi cần kiểm tra không qua broker.

Broker chỉ giữ bản tin cho API sau khi API đã đăng ký kênh ít nhất một lần. Compose vì vậy cho thiết bị ảo chờ API sẵn sàng.

## Khi có thiết bị thật

Cần bo ESP32 có USB, cảm biến SHT31, công tắc từ cho nắp hộp hoặc cửa kho, cảm biến nước. SHT31 không đo được dưới -40 °C, nên tủ âm sâu cần đầu dò PT100 hoặc cặp nhiệt điện. Firmware chưa viết. Trước khi nối cần bật TLS cho broker, mở cổng có kiểm soát trong mạng nội bộ, cấp khóa riêng và hiệu chuẩn với thiết bị đối chứng. Mất đồng hồ trên thiết bị sẽ làm số đo bị từ chối, nên cần đồng bộ giờ qua NTP.

## Giới hạn

- Thiết bị ảo không chứng minh độ chính xác của cảm biến, pin hay vỏ hộp.
- Kết nối tới broker chưa mã hóa, chỉ dùng trong mạng nội bộ Compose.
- Số đo gửi bù được xét theo giờ đo. Nếu lộ ra sự cố trên đường sau khi kiện đã nhận, cán bộ nhận tin trong Hộp việc và thấy cảnh báo trong hành trình. Kiện không tự quay lại cách ly.
- Chưa tự dọn số đo cũ.
- Hệ thống chỉ đề nghị kiểm tra, không điều khiển thiết bị.
