# Trạm theo dõi nơi lưu giấy tờ và ảnh

## Bài toán

Thư tay, sổ ghi chép và ảnh giấy là nguồn tư liệu phục vụ đối chiếu. Khi phòng lưu trữ ẩm bất thường hoặc cảm biến mất kết nối, người quản lý cần biết đâu là số đo mới và lúc nào cần kiểm tra tại chỗ. Phương án IoT tách hoàn toàn khỏi hồ sơ cá nhân và sổ giám định.

## Có thể thử ngay

Trong tài khoản cán bộ, mở **Bảo quản tư liệu**. Đồ thị là dữ liệu giả lập trong một giờ. Nhiệt độ hiển thị theo từng kịch bản. Độ ẩm có một giá trị mỗi 5 phút. Tại ngưỡng minh họa 65%, giao diện xét ba lần đo gần nhất.

| Thử nghiệm | Điều cần quan sát |
|---|---|
| Ổn định | Hiện 53% và 23,2 °C, chưa cảnh báo. |
| Độ ẩm tăng | Ba giá trị cuối 71%, 74% và 78% đều vượt 65%. Bấm Ghi nhận cảnh báo để xác nhận đã nhìn thấy. |
| Nâng ngưỡng lên 80% | Cảnh báo độ ẩm biến mất. Thay đổi ngưỡng hoặc kịch bản làm mới xác nhận trong phiên. |
| Mất tín hiệu | Thiếu ba lần đo cuối, không nối dài đồ thị, hai giá trị hiện tại chuyển thành dấu gạch. Kiểm tra trạm trước khi kết luận. |

Không lưu trạng thái sau khi rời trang. Ngưỡng được đặt để trình diễn logic, không phải tiêu chuẩn bảo quản. Không thay đổi hồ sơ, chia sẻ ảnh, tự động phân công hay vận hành máy hút ẩm.

## Đề xuất cho thử nghiệm phần cứng sau khi được phép

1. Dùng một bo ESP32 và cảm biến nhiệt độ, độ ẩm SHT31 trong phòng thử nghiệm, hiệu chuẩn đối chiếu với dụng cụ độc lập. Xác định vị trí lắp và ngưỡng cùng cán bộ lưu trữ. Chưa mua thiết bị.
2. Gửi qua HTTPS đến một điểm nhận nội bộ của Spring Boot. Mỗi thiết bị có danh tính riêng, khóa có thể thu hồi. Bản tin chỉ chứa mã trạm ngẫu nhiên, số thứ tự, thời gian đo, nhiệt độ, độ ẩm và trạng thái. Không thu âm thanh, vị trí cá nhân, hình ảnh hay mã hồ sơ.
3. Máy chủ loại bản tin trùng, kiểm tra sai lệch thời gian và đánh dấu thiếu dữ liệu. Ghi nhận cảnh báo, người tiếp nhận và kết quả xử lý độc lập. Dùng dữ liệu tổng hợp theo thời hạn lưu đã phê duyệt. Tách mạng thiết bị khỏi mạng hồ sơ.
4. So sánh số cảnh báo nhầm, độ trễ phát hiện, khả năng gửi bù và phục hồi sau mất mạng. Nhân viên kiểm tra thực tế rồi quyết định có cần điều chỉnh phòng hoặc ưu tiên số hóa tư liệu.
5. Chỉ cân nhắc AIoT sau khi có đủ chuỗi số đo đã kiểm chứng. So sánh dự báo bất thường với quy tắc ba lần vượt ngưỡng trên cùng khoảng thời gian kiểm tra. Cần chứng minh giảm cảnh báo nhầm mà vẫn phát hiện kịp sự cố. Phần này chưa lập trình.
