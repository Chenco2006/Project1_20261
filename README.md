# ChiaBill SV — Hệ thống quản lý chia sẻ chi phí nhóm cho sinh viên

Ứng dụng web full-stack giúp sinh viên quản lý chi tiêu chung trong phòng trọ, nhóm lớp, hội ăn uống và các chuyến đi chơi.

## Công nghệ sử dụng

- **Frontend:** React 18, Vite, Tailwind CSS v4, React Router, Lucide Icons, Recharts, `qrcode.react`
- **Backend:** Node.js, Express, JWT (`jsonwebtoken`), `bcryptjs`, `multer` (upload ảnh hóa đơn)
- **Cơ sở dữ liệu:** SQLite (sử dụng `node:sqlite` tích hợp sẵn trong Node.js, lưu tại `server/data/expense_splitter.db`)

## Chức năng chính

1. **Quản lý tài khoản:** Đăng ký, đăng nhập (email hoặc số điện thoại), đăng xuất, cập nhật hồ sơ cá nhân & thông tin ngân hàng/MoMo, đổi mật khẩu.
2. **Quản lý nhóm:** Tạo nhóm, phân loại nhóm, thêm/xóa thành viên, phân quyền trưởng nhóm, rời nhóm (chặn xóa thành viên còn công nợ chưa tất toán).
3. **Quản lý bill & phân chia:** Tạo/sửa/xóa bill, upload ảnh hóa đơn, hỗ trợ **3 kiểu chia** (chia đều, chia theo số tiền nhập tay, chia theo tỷ lệ %) và loại trừ người không tham gia.
4. **Tính công nợ tự động:** Tính số dư ròng từng người, danh sách ai nợ ai theo từng cặp và chế độ **gợi ý tối ưu giao dịch thanh toán**.
5. **Ghi nhận thanh toán ("Đã trả"):** Ghi nhận giao dịch chuyển tiền bù trừ mà không xóa bill gốc, tự động cập nhật công nợ và lưu lịch sử thanh toán.
6. **Thống kê chi tiêu:** Tổng chi tiêu nhóm, người chi nhiều nhất, người còn nợ nhiều nhất, biểu đồ chi tiêu theo tháng và biểu đồ so sánh theo thành viên.
7. **Mã QR & Link chia sẻ:** Tạo mã QR / đường dẫn mời thành viên vào nhóm (`/join/:inviteCode`) và chia sẻ chi tiết bill (`/bill/:shareCode`).

## Hướng dẫn chạy ứng dụng

Mở 2 cửa sổ terminal tại thư mục gốc `Project1_20261`:

**Terminal 1 — Chạy Backend (cổng 4001):**
```bash
npm run dev:server
```

**Terminal 2 — Chạy Frontend (cổng 5173):**
```bash
npm run dev:client
```

Sau đó mở trình duyệt tại: `http://localhost:5173`

## Tài khoản dữ liệu mẫu (Mật khẩu chung: `123456`)

| Họ và tên | Email | Số điện thoại |
|---|---|---|
| Nguyễn Minh Anh | `minhanh@sv.edu.vn` | `0901234561` |
| Trần Quốc Bảo | `quocbao@sv.edu.vn` | `0901234562` |
| Lê Thảo Chi | `thaochi@sv.edu.vn` | `0901234563` |
| Phạm Đức Dũng | `ducdung@sv.edu.vn` | `0901234564` |
| Hoàng Gia Hân | `giahan@sv.edu.vn` | `0901234565` |

Mã mời nhóm mẫu: `PHONG302`, `CNTTK21`, `DALAT2026`.
