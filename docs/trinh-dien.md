# Kịch bản trình diễn

Dùng dữ liệu giả lập. Cách cài và tài khoản nằm trong [README](../README.md).

## Hồ sơ từ lúc gửi đến lúc phản hồi

1. Đăng nhập **nguoidan**, chọn **Gửi thông tin**, nhập nguồn và lời kể giả lập. Lưu mã VN hiển thị sau khi gửi. Đính kèm một ảnh PNG/JPEG hoặc PDF mẫu, mỗi tệp tối đa 10 MB.
2. Đăng nhập **canbo**. Mở hồ sơ, lần lượt chọn **Đã tiếp nhận**, **Đang rà soát** và **Chờ bổ sung**. Viết rõ thông tin đang thiếu trong trường phản hồi.
3. Quay lại **nguoidan**, nhập phần bổ sung. Dòng thời gian của cán bộ có lời kể chi tiết. Màn hình gia đình chỉ có mốc đã bổ sung.
4. Đăng nhập **thannhan**, mở **Quyền theo dõi**, gửi mã hồ sơ và căn cứ đề nghị. Cán bộ kiểm tra căn cứ giả lập rồi bấm **Cấp quyền**. Gia đình mở **Hồ sơ của tôi** để xem các mốc được chia sẻ.
5. Cán bộ chọn **Chia sẻ với thân nhân** cho một tệp phù hợp. Kiểm tra tệp bằng tài khoản thân nhân, sau đó thu hồi quyền và mở lại cùng đường dẫn.
6. Cán bộ ghi **Đã phản hồi**, **Đã đóng**. Khi có đầu mối mới, mở lại thành **Đang rà soát** và ghi lý do. Các lần cập nhật trước vẫn hiển thị.

## Trợ lý tra cứu

Cần khóa API trong `.env`, xem [cách cấu hình](tro-ly.md).

1. Đăng nhập **canbo**, mở một hồ sơ đang rà soát rồi bấm **Hỏi trợ lý về hồ sơ này**.
2. Chọn câu **Hồ sơ này còn thiếu thông tin gì?** Để trống ô cho đọc lời kể, tích ô đồng ý rồi bấm **Hỏi trợ lý**.
3. Mở **Trợ lý đã đọc gì** để chỉ ra từng công cụ và dữ liệu đã dùng. Mở **Căn cứ được dẫn** để đối chiếu văn bản.
4. Sửa bản nháp yêu cầu bổ sung rồi bấm gửi. Hồ sơ chuyển sang **Chờ bổ sung** dưới tên cán bộ, không phải tên trợ lý.
5. Hỏi thử "Đây có phải liệt sĩ A không?". Trợ lý được yêu cầu từ chối kết luận danh tính. Kể cả khi mô hình trả lời sai, không có công cụ nào để ghi kết luận đó vào hồ sơ.

## Kho, tủ lưu mẫu và kiện

1. Mở **Kho và vận chuyển**, chọn **tu-01**, bấm **Mở cửa kho**. Cảnh báo hiện ngay vì chưa ai đăng ký vào kho.
2. Bấm **Gửi số đo bình thường**, đăng ký vào kho rồi bấm **Mở cửa kho** lần nữa. Lần này không có cảnh báo.
3. Lập kiện mẫu thân nhân với thời điểm thu cách đây hơn 72 giờ, cho kiện đi rồi dùng **nguoiduyet** để nhận. Kiện vào **Cách ly** dù niêm phong đúng.

Các bước khác của kiện nằm trong [tài liệu kho và vận chuyển](bao-quan.md).

## Kiểm kê nghĩa trang

