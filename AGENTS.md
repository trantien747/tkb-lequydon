# AGENTS.md — hướng dẫn cho người/AI sửa dự án

Web xem và chỉnh thời khóa biểu (TKB) Trường TH Lê Quý Đôn. Trước khi sửa giao diện, đọc **DESIGN.md**.

## Cấu trúc

```
index.html            khung trang (một trang duy nhất)
config.js             API_URL = địa chỉ Web App Apps Script (/exec); để trống = dùng data/seed.json
assets/style.css      giao diện, biến màu theo DESIGN.md
assets/rules.js       toàn bộ quy tắc kiểm tra TKB (TKBRules.check)
assets/app.js         tải dữ liệu, hiển thị, đăng nhập, sửa và lưu
data/seed.json        dữ liệu mẫu HK II 2026-2027 (dùng để nạp vào Google Sheet lần đầu)
apps-script/Code.gs   máy chủ dữ liệu, dán vào Extensions > Apps Script của Google Sheet
```

Không có bước build. Đẩy lên nhánh `main` là GitHub Pages tự cập nhật. Khi sửa CSS/JS, tăng số `?v=` trong index.html để trình duyệt tải bản mới.

## Dữ liệu (Google Sheet)

| Sheet | Cột | Ghi chú |
|---|---|---|
| TKB | lop, thu (2-6), buoi (S/C), tiet, mon, gv | `gv` = mã GV chuyên (Lan, Hanh…) hoặc `GVCN`; SHDC ghi `mon = SHDC` |
| LOP | id, grade, gvcn, site | site: C điểm chính, P phân hiệu, L điểm lẻ |
| GIAOVIEN | id, name, subject, group | group 1/2 = nhóm chiều di chuyển |
| DINHMUC | lop, mon, gv, n | số tiết/tuần theo định mức |
| CAUHINH | key, value | school, term, from_date, thu5 (lớp có tiết 5 sáng thứ 5), site_C/P/L, updated, version |
| TAIKHOAN | user, name, role, khoi, salt, hash, active | role admin/totruong; mật khẩu chỉ lưu dạng băm |
| NHATKY | time, user, detail | mỗi ô được sửa ghi một dòng |

## API (Apps Script)

- `GET ?action=data` → toàn bộ dữ liệu công khai (có bộ nhớ đệm 10 phút, xóa khi lưu).
- `POST {action:'login', user, pass}` → `{token, name, role, khoi}` (phiên 6 giờ; sai 5 lần khóa 15 phút).
- `POST {action:'save', token, changes:[{lop,thu,buoi,tiet,mon,gv}]}` → `mon:''` là để trống. Tổ trưởng chỉ sửa lớp thuộc khối mình (kiểm tra ở máy chủ).
- `POST {action:'password', token, old, new}`, `{action:'log', token}`, `{action:'logout', token}`.
- POST gửi `Content-Type: text/plain` để tránh CORS preflight.

## Quy tắc TKB (assets/rules.js)

Lỗi: trùng giáo viên; ô không tồn tại; lệch định mức; GV chuyên đổi điểm trường giữa đoạn (chỉ được đi sau tiết 3 sáng / tiết 2 chiều) hoặc sai chiều (nhóm 1: PH→ĐC, PH→ĐL, ĐL→ĐC; nhóm 2: ĐC→PH, ĐC→ĐL, ĐL→PH).
Lưu ý: tiết trống giữa buổi; lớp học 1 tiết/buổi; Tiếng Việt không thành cặp; môn lặp trong ngày; tiết 5 sáng T6 không phải HĐTN; TĐTV khối 4-5 không ở tiết 5 sáng T4; GV dạy 1 tiết/buổi; GV không có buổi nghỉ.

Khung buổi: sáng T2, T3, T5 có 4 tiết (T5 có 5 tiết với lớp trong `thu5`); sáng T4, T6 có 5 tiết; chiều T2, T3, T5 có 3 tiết; chiều T4 SHCM, chiều T6 nghỉ.

## Khi sửa

- Giữ toàn bộ chữ hiển thị bằng tiếng Việt có dấu.
- Thêm quy tắc mới vào `rules.js`, không rải trong `app.js`.
- Đổi cấu trúc Sheet thì sửa đồng thời `SHEETS` trong Code.gs, bảng trên, và `normalize()` trong app.js.
