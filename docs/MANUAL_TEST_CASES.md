# Kịch bản Kiểm thử Thủ công (Manual Test Cases) — ChiaBill SV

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
| **TC-02** | Đăng ký trùng email hoặc mật khẩu ngắn | 1. Chọn tab **Đăng ký**, nhập email `minhanh@sv.edu.vn` -> bấm tạo.<br>2. Thử nhập mật khẩu 3 ký tự (`123`). | Hiển thị thông báo lỗi rõ ràng bằng tiếng Việt; không tạo tài khoản trùng hoặc mật khẩu < 6 ký tự. | [ ] |
| **TC-03** | Đăng nhập bằng Email & SĐT | 1. Đăng xuất, nhập `minhanh@sv.edu.vn` + `123456` -> đăng nhập.<br>2. Đăng xuất, nhập `0901234561` + `123456` -> đăng nhập. | Cả hai cách đều đăng nhập thành công và hiển thị đúng tên Nguyễn Minh Anh trên thanh điều hướng. | [ ] |
| **TC-04** | Đăng nhập nhanh tài khoản mẫu | 1. Tại màn hình `/auth`, bấm nút **Vào ngay** cạnh tài khoản mẫu. | Tự động đăng nhập ngay vào đúng tài khoản đó mà không cần nhập tay. | [ ] |
| **TC-05** | Đăng nhập sai mật khẩu | 1. Nhập `minhanh@sv.edu.vn` và mật khẩu `000000`.<br>2. Bấm **Đăng nhập**. | Hiện khung báo lỗi màu đỏ *"Email/số điện thoại hoặc mật khẩu không đúng."*, giữ nguyên ở trang đăng nhập. | [ ] |
| **TC-06** | Cập nhật hồ sơ & thông tin ngân hàng | 1. Vào mục **Hồ sơ** (`/profile`).<br>2. Đổi màu avatar, cập nhật số tài khoản ngân hàng/MoMo, bấm **Lưu thay đổi**. | Hiện thông báo thành công màu xanh; reload trang (F5) dữ liệu mới vẫn giữ nguyên. | [ ] |
| **TC-07** | Đổi mật khẩu | 1. Tại `/profile`, nhập sai mật khẩu hiện tại + mật khẩu mới -> bấm Lưu.<br>2. Nhập đúng mật khẩu hiện tại + mật khẩu mới -> bấm Lưu.<br>3. Đăng xuất và đăng nhập lại bằng mật khẩu mới. | Bước 1 báo lỗi sai mật khẩu hiện tại. Bước 2 thành công. Bước 3 đăng nhập được bằng mật khẩu mới. | [ ] |

---

## 2. Trang chủ (Dashboard) & Quản lý nhóm

| Mã TC | Tên kịch bản | Các bước thực hiện | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| **TC-08** | Hiển thị KPI Trang chủ | 1. Đăng nhập tài khoản `minhanh@sv.edu.vn`.<br>2. Quan sát 3 thẻ tổng quan, danh sách nhóm, công nợ nổi bật và bill mới nhất. | Hiển thị đủ 3 nhóm mẫu, số dư ròng từng nhóm khớp với số liệu trong chi tiết nhóm, danh sách bill mới nhất sắp xếp từ mới đến cũ. | [ ] |
| **TC-09** | Tạo nhóm mới | 1. Bấm **Tạo nhóm mới**.<br>2. Nhập tên nhóm *"CLB Bóng đá SV"*, chọn phân loại *"Câu lạc bộ"*, nhập mô tả.<br>3. Bấm **Tạo nhóm**. | Chuyển thẳng vào trang chi tiết nhóm mới; người tạo có badge **Trưởng nhóm** và có mã mời nhóm duy nhất. | [ ] |
| **TC-10** | Thêm thành viên trực tiếp | 1. Vào tab **Thành viên** của nhóm vừa tạo.<br>2. Nhập `quocbao@sv.edu.vn` -> bấm **Thêm vào nhóm**.<br>3. Nhập lại `quocbao@sv.edu.vn` lần nữa. | Lần 1 thêm thành công và hiện trong danh sách. Lần 2 báo lỗi *"Thành viên này đã ở trong nhóm."* | [ ] |
| **TC-11** | Phân quyền Trưởng nhóm | 1. Ở tài khoản Trưởng nhóm, bấm nút bánh răng **Cài đặt nhóm** -> đổi tên nhóm -> Lưu.<br>2. Đăng nhập bằng tài khoản Thành viên thường (không phải trưởng nhóm) vào cùng nhóm đó. | Trưởng nhóm thấy nút cài đặt, nút cấp quyền và nút xóa thành viên khác. Thành viên thường không thấy các nút quản trị này. | [ ] |
| **TC-12** | Chặn xóa thành viên đang còn nợ | 1. Vào nhóm **Phòng trọ 302** bằng tài khoản `minhanh@sv.edu.vn`.<br>2. Sang tab **Thành viên**, thử bấm **Xóa** một thành viên đang có số dư khác 0. | Hệ thống từ chối xóa và hiện thông báo yêu cầu tất toán công nợ trước khi xóa. | [ ] |

