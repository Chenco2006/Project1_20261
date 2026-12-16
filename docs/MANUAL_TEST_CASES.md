# Kịch bản Kiểm thử Thủ công (Manual Test Cases) — ChiaBill SV (V2)

- **Môi trường kiểm thử:** Frontend `http://localhost:5173` · Backend `http://localhost:4001`
- **Dữ liệu mẫu (Mật khẩu chung `123456`):**
  - `minhanh@sv.edu.vn` / `0901234561` (Nguyễn Minh Anh — Trưởng nhóm Phòng 302)
  - `quocbao@sv.edu.vn` / `0901234562` (Trần Quốc Bảo — Trưởng nhóm Lớp CNTT K21)
  - `thaochi@sv.edu.vn` / `0901234563` (Lê Thảo Chi — Trưởng nhóm Trip Đà Lạt)
  - `ducdung@sv.edu.vn` / `0901234564` (Phạm Đức Dũng)
  - `giahan@sv.edu.vn` / `0901234565` (Hoàng Gia Hân)

---

## 1. Quản lý tài khoản & Hồ sơ cá nhân

| Mã TC | Tên kịch bản | Các bước thực hiện | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| **TC-01** | Đăng ký tài khoản mới hợp lệ | 1. Mở `/auth`, chọn tab **Đăng ký**.<br>2. Nhập họ tên, email mới (`test1@sv.edu.vn`), SĐT mới, mật khẩu `123456`, thông tin ngân hàng.<br>3. Bấm **Tạo tài khoản**. | Tạo tài khoản thành công, tự động đăng nhập và chuyển vào Trang chủ (`/`). | [ ] |
| **TC-02** | Đăng ký trùng email hoặc mật khẩu ngắn | 1. Chọn tab **Đăng ký**, nhập email `minhanh@sv.edu.vn` → bấm tạo.<br>2. Thử nhập mật khẩu 3 ký tự (`123`). | Hiển thị thông báo lỗi rõ ràng bằng tiếng Việt; không tạo tài khoản trùng hoặc mật khẩu < 6 ký tự. | [ ] |
| **TC-03** | Đăng nhập bằng Email & SĐT | 1. Đăng xuất, nhập `minhanh@sv.edu.vn` + `123456` → đăng nhập.<br>2. Đăng xuất, nhập `0901234561` + `123456` → đăng nhập. | Cả hai cách đều đăng nhập thành công và hiển thị đúng tên Nguyễn Minh Anh trên thanh điều hướng. | [ ] |
| **TC-04** | Đăng nhập nhanh tài khoản mẫu | 1. Tại màn hình `/auth`, bấm nút **Vào ngay** cạnh tài khoản mẫu. | Tự động đăng nhập ngay vào đúng tài khoản đó mà không cần nhập tay. | [ ] |
| **TC-05** | Đăng nhập sai mật khẩu | 1. Nhập `minhanh@sv.edu.vn` và mật khẩu `000000`.<br>2. Bấm **Đăng nhập**. | Hiện khung báo lỗi màu đỏ *"Email/số điện thoại hoặc mật khẩu không đúng."*, giữ nguyên ở trang đăng nhập. | [ ] |
| **TC-06** | Cập nhật hồ sơ & thông tin ngân hàng | 1. Vào mục **Hồ sơ** (`/profile`).<br>2. Đổi màu avatar, cập nhật số tài khoản ngân hàng/MoMo, bấm **Lưu thay đổi**. | Hiện thông báo thành công màu xanh; reload trang (F5) dữ liệu mới vẫn giữ nguyên. | [ ] |
| **TC-07** | Đổi mật khẩu & thu hồi phiên cũ | 1. Đăng nhập cùng 1 tài khoản ở 2 trình duyệt (hoặc 1 tab thường + 1 tab ẩn danh).<br>2. Ở tab 1 vào `/profile` đổi mật khẩu.<br>3. Sang tab 2 tải lại trang (F5). | Tab 1 đổi mật khẩu thành công và vẫn tiếp tục sử dụng bình thường (nhận token mới). Tab 2 bị đăng xuất ngay lập tức do token cũ bị thu hồi (`token_version`). | [ ] |

---

## 2. Trang chủ (Dashboard) & Quản lý nhóm

