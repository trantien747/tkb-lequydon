# Thời khóa biểu - Trường Tiểu học Lê Quý Đôn

Web xem thời khóa biểu học kỳ II năm học 2026 - 2027 theo lớp, theo giáo viên và theo khối. Dữ liệu lưu trong Google Sheet; quản trị viên và tổ trưởng đăng nhập để sửa trực tiếp trên web, có kiểm tra trùng tiết, định mức và quy tắc di chuyển giữa ba điểm trường.

## Dùng hằng ngày

- **Xem**: mở trang web, chọn Lớp / Giáo viên / Cả khối. Trên điện thoại vuốt trái phải để đổi ngày.
- **Sửa**: bấm Đăng nhập, Bật sửa, bấm vào một tiết để đổi môn, để trống hoặc đổi chỗ. Mở Kiểm tra để xem lỗi, rồi Lưu thay đổi.
- **In**: nút In (máy tính) in bảng tuần khổ A4 ngang.

## Tài khoản

Mở Google Sheet, menu **TKB > Tạo tài khoản / đặt lại mật khẩu**:
- gõ `0` ở bước quyền để tạo quản trị toàn trường;
- gõ `1`-`5` để tạo tổ trưởng chỉ sửa được khối đó.

Mật khẩu chỉ lưu dạng mã hóa. Người dùng tự đổi mật khẩu trên web (nút Đổi mật khẩu).

## Cài đặt lại từ đầu

1. Tạo Google Sheet mới, mở Extensions > Apps Script, dán `apps-script/Code.gs`, sửa `SEED_URL` thành địa chỉ `data/seed.json` của trang.
2. Deploy > New deployment > Web app (Execute as: Me; Who has access: Anyone). Chép địa chỉ `/exec`.
3. Tải lại Sheet, chạy menu **TKB > Nạp dữ liệu mẫu**.
4. Dán địa chỉ `/exec` vào `config.js` (API_URL) và đẩy lên GitHub.

Chi tiết kỹ thuật: xem `AGENTS.md`. Quy chuẩn giao diện: xem `DESIGN.md`.
