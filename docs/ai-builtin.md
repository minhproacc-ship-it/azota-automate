# AI Auto Answer — nhánh `ai-builtin`

> Nhánh `ai-builtin` = toàn bộ tính năng của nhánh `firefox-mobile` (v15.3.1) **+ module AI Auto Answer**: dán API key của một dịch vụ AI miễn phí vào panel SKAPPA, bấm **🤖 AI ANSWER** và AI sẽ tự đọc đề trên trang, giải và điền đáp án.

Tính năng hoạt động trên cả 2 userscript của nhánh:

- `src/azota-god-mode-mobile.user.js` (Firefox Android + Tampermonkey)
- `src/azota-god-mode.user.js` (desktop)

---

## 1. Tính năng làm được gì

| Dạng câu hỏi | Hành vi của AI |
| --- | --- |
| Trắc nghiệm (A/B/C/D) | AI đọc đề + các phương án → chọn đúng phương án (bấm vào option, highlight xanh như REVIEW) |
| Đúng / Sai (nhiều ý a, b, c, d) | AI xác định từng ý là Đúng hay Sai rồi bấm nút tương ứng |
| Tự luận | AI viết câu trả lời ngắn gọn (≤ 4 câu) và điền vào ô trả lời |

- Gửi đề theo **từng lô 8 câu** → nhìn được tiến trình `AI đang giải 5/24 câu...` trên status bar.
- Có nút **🔌 TEST** để kiểm tra key/model trước khi dùng thật.
- Config (provider + key + model + URL) lưu vào `localStorage` (`skappa_ai_cfg`) theo origin `azota.vn` — lần sau vào trang không cần dán lại.
- Phím tắt **Alt+A** (bàn phím vật lý/Bluetooth) ≡ nút 🤖 AI ANSWER.
- Không chạy ở trang kết quả (`answer-test`) — chỉ chạy ở trang đang làm bài.

## 2. Lấy API key AI free (chọn 1 trong các cách)

### Google Gemini (khuyên dùng — free lớn, chất lượng tốt)
1. Vào **https://aistudio.google.com** → đăng nhập Google.
2. Bấm **Get API key** → **Create API key** → copy key (dạng `AIza...`).
3. Trong panel SKAPPA: chọn provider **Google Gemini (free)**, dán key vào ô *Dán API key AI free vào đây*.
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

1. Vào trang làm bài trên azota.vn, mở panel ⚡.
2. Kéo xuống mục **AI Auto Answer**:
   - Chọn provider trong dropdown.
   - Dán API key vào ô (bấm 👁 nếu muốn xem lại key đã dán).
   - (Tùy chọn) điền Model; với Custom điền Base URL.
3. Bấm **🔌 TEST** — status hiện `AI OK ✓` là key sống.
4. Bấm **💾 SAVE** (key được lưu, lần sau tự nạp lại) rồi bấm **🤖 AI ANSWER**.
5. Theo dõi status bar: `AI xong 8/24 câu · 8 điền · 0 lỗi`.
6. **Soi lại đáp án trước khi nộp** — AI có thể sai, đặc biệt câu toán hình vẽ/công thức phức tạp.

## 4. Cài đặt userscript từ nhánh ai-builtin

1. Cài Tampermonkey (Android: dùng Firefox + Tampermonkey; desktop: extension bình thường).
2. Mở raw script và cài:
   - Mobile: `https://raw.githubusercontent.com/minhproacc-ship-it/azota-automate/ai-builtin/src/azota-god-mode-mobile.user.js`
   - Desktop: `https://raw.githubusercontent.com/minhproacc-ship-it/azota-automate/ai-builtin/src/azota-god-mode.user.js`
3. Vào azota.vn, mở panel ⚡ → làm mục 3 ở trên.

## 5. Notes & khắc phục sự cố

| Hiện tượng | Nguyên nhân / cách xử lý |
| --- | --- |
| `HTTP 400/403 — API key not valid` | Key sai/hết hạn → tạo lại key, dán lại, bấm TEST |
| `HTTP 429` | Vượt rate limit free tier → chờ 1 phút rồi bấm AI ANSWER tiếp |
| `AI không trả về mảng JSON` | Model yếu — đổi model mạnh hơn (vd Gemini, hoặc llama-3.3-70b) |
| `AI trả về rỗng` | Sai tên model → kiểm tra ô Model, hoặc để trống dùng mặc định |
| `Không tìm thấy câu hỏi nào` | Không ở trang làm bài / trang chưa tải xong đề |
| Câu toán nhiều công thức | innerText của đề có thể mất định dạng MathJax → AI dễ hiểu sai, nên tự kiểm tra lại |
| CORS khi dùng Custom | Endpoint của bạn phải cho phép CORS từ `azota.vn` (các provider Gemini/Groq/OpenRouter đều đã cho phép) |

**Bảo mật:** API key lưu trong `localStorage` của origin `azota.vn` trên máy bạn, không gửi đi đâu khác ngoài provider bạn chọn. Tuy nhiên đừng dùng key quan trọng/nạp tiền — cứ dùng key free.

**Đáp án AI không lưu vào Memory DB** — để không đục dữ liệu đã học; nếu muốn lưu, bấm 🧠 LEARN sau khi AI điền xong (tính năng LEARN gốc vẫn hoạt động như cũ).
