# Azota God Mode — Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [15.3.1] — 2026-12-09

### Added
- **Firefox Mobile Edition** (`src/azota-god-mode-mobile.user.js`) cho Firefox for Android + Tampermonkey/Violentmonkey
- Floating icon ⚡ (FAB) luôn hiển thị ở góc màn hình — chạm để mở giao diện (thay cho phím backquote \` không có trên điện thoại)
- Nút thu nhỏ "–" trên tiêu đề panel để quay về lại icon ⚡
- Kéo-thả cảm ứng (pointer + touch events) cho icon và panel; tự giới hạn trong màn hình khi kéo/xoay máy; ghi nhớ vị trí (`skappa_fab_pos`, `skappa_pos_m`)
- Icon ⚡ đổi màu đỏ + nhấp nháy khi Auto Pilot đang chạy (kể cả khi panel đã thu nhỏ)
- UI mobile: panel co giãn theo màn hình (`min(280px, 100vw-20px)`), cuộn bên trong khi vượt chiều cao màn hình, nút to hơn cho ngón tay (min-height 38px), lưới A–D xuống 2 hàng trên màn hẹp
- Tooltip giải thích định dạng Pilot hiển thị phía dưới và wrap chữ, dễ đọc trên mobile
- `docs/firefox-mobile.md`: hướng dẫn cài đặt & sử dụng trên Firefox Android

## [15.3.0] — 2026-06-28

### Added
- Combined Cinematic Cyberpunk Dark Emerald UI into single overlay
- Auto Pilot system with loop review & auto submit
- MathJax / No-Reload File Sync
- Result Page Learn: extract correct answers from completed tests
- Đúng/Sai (True/False) support with pattern filling
- Tự luận (Essay) detection & answer extraction
- Composite Pilot input format: `time,percent,submit,formula`
- T/F scoring formula support: `equal`, `tapered`, or custom values

### Changed
- Refactored all functions into modular architecture
- Improved fuzzy matching algorithm (60% character overlap threshold)
- Enhanced question detection across multiple DOM layouts
- Better CSS animations and visual feedback
- Draggable UI with position persistence

### Fixed
- Multiple question selector fallback chain
- Essay native setter for React-controlled textareas
- Pilot pause/resume state management
- Info icon tooltip toggle behavior

## [14.0.0] — 2026-05-01

### Added
- Result page answer extraction
- Highlight correct answers on result page
- Quick Fill ABCD buttons
- Random answer mode

### Changed
- Simplified DB key structure

## [13.0.0] — 2026-04-10

### Added
- Initial Learn/Review system
- LocalStorage memory backend
- Keyboard shortcuts (Alt+L/R/P/S)
- Toggle visibility with backtick (`) key