| Mã TC | Tên kịch bản | Các bước thực hiện | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| **TC-08** | Hiển thị KPI Trang chủ | 1. Đăng nhập tài khoản `minhanh@sv.edu.vn`.<br>2. Quan sát 3 thẻ tổng quan, danh sách nhóm, công nợ nổi bật và bill mới nhất. | Hiển thị đủ 3 nhóm mẫu, số dư ròng từng nhóm khớp với số liệu trong chi tiết nhóm, danh sách bill mới nhất sắp xếp từ mới đến cũ. | [ ] |
| **TC-09** | Tạo nhóm mới | 1. Bấm **Tạo nhóm mới**.<br>2. Nhập tên nhóm *"CLB Bóng đá SV"*, chọn phân loại *"Câu lạc bộ"*, nhập mô tả.<br>3. Bấm **Tạo nhóm**. | Chuyển thẳng vào trang chi tiết nhóm mới; người tạo có badge **Trưởng nhóm** và có mã mời nhóm duy nhất. | [ ] |
| **TC-10** | Thêm thành viên trực tiếp (chỉ Trưởng nhóm) | 1. Ở tài khoản **Trưởng nhóm**, vào tab **Thành viên** → nhập `quocbao@sv.edu.vn` → bấm **Thêm vào nhóm**.<br>2. Nhập lại `quocbao@sv.edu.vn` lần nữa.<br>3. Đăng nhập bằng `quocbao@sv.edu.vn` (thành viên thường) vào cùng nhóm → xem tab **Thành viên**. | Lần 1 thêm thành công. Lần 2 báo lỗi *"Thành viên này đã ở trong nhóm."* Ở bước 3, thành viên thường **không thấy** khung *Thêm thành viên trực tiếp* (chỉ thấy mã QR mời nhóm). | [ ] |
| **TC-11** | Phân quyền Trưởng nhóm | 1. Ở tài khoản Trưởng nhóm, bấm nút bánh răng **Cài đặt nhóm** → đổi tên nhóm → Lưu.<br>2. Đăng nhập bằng tài khoản Thành viên thường vào cùng nhóm đó. | Trưởng nhóm thấy nút cài đặt, nút cấp quyền và nút xóa thành viên khác. Thành viên thường không thấy các nút quản trị này. | [ ] |
| **TC-12** | Chặn xóa thành viên đang còn nợ hoặc giao dịch `pending` | 1. Vào nhóm **Phòng trọ 302** bằng tài khoản `minhanh@sv.edu.vn`.<br>2. Sang tab **Thành viên**, thử bấm **Xóa** một thành viên đang có số dư khác 0 (hoặc đang có giao dịch chờ xác nhận). | Hệ thống từ chối xóa và hiện thông báo yêu cầu tất toán công nợ / xử lý giao dịch chờ xác nhận trước khi xóa. | [ ] |

---

## 3. Quản lý Bill & Các kiểu phân chia chi phí

| Mã TC | Tên kịch bản | Các bước thực hiện | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| **TC-13** | Tạo bill chia đều (kèm loại trừ thành viên) | 1. Trong nhóm có 4 người, bấm **Tạo bill mới**.<br>2. Nhập tên *"Ăn trưa"*, tổng tiền `300000`, chọn người trả là A, kiểu chia **Chia đều**.<br>3. Bỏ tích 1 người không tham gia (còn 3 người).<br>4. Bấm **Lưu bill**. | Xem trước hiện mỗi người `100.000đ`. Sau khi lưu, bill xuất hiện đầu danh sách; người bị bỏ tích không phải chịu tiền. | [ ] |
| **TC-14** | Tạo bill chia theo số tiền tùy chỉnh | 1. Bấm **Tạo bill mới**, tổng tiền `250000`, kiểu chia **Chia theo số tiền tùy chỉnh**.<br>2. Nhập tổng các người khác `250000` (VD: 80k + 70k + 50k) → bấm Lưu.<br>3. Sửa lại đúng 80k + 70k + 100k → bấm Lưu. | Bước 2 hiện cảnh báo chênh lệch và chặn lưu. Bước 3 hiện *"Khớp tổng bill"* màu xanh và lưu thành công. | [ ] |
| **TC-15** | Tạo bill chia theo tỷ lệ % | 1. Bấm **Tạo bill mới**, tổng tiền `200000`, kiểu chia **Chia theo tỷ lệ phần trăm (%)**.<br>2. Nhập 60% và 40% cho 2 người → bấm Lưu. | Hệ thống tự quy đổi `120.000đ` và `80.000đ`, báo *"Đủ 100%"* và lưu chính xác. | [ ] |
| **TC-16** | Upload ảnh hóa đơn & bảo vệ quyền xem ảnh | 1. Khi tạo bill, chọn 1 ảnh JPG/PNG từ máy tính → Lưu bill.<br>2. Bấm vào bill vừa tạo trong danh sách.<br>3. Thử upload 1 file `.txt` đổi đuôi thành `.png`. | Ảnh xem trước hiện trong form; trong chi tiết bill ảnh tải và hiển thị rõ nét cho thành viên nhóm (qua xác thực JWT). File giả mạo đuôi `.png` bị chặn báo lỗi định dạng không hợp lệ. | [ ] |
| **TC-17** | Sửa & Xóa bill của chính mình | 1. Mở chi tiết 1 bill bạn vừa tạo → bấm **Sửa**, đổi tổng tiền → bấm **Cập nhật bill**.<br>2. Mở lại bill đó → bấm **Xóa** và xác nhận. | Sau khi sửa, công nợ ở tab **Công nợ** tự động cập nhật theo số mới và ghi nhận vào tab **Nhật ký**. Sau khi xóa, bill biến mất và công nợ hoàn lại như trước. | [ ] |
| **TC-18** | Tìm kiếm bill | 1. Ở tab **Bill**, gõ từ khóa tên bill hoặc tên người trả vào ô tìm kiếm. | Danh sách lọc theo thời gian thực đúng các bill khớp từ khóa. | [ ] |