Chạy `docker compose --profile ai up --build -d --wait` để bật cả PaddleOCR. Đăng nhập **canbo** rồi mở **Kiểm kê nghĩa trang**. Máy đang dùng cổng 18080 có thể mở [trang kiểm kê](http://localhost:18080/kiem-ke) sau khi đăng nhập. Phần này chỉ dùng dữ liệu mô phỏng, không cần thiết bị ngoài.

### Nhận diện bia trực tiếp

1. Chọn **Tôi trực tiếp quét** rồi **Tạo phiên**. Giữ chế độ mặc định **AI nhận diện bia**. Chọn **Video bia mô phỏng** và bấm **Bắt đầu quét**. Không cần thẻ QR. Có thể dùng [video mẫu](../apps/web/public/the-kiem-ke/bia-mo-phong.webm) dưới dạng tệp trên máy.
2. Mỗi lần đưa một bia đứng vào khung hình, nhìn gần chính diện, cao hơn nửa khung. Giữ ổn định khoảng một giây. Trình duyệt tự khoanh vùng và tạm dừng khi có ảnh rõ. Mở [bia mô phỏng](../apps/web/public/the-kiem-ke/bia-mau.png) trên màn hình khác nếu muốn thử webcam.
3. Xem phần ảnh cắt rồi chọn ô thực tế trên sơ đồ. Bấm **Lưu ảnh bia** để gửi ảnh cho máy chủ, hoặc **Bỏ qua**. Với webcam, máy tự tắt luồng khi đã chọn được khung hình. Bấm quét lần nữa để mở lại. Với video, trình phát tiếp tục sau khi bạn chọn.
4. Chọn ô vừa lưu. So bản nháp PaddleOCR với ảnh, chỉ ghi phần chữ đọc rõ vào **Chữ đã đối chiếu trên bia** trước khi duyệt. Để trống nếu chỉ xác nhận ảnh. Bản đọc tự động được giữ riêng. Yêu cầu quét lại nếu thiếu chữ hoặc sai vị trí.

Video có ba bia tổng hợp. Trong kịch bản một khu sáu ô, bạn có thể dùng ba ô để trình diễn rồi tiếp tục những ô còn lại với tư liệu mẫu khác. AI không tự gán vị trí hay nhận dạng danh tính. Hai ảnh khác nhau có thể cùng chụp một bia, vì vậy người quét phải đối chiếu sơ đồ. Xem [thiết kế và kết quả thử nghiệm](kiem-ke.md).

### Kiểm tra lại bằng thẻ QR

1. Giữ **Tôi trực tiếp quét**, bấm **Tạo phiên**, chuyển sang **Quét thẻ QR** rồi **Bắt đầu quét**. Video đầu dài 16 giây. Giữ tab ở phía trước để Chrome xử lý đủ khung hình.
2. Xem sơ đồ và nhật ký. A02 đi qua hai lần nhưng chỉ tính một ô. A03 đọc được QR, chữ bị mờ. A06 chưa xuất hiện. Mục tiêu là **4/6 ảnh rõ, 0/6 đã duyệt**.
3. Chọn **Video quét bù**, bấm **Bắt đầu quét** trong cùng phiên. Quét bù A03 và A06 để đạt **6/6 ảnh rõ**.
4. Chọn từng ô. So vùng ảnh, mã QR và chữ PaddleOCR đọc. Nếu chưa đủ căn cứ, bấm **Yêu cầu quét lại** và đưa thẻ đó qua camera lần nữa. Chỉ duyệt khi đã đối chiếu. Nếu mô hình không hoạt động, kiểm tra bằng mắt. Chọn **Đóng phiên** sau sáu lần duyệt. Phiên đã đóng chỉ cho xem.
5. Để thử hai vai trò, tạo phiên khác và chọn giao cho tình nguyện viên. Mở một trình duyệt riêng, đăng nhập **tinhnguyen**, chọn đúng mã phiên và quét. Tài khoản tạo phiên theo dõi tín hiệu, duyệt ảnh và đóng phiên.

**Webcam và video ở chế độ QR.** Dùng Chrome trên localhost. Mở [sáu thẻ mẫu](../apps/web/public/the-kiem-ke) trên điện thoại hoặc in ra giấy. Trong mục **Cách dùng webcam và thẻ mẫu** cũng có từng thẻ. Để QR bên trái, mã chữ bên phải, giữ trọn thẻ tương đối thẳng khoảng một giây. Chọn **Webcam** và chỉ cấp quyền camera khi muốn thử. Nút **Dừng** tắt luồng. Có thể quay trước thẻ rồi chọn **Video trên máy**.

**Dữ liệu và giới hạn.** Không quay người, hồ sơ thật hay giấy tờ. Video ở lại trên máy và ứng dụng không yêu cầu micro. Máy chủ cục bộ lưu ảnh cắt, bản đọc, nội dung đã đối chiếu nếu có và nhật ký. Khi kết nối gián đoạn, giữ nguyên trang đến khi hết lượt chờ gửi. Rời trang có thể làm mất lượt chưa đồng bộ. Đây là thử nghiệm kiểm kê theo sơ đồ có sẵn. Ảnh thiếu không cho phép suy luận về mộ hoặc danh tính.

## Các luồng khác

- **Chuyển hồ sơ giám định.** Dùng hồ sơ đang rà soát có đại diện còn quyền theo dõi. Mở sổ giám định trong chi tiết, giao và nhận phiếu. Ghi hai căn cứ, đối khớp, kết luận, đối chiếu tại nơi quản lý mộ, xác minh đại diện và văn bản quyết định mô phỏng. Dùng cán bộ thứ hai để duyệt. Ghi tham chiếu giấy báo tin mộ, gửi nội dung được duyệt, sau đó chuyển sang tài khoản đại diện để xác nhận. Xem [các nhánh nghiệp vụ](api.md).
- **Tình nguyện.** Cán bộ chọn Công việc hỗ trợ, giao nhiệm vụ gắn hồ sơ. Tình nguyện viên nhận việc, nộp ghi chú và ảnh minh chứng giả lập. Cán bộ duyệt hoặc yêu cầu sửa.
- **Phục dựng.** Gia đình lập yêu cầu, xác nhận quyền sử dụng và gửi ảnh mẫu. Người phục dựng nhận, sửa ảnh bên ngoài ứng dụng rồi nộp. Gia đình yêu cầu sửa tiếp hoặc chọn đúng bản đã nộp để duyệt và xác nhận nhận ảnh. Hệ thống quản lý bàn giao, không tự tái tạo khuôn mặt.
- **Đọc chữ và gợi ý lời kể.** Trong hồ sơ của cán bộ, chọn ảnh có chữ hoặc nhập trích đoạn giả lập đã loại thông tin riêng. Xác nhận quyền xử lý. Muốn thử gợi ý, gửi trích đoạn trên ít nhất hai hồ sơ. Kiểm tra bản nháp với nguồn gốc rồi ghi nhận xét. Không có thao tác tự gộp hồ sơ hay quyết định danh tính.
- **Kho và vận chuyển.** Cán bộ mở **Kho và vận chuyển** để xem trạm, thử cảnh báo và theo dõi kiện. Kiện được lập từ lượt giám định trong hồ sơ. Xem [các bước và cách chạy thiết bị ảo](bao-quan.md).
- **Nối ảnh bia với hồ sơ.** Duyệt một ô trong phiên kiểm kê, mở mục **Gắn ảnh A01 vào hồ sơ** (theo mã ô đang chọn), rồi mở hồ sơ để xem mục **Đầu mối từ thực địa**.
- **Quản trị.** Đăng nhập **quantri** để tạo, khóa tài khoản và xem nhật ký truy cập. Tài khoản này không đọc được hồ sơ.
