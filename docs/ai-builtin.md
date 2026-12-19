# AI Auto Answer — nhánh `ai-builtin`

> Nhánh `ai-builtin` = toàn bộ tính năng của nhánh `firefox-mobile` (v15.3.1) **+ module AI Auto Answer**: dán API key của một dịch vụ AI miễn phí vào panel, bấm **🤖 AI ANSWER** và AI sẽ tự đọc đề trên trang, giải và điền đáp án.

Có 2 cách cài (chi tiết mục 4):

- **Cách A — Standalone (cài là chạy ngay):** `src/azota-ai-auto-answer.user.js` — script AI riêng, có panel 🤖 nổi độc lập, **không cần God Mode**. Cài kèm God Mode v15.4+ cũng không xung đột (Alt+A nhường cho God Mode, standalone tự dùng lại key đã lưu nếu có).
- **Cách B — Nhúng trong God Mode (v15.4.0):** module AI áp vào panel ⚡SKAPPA của 2 userscript gốc bằng `scripts/apply_ai_builtin.py` (idempotent, fail-fast) — xem mục 4b để kích hoạt.

---

## 1. Tính năng làm được gì

| Dạng câu hỏi | Hành vi của AI |
| --- | --- |
| Trắc nghiệm (A/B/C/D) | AI đọc đề + các phương án → chọn đúng phương án (bấm vào option, highlight xanh như REVIEW) |
| Đúng / Sai (nhiều ý a, b, c, d) | AI xác định từng ý là Đúng hay Sai rồi bấm nút tương ứng |
| Tự luận | AI viết câu trả lời ngắn gọn (≤ 4 câu) và điền vào ô trả lời |

- Gửi đề theo **từng lô 8 câu** → nhìn được tiến trình `AI đang giải 5/24 câu...` trên status bar.
- Có nút **🔌 TEST** để kiểm tra key/model trước khi dùng thật.
- Config (provider + key + model + URL) lưu vào `localStorage` theo origin `azota.vn` — lần sau vào trang không cần dán lại (standalone dùng khóa `azota_ai_cfg`, bản nhúng dùng `skappa_ai_cfg`; standalone tự nạp lại key từ God Mode nếu có).
- Phím tắt **Alt+A** (bàn phím vật lý/Bluetooth) ≡ nút 🤖 AI ANSWER. Standalone: thêm **Alt+Q** ẩn/hiện panel 🤖, nút ✕ thu panel về badge 🤖 góc phải dưới, kéo-thả được (chuột + cảm ứng).
- Không chạy ở trang kết quả (`answer-test`) — chỉ chạy ở trang đang làm bài.

## 2. Lấy API key AI free (chọn 1 trong các cách)

### Google Gemini (khuyên dùng — free lớn, chất lượng tốt)
1. Vào **https://aistudio.google.com** → đăng nhập Google.
2. Bấm **Get API key** → **Create API key** → copy key (dạng `AIza...`).
3. Trong panel: chọn provider **Google Gemini (free)**, dán key vào ô *Dán API key AI free vào đây*.
- Model mặc định: `gemini-2.0-flash` (free tier). Muốn đổi model thì điền ô Model (vd `gemini-2.5-flash`, `gemini-2.0-flash-lite`).

### Groq (free, tốc độ rất nhanh)
1. Vào **https://console.groq.com** → đăng ký/đăng nhập.
2. **API Keys** → **Create API Key** → copy key (dạng `gsk_...`).
3. Provider: **Groq (free)** + dán key.
- Model mặc định: `llama-3.1-8b-instant`. Một số model khác: `llama-3.3-70b-versatile`, `qwen/qwen3-32b`...

### OpenRouter (free models)
1. Vào **https://openrouter.ai** → đăng ký → **https://openrouter.ai/keys** tạo key.
2. Provider: **OpenRouter (free)** + dán key + điền model có đuôi `:free`.
- Model mặc định: `meta-llama/llama-3.3-70b-instruct:free`. Model free khác: `deepseek/deepseek-chat-v3-0324:free`, `google/gemini-2.0-flash-exp:free`...

### Custom (mọi endpoint tương thích OpenAI)
- Provider: **Custom (OpenAI-compatible)** → điền thêm **Base URL** (vd `https://api.openai.com/v1`, `http://localhost:1234/v1` cho LM Studio/Ollama...) + key + model.
- Dùng được với OpenAI, Together, Mistral, DeepSeek, host local...

## 3. Cách dùng