---

## 4. Tính công nợ, Tối ưu giao dịch & Thanh toán 2 chiều

| Mã TC | Tên kịch bản | Các bước thực hiện | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| **TC-19** | Kiểm tra công nợ & chuyển chế độ Tối ưu | 1. Vào tab **Công nợ** của nhóm **Phòng trọ 302**.<br>2. Chuyển qua lại giữa **Theo từng cặp** và **Tối ưu chuyển tiền**. | Cột **Số dư ròng từng thành viên** có tổng bằng `0đ`. Chế độ tối ưu hiển thị phương án giảm tối đa số lần chuyển khoản. | [ ] |
| **TC-20** | Xác nhận thanh toán 2 chiều (Người nợ tạo → Người nhận xác nhận) | 1. Đăng nhập bằng **người nợ** (VD: `quocbao@sv.edu.vn`), vào tab **Công nợ** của *Phòng trọ 302* → bấm **Thanh toán** trả `50000` cho Minh Anh.<br>2. Kiểm tra tab **Công nợ** và tab **Thanh toán**.<br>3. Đăng nhập bằng **người nhận** (`minhanh@sv.edu.vn`) → sang tab **Thanh toán** → bấm **Xác nhận đã nhận**. | Bước 2: giao dịch ở trạng thái **Chờ người nhận xác nhận** (`pending`), công nợ **chưa giảm**. Bước 3: sau khi Minh Anh bấm **Xác nhận đã nhận**, trạng thái đổi thành **Đã xác nhận**, công nợ giảm đúng `50.000đ`, các bill gốc vẫn giữ nguyên. | [ ] |
| **TC-21** | Từ chối / Hủy yêu cầu `pending` & Chặn xóa giao dịch đã xác nhận | 1. Người nợ tạo 1 yêu cầu thanh toán `pending` → kiểm tra có nút thùng rác để tự hủy (hoặc người nhận bấm **Từ chối**).<br>2. Kiểm tra các giao dịch có trạng thái **Đã xác nhận**. | Yêu cầu `pending` có thể hủy/từ chối sạch sẽ. Giao dịch **Đã xác nhận** không có nút xóa (kể cả với Trưởng nhóm) để chống gian lận. | [ ] |

---

## 5. Thống kê chi tiêu

| Mã TC | Tên kịch bản | Các bước thực hiện | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| **TC-22** | Kiểm tra chỉ số & biểu đồ thống kê | 1. Vào tab **Thống kê** của nhóm **Phòng trọ 302**.<br>2. Di chuột vào các cột trên 2 biểu đồ. | Hiển thị đúng tổng chi tiêu nhóm, người chi nhiều nhất, người còn nợ nhiều nhất; tooltip trên biểu đồ hiện đúng số tiền định dạng VNĐ. | [ ] |

---

## 6. Mã QR & Link chia sẻ (Tính năng mở rộng)