---

## 3. Quản lý Bill & Các kiểu phân chia chi phí

| Mã TC | Tên kịch bản | Các bước thực hiện | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| **TC-13** | Tạo bill chia đều (kèm loại trừ thành viên) | 1. Trong nhóm có 4 người, bấm **Tạo bill mới**.<br>2. Nhập tên *"Ăn trưa"*, tổng tiền `300000`, chọn người trả là A, kiểu chia **Chia đều**.<br>3. Bỏ tích 1 người không tham gia (còn 3 người).<br>4. Bấm **Lưu bill**. | Xem trước hiện mỗi người `100.000đ`. Sau khi lưu, bill xuất hiện đầu danh sách; người bị bỏ tích không phải chịu tiền. | [ ] |
| **TC-14** | Tạo bill chia theo số tiền tùy chỉnh | 1. Bấm **Tạo bill mới**, tổng tiền `250000`, kiểu chia **Chia theo số tiền tùy chỉnh**.<br>2. Nhập tổng các người khác `250000` (VD: 80k + 70k + 50k) -> bấm Lưu.<br>3. Sửa lại đúng 80k + 70k + 100k -> bấm Lưu. | Bước 2 hiện cảnh báo chênh lệch và chặn lưu. Bước 3 hiện *"Khớp tổng bill"* màu xanh và lưu thành công. | [ ] |
| **TC-15** | Tạo bill chia theo tỷ lệ % | 1. Bấm **Tạo bill mới**, tổng tiền `200000`, kiểu chia **Chia theo tỷ lệ phần trăm (%)**.<br>2. Nhập 60% và 40% cho 2 người -> bấm Lưu. | Hệ thống tự quy đổi `120.000đ` và `80.000đ`, báo *"Đủ 100%"* và lưu chính xác. | [ ] |
| **TC-16** | Upload ảnh hóa đơn & xem chi tiết | 1. Khi tạo bill, chọn 1 ảnh JPG/PNG từ máy tính.<br>2. Lưu bill, sau đó bấm vào bill vừa tạo trong danh sách. | Ảnh xem trước hiện ngay trong form. Trong danh sách bill có nhãn **Ảnh**, mở chi tiết bill thấy ảnh hóa đơn rõ nét và bấm vào mở được ảnh lớn. | [ ] |
| **TC-17** | Sửa & Xóa bill | 1. Mở chi tiết 1 bill bạn vừa tạo -> bấm **Sửa**, đổi tổng tiền -> bấm **Cập nhật bill**.<br>2. Mở lại bill đó -> bấm **Xóa** và xác nhận. | Sau khi sửa, công nợ ở tab **Công nợ** tự động cập nhật theo số mới. Sau khi xóa, bill biến mất và công nợ hoàn lại như trước. | [ ] |
| **TC-18** | Tìm kiếm bill | 1. Ở tab **Bill**, gõ từ khóa tên bill hoặc tên người trả vào ô tìm kiếm. | Danh sách lọc theo thời gian thực đúng các bill khớp từ khóa. | [ ] |

---

## 4. Tính công nợ, Tối ưu giao dịch & Ghi nhận thanh toán

