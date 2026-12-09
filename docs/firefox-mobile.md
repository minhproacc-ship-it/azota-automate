# Azota God Mode Mobile – Firefox Android Edition (v15.3.1)

Phiên bản dành cho **Firefox trên Android**, cài qua extension userscript (Tampermonkey / Violentmonkey). Trên điện thoại không có bàn phím nên không bấm được phím Backquote để mở giao diện — bản này thay bằng **biểu tượng nổi (FAB)** để mở giao diện và **nút thu nhỏ** để quay về icon, cộng thêm kéo thả cảm ứng và giao diện responsive.

## Tính năng mới

- **FAB ở góc màn hình** — chạm để mở giao diện (thay cho phím Backquote). FAB chuyển đỏ và nhấp nháy khi Auto Pilot đang chạy.
- **Nút "–" trên tiêu đề** — chạm để thu nhỏ giao diện về lại FAB.
- **Kéo thả cả FAB và giao diện** — dùng Pointer Events với `setPointerCapture`, có fallback touch/mouse cho trình duyệt cũ; ngưỡng 8px phân biệt chạm và kéo.
- **Nhớ vị trí** đã kéo (key riêng cho mobile: `skappa_fab_pos`, `skappa_pos_m`) — không ghi đè vị trí của bản desktop.
- **Tự kẹp vào trong màn hình** khi kéo quá mép, khi xoay ngang/dọc hoặc resize.
- **Responsive** — rộng `min(280px, calc(100vw - 20px))`, cao tối đa `calc(100dvh - 16px)` kèm thanh cuộn, lưới nút tự xuống 2 cột trên màn hẹp (< 359px).

Toàn bộ tính năng của bản desktop được giữ nguyên: Auto Pilot, Learn/Review, Quick Fill, phán đúng/sai, chấm essay, Pattern; phím tắt Backquote và Alt+L/R/P/S vẫn dùng được khi gắn bàn phím Bluetooth.

## Cài đặt

1. Cài **Firefox** trên Android (Google Play hoặc APK chính thức từ mozilla.org).
2. Vào menu Firefox → **Add-ons** → cài **Tampermonkey** (hoặc Violentmonkey) từ addons.mozilla.org.
3. Mở Tampermonkey → Dashboard → biểu tượng **+** (tạo script mới).
4. Trên GitHub, mở file `src/azota-god-mode-mobile.user.js` → nhấn **Raw** để lấy nội dung (repo private nên cần đang đăng nhập GitHub) → copy toàn bộ.
5. Xóa nội dung mẫu trong trình soạn thảo Tampermonkey, dán nội dung vừa copy, lưu lại.
6. Mở **azota.vn** — FAB hiện ở góc dưới bên phải màn hình.

## Cách dùng

| Việc cần làm | Cách làm |
| --- | --- |
| Mở giao diện | Chạm FAB |
| Thu nhỏ về FAB | Chạm nút **–** trên tiêu đề |
| Di chuyển | Nhấn giữ FAB / giao diện rồi kéo |
| Biết Auto Pilot đang chạy | FAB đỏ và nhấp nháy |

## So sánh với bản desktop

| | Desktop | Mobile (bản này) |
| --- | --- | --- |
| File | `src/azota-god-mode.user.js` | `src/azota-god-mode-mobile.user.js` |
| Mở / ẩn giao diện | Phím Backquote | FAB / nút – |
| Kéo thả | Sự kiện chuột | Pointer Events (cảm ứng + chuột) |
| Lưu vị trí | `skappa_pos` | `skappa_fab_pos`, `skappa_pos_m` |
| Answer bank | `skappa_study_memory` | Dùng chung với desktop |

## Lưu ý

- Answer bank **dùng chung** với bản desktop (cùng key `localStorage`), import một lần là dùng được ở mọi nơi.
- **Không cài song song** hai bản trên cùng một trình duyệt — trùng userscript. Desktop chạy trên PC, Mobile chạy trên Firefox Android.
- Bản desktop không bị thay đổi trong PR này — hai file song song, cập nhật độc lập.