| Mã TC | Tên kịch bản | Các bước thực hiện | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| **TC-23** | Tạo mã QR & tham gia nhóm bằng link mời | 1. Mở nhóm **Phòng trọ 302**, bấm **QR mời nhóm**, bấm **Sao chép link** (`/join/PHONG302`).<br>2. Đăng xuất, đăng nhập tài khoản chưa ở trong nhóm (`giahan@sv.edu.vn`).<br>3. Dán link vào thanh địa chỉ trình duyệt → bấm **Tham gia nhóm ngay**. | Hiện mã QR rõ nét. Trang `/join/PHONG302` hiện thông tin xem trước nhóm; sau khi bấm tham gia, tài khoản tự động vào nhóm và mở trang chi tiết nhóm. | [ ] |
| **TC-24** | Nhập mã mời nhóm trên Trang chủ | 1. Tại Trang chủ, bấm **Nhập mã mời**.<br>2. Nhập `DALAT2026` → bấm **Tham gia nhóm**. | Tự động tham gia và chuyển sang nhóm **Trip Đà Lạt cuối kỳ**. | [ ] |
| **TC-25** | Chia sẻ Bill qua QR (ẩn thông tin nhạy cảm với người ngoài) | 1. Ở tab **Bill**, bấm icon mã QR trên 1 bill → sao chép link (`/bill/...`).<br>2. Mở link đó bằng tài khoản **trong nhóm**.<br>3. Mở link đó bằng tài khoản **ngoài nhóm**. | Tài khoản trong nhóm xem đủ chi tiết, ảnh hóa đơn và có nút mở nhóm. Tài khoản ngoài nhóm chỉ thấy thông tin chia bill cơ bản, **không lộ mã mời nhóm**, **không lộ email thành viên** và không có nút tự gia nhập nhóm. | [ ] |

---

## 7. Kiểm thử Giao diện (Responsive & Trải nghiệm)

| Mã TC | Tên kịch bản | Các bước thực hiện | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| **TC-26** | Hiển thị trên màn hình điện thoại | 1. Nhấn `F12` → bật chế độ Mobile (`375x812`).<br>2. Duyệt qua Trang chủ, Chi tiết nhóm (6 tab), Modal tạo bill và Modal QR. | Không bị vỡ layout, không tràn ngang bất thường, thanh tab cuộn ngang mượt mà, các nút bấm dễ thao tác. | [ ] |

---

## 8. Kiểm thử Bảo mật, Minh bạch & Chống trục lợi (V2)

| Mã TC | Tên kịch bản | Các bước thực hiện | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| **TC-27** | Chặn trưởng nhóm sửa/xóa bill của người khác | 1. Đăng nhập tài khoản **Trưởng nhóm** (`minhanh@sv.edu.vn`) vào *Phòng trọ 302*.<br>2. Mở chi tiết bill do **Trần Quốc Bảo** tạo và trả (*Internet FPT tháng 11*). | Không hiển thị nút **Sửa** và **Xóa** (chỉ người tạo hoặc người đã trả bill mới được sửa/xóa). | [ ] |
| **TC-28** | Chặn trưởng nhóm xóa nhóm khi còn công nợ | 1. Ở tài khoản Trưởng nhóm *Phòng trọ 302* (đang còn công nợ), bấm nút bánh răng **Cài đặt nhóm** → bấm **Xóa nhóm này** và xác nhận. | Hệ thống từ chối xóa và thông báo *"Không thể xóa nhóm khi vẫn còn công nợ chưa tất toán hoặc giao dịch thanh toán đang chờ xác nhận."* | [ ] |
| **TC-29** | Minh bạch hóa qua tab Nhật ký hoạt động (Audit Log) | 1. Thực hiện tạo/sửa bill, xác nhận thanh toán, thêm thành viên.<br>2. Vào tab **Nhật ký** bằng bất kỳ tài khoản thành viên nào trong nhóm. | Mọi thao tác hiển thị đầy đủ người thực hiện, nội dung thay đổi (VD: số tiền cũ → mới), thời gian; không có nút sửa/xóa nhật ký. | [ ] |
| **TC-30** | Giới hạn số tiền tối đa & chống spam yêu cầu `pending` | 1. Thử tạo bill với số tiền `2000000000` (2 tỷ).<br>2. Với tài khoản người nợ, thử gửi liên tiếp 4 yêu cầu thanh toán `pending` cho cùng 1 người nhận. | Bước 1 bị chặn với thông báo vượt giới hạn `1.000.000.000đ`. Bước 2 bị chặn ở yêu cầu thứ 4 (tối đa 3 yêu cầu `pending` cùng lúc). | [ ] |
| **TC-31** | Bảo vệ đường dẫn ảnh hóa đơn khi chưa đăng nhập | 1. Mở tab ẩn danh (chưa đăng nhập).<br>2. Truy cập trực tiếp URL `http://localhost:4001/uploads/<ten-file-anh>.png`. | Trả về lỗi `401` (*"Vui lòng đăng nhập để tiếp tục."*), không hiển thị ảnh. | [ ] |
| **TC-32** | Chống dò mật khẩu (Rate Limiting) | 1. Tại `/auth`, nhập sai mật khẩu liên tiếp 15 lần cho cùng 1 tài khoản. | Từ lần thứ 16, hệ thống chặn tạm thời (`429`) và hiển thị thời gian cần chờ. | [ ] |