| Mã TC | Tên kịch bản | Các bước thực hiện | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| **TC-19** | Kiểm tra công nợ & chuyển chế độ Tối ưu | 1. Vào tab **Công nợ** của nhóm **Phòng trọ 302**.<br>2. Chuyển qua lại giữa **Theo từng cặp** và **Tối ưu chuyển tiền**. | Cột **Số dư ròng từng thành viên** có tổng bằng `0đ`. Chế độ tối ưu hiển thị phương án giảm tối đa số lần chuyển khoản. | [ ] |
| **TC-20** | Ghi nhận thanh toán ("Đã trả") từ nút nhanh | 1. Tại tab **Công nợ**, bấm nút **Thanh toán** ở một khoản nợ (ví dụ B nợ A).<br>2. Kiểm tra modal tự điền sẵn người trả, người nhận, số tiền và hiện số tài khoản ngân hàng của người nhận.<br>3. Nhập số tiền trả 1 phần (VD `50000`) + ghi chú -> bấm **Xác nhận đã trả**. | Khoản nợ B -> A giảm đi đúng `50.000đ`. Các bill gốc ở tab **Bill** vẫn giữ nguyên (không bị xóa). | [ ] |
| **TC-21** | Lịch sử thanh toán & Xóa giao dịch nhầm | 1. Sang tab **Thanh toán** kiểm tra giao dịch vừa ghi nhận.<br>2. Bấm biểu tượng thùng rác để xóa giao dịch đó. | Giao dịch hiển thị đủ ngày giờ, người trả, người nhận, số tiền, ghi chú. Khi xóa, công nợ ở tab **Công nợ** tăng lại đúng `50.000đ`. | [ ] |

---

## 5. Thống kê chi tiêu

| Mã TC | Tên kịch bản | Các bước thực hiện | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| **TC-22** | Kiểm tra chỉ số & biểu đồ thống kê | 1. Vào tab **Thống kê** của nhóm **Phòng trọ 302**.<br>2. Di chuột vào các cột trên 2 biểu đồ. | Hiển thị đúng tổng chi tiêu nhóm, người chi nhiều nhất, người còn nợ nhiều nhất; tooltip trên biểu đồ hiện đúng số tiền định dạng VNĐ. | [ ] |

---

## 6. Mã QR & Link chia sẻ (Tính năng mở rộng)

| Mã TC | Tên kịch bản | Các bước thực hiện | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| **TC-23** | Tạo mã QR & tham gia nhóm bằng link mời | 1. Mở nhóm **Phòng trọ 302**, bấm **QR mời nhóm**, bấm **Sao chép link** (`/join/PHONG302`).<br>2. Đăng xuất, đăng nhập tài khoản chưa ở trong nhóm (`giahan@sv.edu.vn`).<br>3. Dán link vào thanh địa chỉ trình duyệt -> bấm **Tham gia nhóm ngay**. | Hiện mã QR rõ nét. Trang `/join/PHONG302` hiện thông tin xem trước nhóm; sau khi bấm tham gia, tài khoản tự động vào nhóm và mở trang chi tiết nhóm. | [ ] |
| **TC-24** | Nhập mã mời nhóm trên Trang chủ | 1. Tại Trang chủ, bấm **Nhập mã mời**.<br>2. Nhập `DALAT2026` -> bấm **Tham gia nhóm**. | Tự động tham gia và chuyển sang nhóm **Trip Đà Lạt cuối kỳ**. | [ ] |
| **TC-25** | Tạo mã QR & mở link chia sẻ Bill | 1. Ở tab **Bill**, bấm icon mã QR trên 1 bill bất kỳ -> bấm **Sao chép link** (`/bill/...`).<br>2. Mở link đó trên trình duyệt (đang đăng nhập hoặc chưa đăng nhập). | Nếu chưa đăng nhập -> chuyển sang `/auth` và sau khi đăng nhập tự quay lại đúng trang bill. Hiển thị đầy đủ tên bill, người trả, bảng phân bổ và ảnh hóa đơn. | [ ] |

---

## 7. Kiểm thử Giao diện (Responsive & Trải nghiệm)

| Mã TC | Tên kịch bản | Các bước thực hiện | Kết quả mong đợi | Kết quả |
|---|---|---|---|---|
| **TC-26** | Hiển thị trên màn hình điện thoại | 1. Nhấn `F12` -> bật chế độ Mobile (`375x812`).<br>2. Duyệt qua Trang chủ, Chi tiết nhóm (5 tab), Modal tạo bill và Modal QR. | Không bị vỡ layout, không tràn ngang bất thường, thanh tab cuộn ngang mượt mà, các nút bấm dễ thao tác. | [ ] |
