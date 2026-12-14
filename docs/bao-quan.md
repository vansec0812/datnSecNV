# Trạm theo dõi nơi lưu giấy tờ và ảnh

## Bài toán

Thư tay, sổ ghi chép và ảnh giấy là nguồn tư liệu phục vụ đối chiếu. Khi phòng lưu trữ ẩm bất thường hoặc cảm biến mất kết nối, người quản lý cần biết đâu là số đo mới và lúc nào cần kiểm tra tại chỗ. Phương án IoT tách hoàn toàn khỏi hồ sơ cá nhân và sổ giám định.

## Có thể thử ngay

Trong tài khoản cán bộ, mở **Bảo quản tư liệu → Thử kịch bản**. Đồ thị là dữ liệu giả lập trong một giờ. Nhiệt độ hiển thị theo từng kịch bản. Độ ẩm có một giá trị mỗi 5 phút. Tại ngưỡng minh họa 65%, giao diện xét ba lần đo gần nhất.

| Thử nghiệm | Điều cần quan sát |
|---|---|
| Ổn định | Hiện 53% và 23,2 °C, chưa cảnh báo. |
| Độ ẩm tăng | Ba giá trị cuối 71%, 74% và 78% đều vượt 65%. Bấm Ghi nhận cảnh báo để xác nhận đã nhìn thấy. |
| Nâng ngưỡng lên 80% | Cảnh báo độ ẩm biến mất. Thay đổi ngưỡng hoặc kịch bản làm mới xác nhận trong phiên. |
| Mất tín hiệu | Thiếu ba lần đo cuối, không nối dài đồ thị, hai giá trị hiện tại chuyển thành dấu gạch. Kiểm tra trạm trước khi kết luận. |

Không lưu trạng thái sau khi rời trang. Ngưỡng được đặt để trình diễn logic, không phải tiêu chuẩn bảo quản. Không thay đổi hồ sơ, chia sẻ ảnh, tự động phân công hay vận hành máy hút ẩm.

## Trạm thử gửi dữ liệu qua API

Mở **Bảo quản tư liệu → Trạm thử** bằng tài khoản cán bộ. Máy tính đóng vai cảm biến. Số đo là giả lập, đi qua cùng quy trình kiểm tra, lưu PostgreSQL và cập nhật cảnh báo với đầu nhận thiết bị.

### Trình diễn ngay trên web

1. Đăng nhập bằng tài khoản **canbo** và mở **Bảo quản tư liệu → Trạm thử**.
2. Bấm **Phát 3 số đo ẩm cao** để gửi nhanh chuỗi 68%, 71%, 75%. Cả ba mẫu dùng thời điểm máy chủ gần nhau để trình diễn, không giả định đã qua 15 phút thực tế.
3. Chọn **Ghi nhận cảnh báo**. Tải lại trang, chọn lại **Trạm thử** và kiểm tra người đã ghi nhận. Bấm **Gửi số đo bình thường** để ghi 52% và kết thúc đợt cảnh báo.
4. Xem **Lịch sử cảnh báo** và **Xem bảng số đo**. Chọn **Thử kịch bản → Mất tín hiệu** nếu muốn minh họa ngay tình huống mất kết nối. Kịch bản đó không sửa lịch sử máy chủ.

### Tùy chọn chạy liên tục bằng máy tính

Chạy từ thư mục chứa compose.yaml, cần Node.js 24. Bản cài mới cần chạy hai lệnh đầu để bổ sung khóa riêng vào .env và cập nhật ứng dụng. Không cần mua phần cứng cho bài trình diễn này.

```powershell
.\scripts\init-demo.ps1
docker compose --profile ai up --build -d --wait
node scripts/tram-thu.mjs --once
```

- Gửi một mẫu ổn định bằng lệnh trên. Chọn **Làm mới** hoặc đợi tối đa 30 giây.
- Chạy `node scripts/tram-thu.mjs --humid` để phát số đo cao mỗi 5 phút. Ở lần thứ ba, cảnh báo xuất hiện. Khi cần trình diễn nhanh có thể chạy `node scripts/tram-thu.mjs --once --humid` ba lần liên tiếp.
- Bấm **Ghi nhận cảnh báo** rồi tải lại trang và chọn lại **Trạm thử**. Tên người xác nhận và thời gian vẫn hiện. Xác nhận có nghĩa đã xem, trạng thái chỉ kết thúc khi điều kiện thay đổi.
- Dừng trình gửi bằng Ctrl+C. Sau 15 phút từ lần đo cuối, máy chủ đánh dấu mất tín hiệu, giao diện bỏ hai số đo hiện tại và giữ lịch sử. Bộ hẹn giờ kiểm tra sau mỗi 30 giây, giao diện cũng làm mới 30 giây một lần.
- Chạy lại lệnh gửi một mẫu ổn định rồi xem thời điểm kết thúc cảnh báo. Kịch bản trình duyệt không cập nhật dữ liệu trạm thử và ngược lại.