1. Vào trang làm bài trên azota.vn, mở panel:
   - **Standalone:** panel 🤖 AZOTA AI tự hiện ở góc phải dưới (ẩn đi bằng ✕, mở lại bằng nút 🤖).
   - **Bản nhúng God Mode:** mở panel ⚡ bằng phím \`, kéo xuống mục **AI Auto Answer**.
2. Chọn provider trong dropdown, dán API key vào ô (bấm 👁 nếu muốn xem lại key đã dán), (tùy chọn) điền Model; với Custom điền Base URL.
3. Bấm **🔌 TEST** — status hiện `AI OK ✓` là key sống.
4. Bấm **💾 SAVE** (key được lưu, lần sau tự nạp lại) rồi bấm **🤖 AI ANSWER**.
5. Theo dõi status bar: `AI xong 8/24 câu · 8 điền · 0 lỗi`.
6. **Soi lại đáp án trước khi nộp** — AI có thể sai, đặc biệt câu toán hình vẽ/công thức phức tạp.

## 4. Cài đặt

### Cách A — Standalone (khuyên dùng, chạy ngay)

1. Cài Tampermonkey (Android: Firefox + Tampermonkey; desktop: extension bình thường).
2. Mở link raw và cài:
   `https://raw.githubusercontent.com/minhproacc-ship-it/azota-automate/ai-builtin/src/azota-ai-auto-answer.user.js`
3. Vào azota.vn → panel 🤖 hiện ở góc phải dưới → làm mục 3.

### 4b. Cách B — Nhúng module AI vào 2 userscript God Mode (v15.4.0)

Patch `scripts/apply_ai_builtin.py` đã có sẵn trên nhánh (idempotent — chạy lại sẽ tự SKIP). Chọn 1 trong 2:

- **Chạy local rồi commit:** tại thư mục gốc repo, chạy `python3 scripts/apply_ai_builtin.py` → 2 file trong `src/` lên v15.4.0 (thêm mục AI Auto Answer trong panel ⚡) → commit & push.
- **CI tự động:** tạo file `.github/workflows/apply-ai.yml` trên nhánh `ai-builtin` (GitHub web UI → Add file → Create new file) với nội dung ở Phụ lục cuối trang → workflow sẽ chạy patch script và commit bằng `github-actions[bot]`.

Sau khi áp patch, cài script gốc:
- Mobile: `https://raw.githubusercontent.com/minhproacc-ship-it/azota-automate/ai-builtin/src/azota-god-mode-mobile.user.js`
- Desktop: `https://raw.githubusercontent.com/minhproacc-ship-it/azota-automate/ai-builtin/src/azota-god-mode.user.js`

## 5. Notes & khắc phục sự cố

| Hiện tượng | Nguyên nhân / cách xử lý |
| --- | --- |
| `HTTP 400/403 — API key not valid` | Key sai/hết hạn → tạo lại key, dán lại, bấm TEST |
| `HTTP 429` | Vượt rate limit free tier → chờ 1 phút rồi bấm AI ANSWER tiếp |
| `AI không trả về mảng JSON` | Model yếu — đổi model mạnh hơn (vd Gemini, hoặc llama-3.3-70b) |
| `AI trả về rỗng` | Sai tên model → kiểm tra ô Model, hoặc để trống dùng mặc định |
| `Không tìm thấy câu hỏi nào` | Không ở trang làm bài / trang chưa tải xong đề / chưa cuộn hết trang (lazy-load) |
| Câu toán nhiều công thức | innerText của đề có thể mất định dạng MathJax → AI dễ hiểu sai, nên tự kiểm tra lại |
| CORS khi dùng Custom | Endpoint của bạn phải cho phép CORS từ `azota.vn` (các provider Gemini/Groq/OpenRouter đều đã cho phép) |
| Cài cả Standalone + God Mode v15.4+ | Không xung đột: panel riêng biệt, Alt+A do God Mode xử lý; standalone tự đọc lại key đã lưu của God Mode |

**Bảo mật:** API key lưu trong `localStorage` của origin `azota.vn` trên máy bạn, không gửi đi đâu khác ngoài provider bạn chọn. Tuy nhiên đừng dùng key quan trọng/nạp tiền — cứ dùng key free.

**Đáp án AI không lưu vào Memory DB** — để không đục dữ liệu đã học; nếu muốn lưu, bấm 🧠 LEARN sau khi AI điền xong (tính năng LEARN gốc vẫn hoạt động như cũ).

---

## Phụ lục — `.github/workflows/apply-ai.yml` (dùng cho cách 4b CI)

```yaml
name: Apply AI Auto Answer

on:
  workflow_dispatch:
  push:
    branches: [ai-builtin]
    paths:
      - "scripts/apply_ai_builtin.py"
      - ".github/workflows/apply-ai.yml"

permissions:
  contents: write

concurrency:
  group: apply-ai-builtin
  cancel-in-progress: false

jobs:
  apply:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout nhánh ai-builtin
        uses: actions/checkout@v4
        with:
          ref: ai-builtin

      - name: Chạy patch script (idempotent, fail-fast)
        run: python3 scripts/apply_ai_builtin.py

      - name: Commit & push nếu có thay đổi
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add src/
          if [ -n "$(git status --porcelain)" ]; then
            git commit -m "feat(ai): áp module AI Auto Answer (UI API key + logic, v15.4.0) vào 2 userscript [apply-ai.yml]"
            git push origin ai-builtin
          else
            echo "Không có thay đổi — bỏ qua commit."
          fi
```
