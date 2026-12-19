# DESIGN.md — TKB Trường TH Lê Quý Đôn

Khung 9 phần theo chuẩn DESIGN.md (tham khảo bộ sưu tập VoltAgent/awesome-design-md). Nội dung là bản sắc riêng của trường, không sao chép thương hiệu nào.

## 1. Phong cách tổng thể — "Vở ô ly, mực tím"

Web trông như trang vở ô ly của học sinh tiểu học Việt Nam: nền giấy trắng hơi xanh, lưới ô ly mảnh, đường lề đỏ bên trái, chữ tiêu đề viết tay bằng mực tím. Mọi thứ khác (bảng, nút, thông tin) gọn gàng, kỷ luật như một cuốn sổ đầu bài được giữ cẩn thận.

- Chỗ duy nhất "phô trương": dòng tiêu đề viết tay (tên lớp / tên giáo viên / ngày) đặt sát đường lề đỏ.
- Mọi chi tiết còn lại tiết chế: không đổ bóng mềm, không thẻ bo tròn hàng loạt, không gradient.
- Hai chế độ cùng một bản sắc: **Lịch tường** (xem trên điện thoại, theo ngày) và **Bảng điều phối** (quản trị, theo tuần).

## 2. Bảng màu

| Tên | Hex | Vai trò |
|---|---|---|
| Giấy | `#F8FAFE` | Nền trang |
| Ô ly | `#DFE6F3` | Lưới nền, đường kẻ bảng |
| Dòng kẻ đậm | `#B7C4E2` | Viền bảng, phân cách buổi |
| Mực tím | `#4A2C8F` | Tiêu đề viết tay, liên kết, nút chính |
| Bút đỏ | `#D3263A` | Đường lề, "hôm nay", lỗi, cảnh báo nghiêm trọng |
| Bút chì | `#2B2836` | Chữ nội dung |
| Chì mờ | `#6E6A7C` | Chữ phụ |
| Dạ quang vàng | `#FFF1A8` | Ô đang chọn / thay đổi chưa lưu |

Màu môn học (vạch màu bên trái ô, nhạt như bút dạ quang): Tiếng Việt `#E2574C`, Toán `#3C6FD8`, Tiếng Anh `#1F9E89`, Khoa học / TNXH `#4F9D3A`, LSĐL `#B7791F`, Nghệ thuật `#C2559B`, GDTC `#E58A1F`, Tin học / Công nghệ `#5B5FC7`, HĐTN / SHDC `#7A6F9B`, Tăng cường / TĐTV / Tiếng DT `#8C6D46`, Đạo đức `#A0526B`.

Chế độ tối: giấy `#16141F`, ô ly `#24212F`, mực tím sáng `#B9A6F2`, bút đỏ `#FF6B7A`, chữ `#ECE9F5`.

## 3. Chữ

- **Patrick Hand** (Google Fonts, có tiếng Việt) — chỉ cho tiêu đề viết tay: tên lớp, tên giáo viên, ngày. Cỡ 40–56px trên điện thoại.
- **Be Vietnam Pro** — toàn bộ giao diện và nội dung. 400 cho chữ thường, 600 cho tên môn, 700 cho số tiết.
- Thang cỡ: 13 / 15 / 17 / 21 / 28 / 44. Chữ hoa thường như câu bình thường, không viết hoa toàn bộ nhãn.
- Không dùng phông monospace, không dấu chấm giữa (·) nối thông tin, không mũi tên "→" sau nút.

## 4. Thành phần

- **Ô tiết học**: nền giấy, vạch màu môn 4px bên trái, tên môn (600) và tên giáo viên dạy (chì mờ). Môn do giáo viên chuyên dạy có tên giáo viên; tiết GVCN dạy để trống dòng phụ.
- **Thanh ngày**: 5 nút Thứ 2–Thứ 6, ngày hôm nay gạch chân bút đỏ.
- **Bộ chọn**: hai chế độ "Lớp" / "Giáo viên"; lớp xếp theo khối thành hàng; giáo viên có ô tìm tên.
- **Nút chính**: nền mực tím, chữ trắng, bo góc 6px. Nút phụ: viền mực tím.
- **Cảnh báo**: lỗi (bút đỏ, chặn lưu), lưu ý (vàng đất `#B7791F`, không chặn).
- **Bảng điều phối**: lưới tuần, mỗi lớp một cột hoặc một bảng; ô sửa được có con trỏ tay; ô vừa sửa nền dạ quang vàng.

## 5. Bố cục

```
Điện thoại (Lịch tường)              Máy tính (Bảng điều phối / tuần)
┃ Lớp 4A                 (viết tay)  ┃ Lớp 4A   (viết tay)          [Lớp|GV]
┃ Cô Nguyễn Thị Dung, Điểm chính     ┃        T2     T3     T4     T5     T6
┃ [T2][T3][T4][T5][T6]               ┃ Sáng 1 ...
┃ Sáng                               ┃      2 ...
┃  1  HĐTN                           ┃ Chiều 1 ...
┃  2  Tiếng Việt                     ┃
┃ Chiều                              ┃ Kiểm tra: 0 lỗi, 2 lưu ý
```
Căn trái toàn bộ, nội dung bám theo đường lề đỏ (cách mép trái 44px trên điện thoại, 72px trên máy tính). Độ rộng nội dung tối đa 1180px.

## 6. Độ nổi

Phẳng như giấy. Phân lớp bằng đường kẻ (ô ly, dòng kẻ đậm) thay cho bóng đổ. Chỉ bảng chọn nổi (popover/sheet) có một đường viền mực tím 1.5px và bóng cứng `0 2px 0 #B7C4E2`.

## 7. Nên / Không nên

Nên: giữ lưới ô ly nhạt đến mức gần như không thấy; dùng đúng tên môn như trường vẫn gọi (Tiếng Việt, Toán, HĐTN, TĐTV…); thông báo nói rõ chuyện gì xảy ra và cách sửa ("Cô Lan đang dạy 4B cùng tiết này").

Không nên: thêm biểu tượng trang trí, hiệu ứng trượt khi cuộn, nhiều hơn một kiểu chữ viết tay, dùng màu kem/đất nung, thẻ bo tròn giống nhau xếp hàng.

## 8. Hiển thị theo màn hình

- < 720px: Lịch tường theo ngày, vuốt trái/phải để đổi ngày, bộ chọn thu vào nút "Đổi lớp".
- ≥ 720px: lưới tuần đầy đủ.
- In (Ctrl+P): bỏ lưới ô ly và nút, in bảng tuần trắng đen trên A4 ngang.
- Tôn trọng `prefers-reduced-motion` và `prefers-color-scheme`.

## 9. Hướng dẫn cho AI

Khi thêm hoặc sửa giao diện: đọc file này trước, dùng biến CSS trong `assets/style.css` (`--giay`, `--oly`, `--muc`, `--do`…), không thêm màu ngoài bảng trên, không thêm phông mới. Mọi chữ hiển thị bằng tiếng Việt có dấu, giọng ngắn gọn, động từ rõ ("Lưu thay đổi", "Đổi chỗ hai tiết").