## Điều kiện kiểm tra trên máy chủ

- Mỗi trạm có khóa riêng. Mã trạm, mã mẫu UUID, giờ đo, độ ẩm và nhiệt độ không gắn với hồ sơ, vị trí hay danh tính người cung cấp tin.
- Dữ liệu hợp lệ theo giới hạn đầu vào của bản thử gồm nhiệt độ từ −40 đến 125 °C và độ ẩm từ 0 đến 100%. Loại thời điểm quá 15 phút trước giờ máy chủ hoặc vượt hơn 30 giây về phía tương lai. Dữ liệu mới cần có thời gian sau mẫu cuối. Gửi lại đúng mẫu được xác nhận và không tạo hàng thứ hai. Bản tin cùng mã nhưng nội dung thay đổi bị từ chối.
- Ba số đo liên tiếp trên 65% và khoảng cách giữa hai mẫu liền kề tối đa 6 phút tạo cảnh báo. Không nối đường biểu đồ qua các khoảng trống dài hơn. Chưa nhận mẫu đầu tiên thì hiện trạng thái chờ. Các mốc phục vụ thử nghiệm, không phải chuẩn bảo quản hiện vật.
- Máy chủ giữ 24 số đo mới nhất và 12 sự kiện gần nhất **trong phản hồi giao diện**. Cơ sở dữ liệu lưu lịch sử, chưa tự dọn bản ghi. Cần thỏa thuận thời hạn lưu và xử lý hết dung lượng trước khi vận hành dài hạn.

## Phần cứng cần có khi muốn thử số đo thật

| Số lượng | Thiết bị | Mục đích |
|---|---|---|
| 1 | [ESP32-DevKitC V4](https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html) hoặc bo ESP32 có USB tương đương | Đọc cảm biến, gửi bản tin đến máy tính |
| 1 | [SHT31-D dạng bo có cổng I²C](https://learn.adafruit.com/adafruit-sht31-d-temperature-and-humidity-sensor-breakout/pinouts) | Đo nhiệt độ và độ ẩm |
| 1 bộ | Dây nối phù hợp với chân bo, cáp USB truyền dữ liệu đúng cổng, bảng cắm thử nếu cần | Kết nối và thử tại bàn |
| 1 | Máy tính đang chạy Về Nhà | Nhận bản tin và hiển thị trên web |

Chưa đặt mua thiết bị. Trước khi viết firmware và cầu nối USB, cần biết model chính xác của bo, cảm biến và cổng kết nối. Dùng thiết bị đo tham chiếu để hiệu chuẩn trước khi đặt trong phòng có tư liệu thật.

**Đầu nhận thiết bị** dùng mã `archive-01`, đang tắt mặc định. Cấu hình `IOT_DEVICE_KEY` độc lập với `IOT_LAB_KEY`, mỗi khóa ngẫu nhiên ít nhất 32 ký tự. Chỉ khai báo trong môi trường máy chủ và cầu nối cục bộ, không đưa vào React, kho Git hoặc tài liệu. Không sử dụng khóa trạm thử cho đầu nhận thiết bị. Không mở cổng HTTP cho mạng Wi-Fi. Nếu cần kết nối qua mạng, phải có HTTPS và cơ chế xác thực thiết bị phù hợp trước khi thử.

## Khi nào nên thêm AIoT?

Chỉ sau khi có chuỗi số đo thực tế, dữ liệu đối chiếu và ghi chép các lần kiểm tra phòng. So sánh dự báo bất thường với quy tắc hiện tại trên khoảng thời gian tách riêng, dùng số lần báo nhầm, sự cố bị bỏ sót và thời gian cảnh báo sớm. Không sử dụng hồ sơ, ảnh hay dữ liệu ADN để huấn luyện. Bản này dùng quy tắc rõ ràng, chưa huấn luyện mô hình AIoT.
