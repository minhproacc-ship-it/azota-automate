#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Áp dụng module AI Auto Answer vào 2 userscript của nhánh `ai-builtin`.

Chạy ở thư mục gốc của repo (CI dùng trong .github/workflows/apply-ai.yml):
    python3 scripts/apply_ai_builtin.py

- Idempotent: bỏ qua file đã áp (kiểm tra marker id="sk-ai-provider").
- Fail-fast: mọi marker phải khớp đúng 1 lần, khác đi là thoát lỗi ngay.
- Kết quả: nâng 2 userscript lên v15.4.0, thêm UI + logic AI Auto Answer
  (Gemini / Groq / OpenRouter / Custom OpenAI-compatible).
"""
import sys, io

MOBILE = "src/azota-god-mode-mobile.user.js"
DESKTOP = "src/azota-god-mode.user.js"

def read(p):
    with io.open(p, "r", encoding="utf-8") as f:
        return f.read()

def write(p, s):
    with io.open(p, "w", encoding="utf-8") as f:
        f.write(s)

def replace_once(text, old, new, label):
    n = text.count(old)
    if n != 1:
        print("FAIL [%s] marker xuất hiện %d lần (cần 1): %r" % (label, n, old[:80]))
        sys.exit(1)
    return text.replace(old, new, 1)

def replace_all(text, old, new, label, expect):
    n = text.count(old)
    if n != expect:
        print("FAIL [%s] marker xuất hiện %d lần (cần %d): %r" % (label, n, expect, old[:80]))
        sys.exit(1)
    return text.replace(old, new)

# ============ khối CSS chung ============
CSS_AI = """
        /* --- AI Auto Answer (ai-builtin) --- */
        select.sk-input {
            text-align: left; padding: 8px; cursor: pointer;
            appearance: none; -webkit-appearance: none;
        }
        #sk-ai-key, #sk-ai-model, #sk-ai-url { text-align: left; }
        .sk-ai-key-row { display: flex; gap: 6px; margin-bottom: 6px; align-items: stretch; }
        .sk-ai-key-row .sk-input { flex: 1; }
        .sk-ai-eye {
            width: 34px; min-width: 34px; border-radius: 8px;
            background: rgba(0, 255, 136, 0.06);
            border: 1px solid rgba(0, 255, 136, 0.3);
            color: #00ff88; font-size: 14px; line-height: 1;
            cursor: pointer; touch-action: manipulation;
            display: inline-flex; align-items: center; justify-content: center;
            transition: all 0.25s;
        }
        .sk-ai-eye:active { transform: scale(0.92); background: rgba(0, 255, 136, 0.18); }
        .sk-ai-note {
            font-size: 9px; color: rgba(0, 255, 136, 0.45);
            text-align: left; margin: 4px 0 2px; line-height: 1.45;
        }
"""

CSS_MARKER = "        #sk-status.sk-err { color: rgba(255, 68, 68, 0.8); }\n"

# ============ khối HTML chung ============
HTML_AI = """
        <span class="sk-section">AI Auto Answer</span>
        <div class="sk-row">
            <select id="sk-ai-provider" class="sk-input">
                <option value="gemini">Google Gemini (free)</option>
                <option value="groq">Groq (free)</option>
                <option value="openrouter">OpenRouter (free)</option>
                <option value="custom">Custom (OpenAI-compatible)</option>
            </select>
        </div>
        <div class="sk-ai-key-row">
            <input type="password" id="sk-ai-key" class="sk-input" placeholder="Dán API key AI free vào đây" autocomplete="off" spellcheck="false">
            <button type="button" class="sk-ai-eye" id="sk-ai-eye" title="Hiện/ẩn API key">👁</button>
        </div>
        <div class="sk-ai-key-row">
            <select id="sk-ai-model" class="sk-input"></select>
            <button type="button" class="sk-ai-eye" id="sk-ai-model-refresh" title="Tải danh sách model từ API theo key">⟳</button>
        </div>
        <div class="sk-row" id="sk-ai-url-row" style="display:none">
            <input type="text" id="sk-ai-url" class="sk-input" placeholder="Base URL (Custom): https://.../v1" autocomplete="off" autocapitalize="off" spellcheck="false">
        </div>
        <div class="sk-grid">
            <button class="sk-btn sk-btn-blue" id="aiTestBtn">🔌 TEST</button>
            <button class="sk-btn sk-btn-cyan" id="aiSaveBtn">💾 SAVE</button>
        </div>
        <div class="sk-row">
            <button class="sk-btn sk-btn-pilot" id="aiBtn">🤖 AI ANSWER</button>
        </div>
        <div class="sk-ai-note" id="sk-ai-note">Key free tại aistudio.google.com → Get API key</div>
"""

# ============ khối JS AI (chung) ============
JS_AI = """    // --- AI Auto Answer (phiên bản ai-builtin) ---
    // Dán API key AI free (Gemini / Groq / OpenRouter / Custom OpenAI-compatible)
    // vào ô "AI Auto Answer" → TEST kiểm tra key → 🤖 AI ANSWER để AI tự giải
    // và điền đáp án (trắc nghiệm / Đúng-Sai / tự luận).
    // Hướng dẫn lấy key free: docs/ai-builtin.md
    const AI_CFG_KEY = "skappa_ai_cfg";
    const AI_DEFAULT_MODELS = {
      gemini: "gemini-2.0-flash",
      groq: "openai/gpt-oss-120b",
      openrouter: "meta-llama/llama-3.3-70b-instruct:free",
      custom: "",
    };
    // Danh sách model dựng sẵn (hiện ngay khi chưa tải được danh sách từ API)
    const AI_STATIC_MODELS = {
      gemini: [
        "gemini-2.0-flash",
        "gemini-2.5-flash",
        "gemini-2.5-flash-lite",
        "gemini-2.5-pro",
      ],
      groq: [
        "openai/gpt-oss-120b",
        "openai/gpt-oss-20b",
        "qwen/qwen3-32b",
        "llama-3.3-70b-versatile",
        "llama-3.1-8b-instant",
        "moonshotai/kimi-k2-instruct",
      ],
      openrouter: [
        "meta-llama/llama-3.3-70b-instruct:free",
        "deepseek/deepseek-chat-v3-0324:free",
      ],
      custom: [],
    };
    // Model dự phòng cho lượt 3: nhẹ, ổn định, dùng khi câu còn sót sau 2 lượt
    const AI_FALLBACK_MODELS = {
      gemini: "gemini-2.5-flash",
      groq: "openai/gpt-oss-20b",
      openrouter: "meta-llama/llama-3.3-70b-instruct:free",
      custom: "",
    };

    // ---------- Model picker (dropdown, tự tải danh sách model theo key) ----------
    async function skFetchModels(cfg) {
      const provider = cfg.provider || "gemini";
      const key = (cfg.key || "").trim();
      try {
        if (provider === "groq") {
          if (!key) return [];
          const r = await fetch("https://api.groq.com/openai/v1/models", {
            method: "GET",
            headers: { Authorization: "Bearer " + key },
          });
          if (!r.ok) return [];
          const d = await r.json();
          return (d.data || []).map((m) => String(m.id || "")).sort();
        }
        if (provider === "openrouter") {
          const r = await fetch("https://openrouter.ai/api/v1/models", {
            method: "GET",
          });
          if (!r.ok) return [];
          const d = await r.json();
          return (d.data || [])
            .map((m) => String(m.id || ""))
            .filter((id) => /:free$/i.test(id))
            .sort();
        }
        if (provider === "gemini") {
          if (!key) return [];
          const r = await fetch(
            "https://generativelanguage.googleapis.com/v1beta/models?key=" +
              encodeURIComponent(key),
            { method: "GET" },
          );
          if (!r.ok) return [];
          const d = await r.json();
          return (d.models || [])
            .map((m) => String(m.name || "").replace(/^models\\//, ""))
            .filter(
              (n) =>
                /gemini/i.test(n) &&
                !/embedding|aqa|tts|image|audio|veo/i.test(n),
            );
        }
      } catch {
        /* ignore */
      }
      return [];
    }

    function skPopulateModels(models, keep) {
      const sel = document.getElementById("sk-ai-model");
      if (!sel) return;
      const provider =
        (document.getElementById("sk-ai-provider")?.value || "gemini").trim() ||
        "gemini";
      const def = AI_DEFAULT_MODELS[provider] || "";
      const list = (
        models && models.length ? models : AI_STATIC_MODELS[provider] || []
      ).slice();
      const current =
        keep !== undefined
          ? keep
          : sel.value && sel.value !== "__custom__"
            ? sel.value
            : "";
      sel.innerHTML = "";
      const optDef = document.createElement("option");
      optDef.value = "";
      optDef.textContent = def ? "(mặc định) " + def : "(mặc định)";
      sel.appendChild(optDef);
      if (current && current !== def && !list.includes(current)) {
        list.unshift(current);
      }
      list.forEach((m) => {
        const o = document.createElement("option");
        o.value = m;
        o.textContent = m;
        sel.appendChild(o);
      });
      const optCustom = document.createElement("option");
      optCustom.value = "__custom__";
      optCustom.textContent = "✏️ Nhập model khác...";
      sel.appendChild(optCustom);
      sel.value = current && list.includes(current) ? current : "";
    }

    function skBindModelSelect() {
      const sel = document.getElementById("sk-ai-model");
      if (!sel || sel.dataset.bound) return;
      sel.dataset.bound = "1";
      sel.addEventListener("change", () => {
        if (sel.value !== "__custom__") return;
        const m = (prompt("Nhập tên model (vd: qwen/qwen3-32b):", "") || "")
          .trim();
        if (m) {
          const o = document.createElement("option");
          o.value = m;
          o.textContent = m;
          sel.insertBefore(
            o,
            sel.querySelector('option[value="__custom__"]'),
          );
          sel.value = m;
        } else {
          sel.value = "";
        }
      });
    }

    async function skRefreshModelList(live) {
      let list = [];
      if (live) list = await skFetchModels(skReadAICfg(false));
      skPopulateModels(list);
    }

    function skReadAICfg(save) {
      const cfg = {
        provider:
          (document.getElementById("sk-ai-provider")?.value || "gemini").trim() ||
          "gemini",
        key: (document.getElementById("sk-ai-key")?.value || "").trim(),
        model: (() => {
          const v = (document.getElementById("sk-ai-model")?.value || "").trim();
          return v === "__custom__" ? "" : v;
        })(),
        url: (document.getElementById("sk-ai-url")?.value || "").trim(),
      };
      if (save) localStorage.setItem(AI_CFG_KEY, JSON.stringify(cfg));
      return cfg;
    }

    function skSyncAIUI() {
      const provider =
        document.getElementById("sk-ai-provider")?.value || "gemini";
      const urlRow = document.getElementById("sk-ai-url-row");
      const note = document.getElementById("sk-ai-note");
      const hints = {
        gemini: "Key free tại aistudio.google.com → Get API key · chọn model trong danh sách",
        groq: "Key free tại console.groq.com → API Keys · chọn model (gpt-oss-120b mạnh nhất) · 429 tự nghỉ & thử lại",
        openrouter: "Key free tại openrouter.ai/keys · chọn model có đuôi :free",
        custom: "Điền Base URL (vd https://api.openai.com/v1) + API key + chọn/nhập model",
      };
      // Nạp danh sách model tĩnh (không giữ lựa chọn cũ khi đổi provider)
      skPopulateModels(null, "");
      if (urlRow) urlRow.style.display = provider === "custom" ? "block" : "none";
      if (note) note.textContent = hints[provider] || "";
    }

    function skLoadAICfgToUI() {
      let cfg = {};
      try {
        cfg = JSON.parse(localStorage.getItem(AI_CFG_KEY) || "{}") || {};
      } catch {
        cfg = {};
      }
      const sel = document.getElementById("sk-ai-provider");
      if (
        sel &&
        cfg.provider &&
        [...sel.options].some((o) => o.value === cfg.provider)
      ) {
        sel.value = cfg.provider;
      }
      if (cfg.key) document.getElementById("sk-ai-key").value = cfg.key;
      if (cfg.url) document.getElementById("sk-ai-url").value = cfg.url;
      skSyncAIUI();
      // Chọn lại model đã lưu (nạp vào dropdown nếu danh sách chưa có)
      const modelSel = document.getElementById("sk-ai-model");
      if (modelSel && cfg.model) {
        if (![...modelSel.options].some((o) => o.value === cfg.model)) {
          const o = document.createElement("option");
          o.value = cfg.model;
          o.textContent = cfg.model;
          modelSel.insertBefore(
            o,
            modelSel.querySelector('option[value="__custom__"]'),
          );
        }
        modelSel.value = cfg.model;
      }
      skBindModelSelect();
      // Đã có key thì tải danh sách model trực tiếp từ API (chạy nền)
      if (cfg.key) skRefreshModelList(true);
    }

    // Gọi API AI (Gemini native hoặc OpenAI-compatible) — trả về text reply
    async function skAICall(prompt, cfg) {
      const provider = cfg.provider || "gemini";
      const apiKey = (cfg.key || "").trim();
      if (!apiKey) throw new Error("Chưa dán API key!");
      const model =
        (cfg.model || "").trim() ||
        AI_DEFAULT_MODELS[provider] ||
        "gpt-3.5-turbo";
      let url, headers, body;

      if (provider === "gemini") {
        url =
          "https://generativelanguage.googleapis.com/v1beta/models/" +
          encodeURIComponent(model) +
          ":generateContent?key=" +
          encodeURIComponent(apiKey);
        headers = { "Content-Type": "application/json" };
        body = JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] });
      } else {
        const bases = {
          groq: "https://api.groq.com/openai/v1",
          openrouter: "https://openrouter.ai/api/v1",
        };
        let base =
          provider === "custom"
            ? (cfg.url || "").trim().replace(/\\/+$/, "")
            : bases[provider];
        if (!base) throw new Error("Chưa nhập Base URL cho Custom!");
        url = base + "/chat/completions";
        headers = {
          "Content-Type": "application/json",
          Authorization: "Bearer " + apiKey,
        };
        // Model reasoning (qwen3, deepseek-r1, gpt-oss...) trả chuỗi suy luận
        // dài -> đốt output tokens -> 429 rất nhanh. reasoning_format "hidden"
        // (Groq) chỉ trả đáp án cuối, tiết kiệm OTPM.
        const payload = {
          model: model,
          temperature: 0,
          messages: [
            {
              role: "system",
              content:
                "Bạn là trợ lý giải bài thi tiếng Việt. Luôn trả về JSON thuần, không markdown, càng ngắn gọn càng tốt. Phải trả lời ĐỦ mọi câu được đưa vào, không bỏ câu nào.",
            },
            { role: "user", content: prompt },
          ],
        };
        if (
          provider === "groq" &&
          /qwen|deepseek|qwq|gpt-oss|distill|-r1/i.test(model)
        ) {
          payload.reasoning_format = "hidden";
        }
        body = JSON.stringify(payload);
      }

      let text = "";
      const MAX_RETRY = 3;
      let attempt = 0;
      let strippedReasoning = false;
      for (;;) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 90000);
        let res;
        try {
          res = await fetch(url, {
            method: "POST",
            headers,
            body,
            signal: ctrl.signal,
          });
        } finally {
          clearTimeout(timer);
        }
        if (res.ok) {
          const data = await res.json();
          if (provider === "gemini") {
            text = ((data.candidates || [])[0]?.content?.parts || [])
              .map((p) => p.text || "")
              .join("");
          } else {
            text = ((data.choices || [])[0]?.message?.content || "").trim();
          }
          break;
        }
        let detail = "";
        try {
          detail = (await res.text()).slice(0, 300);
        } catch {
          /* ignore */
        }
        // 429 rate limit -> nghỉ rồi thử lại (backoff 15s/30s/45s)
        if (res.status === 429 && attempt < MAX_RETRY) {
          attempt++;
          const ra = parseInt(res.headers.get("retry-after") || "0", 10);
          const wait = ra > 0 ? ra * 1000 : 15000 * attempt;
          console.warn(
            "[Azota AI] 429 rate limit — nghỉ " +
              Math.round(wait / 1000) +
              "s rồi thử lại (" +
              attempt +
              "/" +
              MAX_RETRY +
              ")",
          );
          await new Promise((r) => setTimeout(r, wait));
          continue;
        }
        // 400 do reasoning_format không được hỗ trợ -> bỏ param, thử lại 1 lần
        if (
          res.status === 400 &&
          !strippedReasoning &&
          /reasoning_format/i.test(detail)
        ) {
          strippedReasoning = true;
          try {
            const obj = JSON.parse(body);
            delete obj.reasoning_format;
            body = JSON.stringify(obj);
            console.warn(
              "[Azota AI] model không nhận reasoning_format — đã bỏ param",
            );
            continue;
          } catch {
            /* ignore */
          }
        }
        throw new Error(
          "HTTP " + res.status + (detail ? " — " + detail : ""),
        );
      }
      if (!text) throw new Error("AI trả về rỗng — kiểm tra key/model.");
      return text;
    }

    // Lấy văn bản đề (bỏ phần đáp án / nút bấm)
    function skAIQuestionText(q) {
      try {
        const clone = q.cloneNode(true);
        clone
          .querySelectorAll(
            ".item-answer, .answer-item, .answer, button, textarea, input, select, .keyText, .answer-label, script, style",
          )
          .forEach((el) => el.remove());
        return (clone.innerText || clone.textContent || "")
          .replace(/\\s+/g, " ")
          .trim()
          .slice(0, 1200);
      } catch {
        return "";
      }
    }

    // Thu thập câu hỏi trên trang để gửi AI
    function skCollectAIItems() {
      const items = [];
      const seen = new Set();
      getQuestions().forEach((q) => {
        const key = getQuestionKey(q);
        if (!key || seen.has(key)) return;
        seen.add(key);
        const type = detectQuestionType(q);
        const stem = skAIQuestionText(q);

        if (type === "truefalse") {
          const subs = [];
          q.querySelectorAll(".item-answer").forEach((sub) => {
            const part = getSubPart(sub);
            const target = sub.querySelector(".answer-content") || sub;
            let txt = "";
            try {
              const clone = target.cloneNode(true);
              clone
                .querySelectorAll("button, input, .font-medium")
                .forEach((el) => el.remove());
              txt = (clone.innerText || clone.textContent || "")
                .replace(/\\s+/g, " ")
                .trim();
            } catch {
              txt = "";
            }
            subs.push({
              part:
                part || "abcdefgh"[subs.length] || String(subs.length + 1),
              text: txt.slice(0, 600),
            });
          });
          items.push({ q, type, stem, subs });
          return;
        }

        if (type === "essay") {
          items.push({ q, type, stem });
          return;
        }

        // Trắc nghiệm: liệt kê các phương án a) b) c) d)
        let opts = [...q.querySelectorAll(".item-answer, .answer-item")];
        if (!opts.length) opts = [...q.querySelectorAll("li")];
        const options = opts.map((opt, i) => {
          const targetEl = opt.querySelector(".answer-content") || opt;
          const clone = targetEl.cloneNode(true);
          clone
            .querySelectorAll(".font-medium, .answer-label")
            .forEach((el) => el.remove());
          const raw = clone.innerText || clone.textContent || "";
          const txt = String(raw)
            .replace(/^\\s*[a-hA-H]\\s*[).:\\]-]\\s*/, "")
            .trim();
          const letter = (
            getSubPart(opt) ||
            "abcdefgh"[i] ||
            String(i + 1)
          ).toLowerCase();
          return { letter, text: txt.slice(0, 600) };
        });
        items.push({ q, type, stem, options });
      });
      return items;
    }

    // Prompt chuẩn: yêu cầu AI trả về mảng JSON thuần
    function skBuildAIPrompt(items) {
      const out = [];
      out.push("Giải các câu hỏi bài thi dưới đây (tiếng Việt).");
      out.push("QUY TẮC BẮT BUỘC:");
      out.push(
        "- Trả lời ĐỦ TẤT CẢ các câu hỏi bên dưới, không bỏ sót câu nào, giữ đúng số thứ tự.",
      );
      out.push(
        "- Không biết chắc thì vẫn phải chọn phương án có khả năng đúng nhất, tuyệt đối không bỏ trống.",
      );
      out.push(
        "- Chỉ dựa vào nội dung câu hỏi và các phương án; chọn chính xác chữ cái của phương án đúng.",
      );
      out.push(
        'Trả về CHÍNH XÁC một mảng JSON thuần túy (không markdown, không giải thích), mỗi phần tử theo 1 trong 3 dạng:',
      );
      out.push(
        '{"i":<số thứ tự câu>,"type":"multiple","answer":"<chữ cái phương án đúng, vd B>"}',
      );
      out.push(
        '{"i":<số thứ tự câu>,"type":"truefalse","answers":{"<ký hiệu ý>":"Đúng","<ý khác>":"Sai"}}',
      );
      out.push(
        '{"i":<số thứ tự câu>,"type":"essay","answer":"<đáp án ngắn gọn tiếng Việt, tối đa 4 câu>"}',
      );
      out.push("=== CÂU HỎI ===");
      items.forEach((it, idx) => {
        out.push("[" + (idx + 1) + "] " + (it.stem || "(đề trống)"));
        if (it.type === "multiple" && it.options.length) {
          out.push("Các phương án:");
          it.options.forEach((o) =>
            out.push("  " + o.letter + ") " + (o.text || "(trống)")),
          );
        }
        if (it.type === "truefalse" && it.subs.length) {
          out.push("Các ý cần chọn Đúng hoặc Sai:");
          it.subs.forEach((s) =>
            out.push("  " + s.part + ") " + (s.text || "(trống)")),
          );
        }
        if (it.type === "essay") out.push("(tự luận)");
      });
      return out.join("\\n");
    }

    // Tách JSON từ câu trả lời của AI (bỏ ```json```, lấy đoạn [ ... ])
    function skParseAIJSON(raw) {
      let txt = String(raw || "").trim();
      txt = txt.replace(/```json/gi, "").replace(/```/g, "").trim();
      const s = txt.indexOf("[");
      const e = txt.lastIndexOf("]");
      if (s !== -1 && e > s) txt = txt.slice(s, e + 1);
      return JSON.parse(txt);
    }

    // Điền đáp án AI vào câu hỏi trên trang
    function skApplyAIAnswer(item, ans) {
      const q = item.q;
      try {
        if (item.type === "truefalse") {
          const map = ans.answers || {};
          let done = 0;
          q.querySelectorAll(".item-answer").forEach((sub) => {
            const part = getSubPart(sub);
            if (!part) return;
            const val =
              map[part] ??
              map[part.toUpperCase()] ??
              map[part.toLowerCase()] ??
              "";
            const want = /đúng|true/i.test(String(val))
              ? "Đúng"
              : /sai|false/i.test(String(val))
                ? "Sai"
                : null;
            if (!want) return;
            sub.querySelectorAll("button").forEach((btn) => {
              if (btn.querySelector(".text-xs")?.textContent?.trim() === want) {
                if (!btn.classList.contains("selected-answer")) btn.click();
                done++;
              }
            });
          });
          return done > 0;
        }

        if (item.type === "essay") {
          const ta = q.querySelector("textarea");
          if (!ta || !ans.answer) return false;
          ta.value = String(ans.answer);
          ta.dispatchEvent(new Event("input", { bubbles: true }));
          ta.dispatchEvent(new Event("change", { bubbles: true }));
          return true;
        }

        // Trắc nghiệm: ưu tiên khớp chữ cái, fallback khớp nội dung
        let opts = [...q.querySelectorAll(".item-answer, .answer-item")];
        if (!opts.length) opts = [...q.querySelectorAll("li")];
        const letter = String(ans.answer || "")
          .trim()
          .toLowerCase()
          .replace(/[^a-h]/g, "");
        let target = null;
        if (letter) {
          target =
            opts.find((o) => (getSubPart(o) || "").toLowerCase() === letter) ||
            null;
          if (!target) {
            const idx = "abcdefgh".indexOf(letter);
            if (idx >= 0 && idx < opts.length) target = opts[idx];
          }
        }
        if (!target && ans.text) target = findBest(opts, String(ans.text));
        if (!target) return false;
        robustClick(target);
        target.style.backgroundColor = "rgba(0,255,136,0.25)";
        return true;
      } catch (e) {
        console.warn("skApplyAIAnswer error", e);
        return false;
      }
    }

    // TEST key nhanh
    window.skAITest = async function () {
      const cfg = skReadAICfg(true);
      updateStatus("AI testing...");
      try {
        const reply = await skAICall('Trả lời đúng một từ: "OK"', cfg);
        updateStatus("AI OK ✓ " + String(reply).slice(0, 40));
        skRefreshModelList(true); // tải danh sách model theo key (chạy nền)
      } catch (e) {
        updateStatus("AI LỖI: " + String(e.message || e).slice(0, 120));
      }
    };

    // AI ANSWER: thu thập đề → gọi AI theo lô 5 câu → điền đáp án
    window.skAIAnswer = async function () {
      if (isResultPage()) {
        updateStatus("AI: không chạy ở trang kết quả!");
        return;
      }
      if (window._skAIBusy) {
        updateStatus("AI đang chạy...");
        return;
      }
      const cfg = skReadAICfg(true);
      if (!cfg.key) {
        updateStatus("Chưa dán API key AI (ô AI Auto Answer)!");
        return;
      }
      const items = skCollectAIItems();
      if (!items.length) {
        updateStatus("Không tìm thấy câu hỏi nào!");
        return;
      }

      const btn = document.getElementById("aiBtn");
      const oldText = btn.innerText;
      window._skAIBusy = true;
      btn.innerText = "■ AI...";
      btn.classList.add("active");

      // Batch nhỏ + nghỉ giữa các lượt gọi để tránh 429 (Groq free ~30 req/phút,
      // output tokens/phút giới hạn theo model). 429 đã tự retry trong skAICall.
      const BATCH = 5;
      const BATCH_GAP_MS = 4000;
      const RETRY_BATCH = 3;
      const RETRY_GAP_MS = 6000;
      let done = 0;

      // Giải 1 lô câu → điền đáp án → trả về các câu CHƯA được điền
      async function skSolveBatch(batch, cfgUse) {
        let answers = [];
        try {
          const reply = await skAICall(skBuildAIPrompt(batch), cfgUse);
          answers = skParseAIJSON(reply);
          if (!Array.isArray(answers))
            throw new Error("AI không trả về mảng JSON");
        } catch (e) {
          console.warn("skAIAnswer batch error", e);
          updateStatus("AI lỗi: " + String(e.message || e).slice(0, 90));
          await new Promise((r) => setTimeout(r, 5000));
          return batch.slice();
        }
        const missed = batch.slice();
        answers.forEach((ans) => {
          const idx = (parseInt(ans && ans.i, 10) || 0) - 1;
          const item = batch[idx];
          if (!item) return;
          let ok = false;
          try {
            ok = skApplyAIAnswer(item, ans);
          } catch (e) {
            console.warn("apply error", e);
          }
          if (ok) {
            done++;
            const pos = missed.indexOf(item);
            if (pos !== -1) missed.splice(pos, 1);
          }
        });
        return missed;
      }

      // Chạy 1 lượt qua danh sách câu (lô `size` câu, nghỉ `gap` giữa các lô)
      async function skRunPass(list, cfgUse, size, gap, label) {
        const missedAll = [];
        for (let i = 0; i < list.length; i += size) {
          const slice = list.slice(i, i + size);
          updateStatus(
            label +
              " " +
              Math.min(i + size, list.length) +
              "/" +
              list.length +
              " câu · đã điền " +
              done +
              "/" +
              items.length,
          );
          const missed = await skSolveBatch(slice, cfgUse);
          missedAll.push(...missed);
          // Nghỉ giữa các batch để không dồn rate limit
          if (i + size < list.length) {
            await new Promise((r) => setTimeout(r, gap));
          }
        }
        return missedAll;
      }

      try {
        // Lượt 1: model người dùng chọn — lô 5 câu
        let pending = await skRunPass(items, cfg, BATCH, BATCH_GAP_MS, "AI đang giải");
        // Lượt 2: thử lại các câu lỗi / bị bỏ sót — lô 3 câu, nghỉ lâu hơn
        if (pending.length) {
          pending = await skRunPass(
            pending,
            cfg,
            RETRY_BATCH,
            RETRY_GAP_MS,
            "AI thử lại",
          );
        }
        // Lượt 3: model dự phòng (nhẹ, ổn định) cho các câu còn sót
        const fb = AI_FALLBACK_MODELS[cfg.provider] || "";
        const using =
          (cfg.model || "").trim() || AI_DEFAULT_MODELS[cfg.provider];
        if (pending.length && fb && fb !== using) {
          pending = await skRunPass(
            pending,
            Object.assign({}, cfg, { model: fb }),
            RETRY_BATCH,
            RETRY_GAP_MS,
            "AI dự phòng",
          );
        }
        const failed = pending.length;
        updateStatus(
          "AI hoàn tất: " +
            done +
            "/" +
            items.length +
            " câu được điền" +
            (failed ? " · " + failed + " lỗi" : "") +
            " · nên soi lại trước khi nộp!",
        );
      } finally {
        window._skAIBusy = false;
        btn.innerText = oldText;
        btn.classList.remove("active");
      }
    };

"""

JS_MARKER = "    // --- 6. Tiện ích & Event Binding ---\n"

# ============ khối bindings chung ============
JS_BIND = """    // --- AI Auto Answer: nạp config + gắn sự kiện ---
    skLoadAICfgToUI();
    document.getElementById("sk-ai-provider").onchange = skSyncAIUI;
    const skModelRefreshBtn = document.getElementById("sk-ai-model-refresh");
    if (skModelRefreshBtn) {
      skModelRefreshBtn.onclick = async (e) => {
        const b = e.currentTarget;
        b.textContent = "⏳";
        await skRefreshModelList(true);
        b.textContent = "⟳";
        updateStatus("Đã tải danh sách model từ API!");
      };
    }
    document.getElementById("aiSaveBtn").onclick = () => {
      skReadAICfg(true);
      updateStatus("AI config đã lưu!");
    };
    document.getElementById("aiTestBtn").onclick = () => window.skAITest();
    document.getElementById("aiBtn").onclick = () => window.skAIAnswer();
    document.getElementById("sk-ai-eye").onclick = (e) => {
      const input = document.getElementById("sk-ai-key");
      input.type = input.type === "password" ? "text" : "password";
      e.currentTarget.textContent = input.type === "password" ? "👁" : "🙈";
    };

"""

BIND_MARKER = "    // --- Info icon click-to-toggle ---\n"

# ============ phím tắt Alt+A (chung) ============
KEY_OLD = """          case "s":
            e.preventDefault();
            window.skSubmit();
            break;
"""
KEY_NEW = """          case "s":
            e.preventDefault();
            window.skSubmit();
            break;
          case "a":
            e.preventDefault();
            window.skAIAnswer();
            break;
"""
KEY_COMMENT_OLD = "      // Alt+L = Learn, Alt+R = Review, Alt+P = Pilot, Alt+S = Submit\n"
KEY_COMMENT_NEW = "      // Alt+L = Learn, Alt+R = Review, Alt+P = Pilot, Alt+S = Submit, Alt+A = AI Answer\n"

def patch(path, html_status_marker, header_desc_old, header_desc_new, version_old, version_new, ver_str_old, ver_str_new):
    t = read(path)
    if 'id="sk-ai-provider"' in t:
        print("SKIP (đã áp AI Auto Answer):", path)
        return

    # 1. header @version
    t = replace_once(t, "// @version      " + version_old + "\n", "// @version      " + version_new + "\n", "version")

    # 2. header @description
    t = replace_once(t, header_desc_old, header_desc_new, "description")

    # 3. CSS
    t = replace_once(t, CSS_MARKER, CSS_MARKER + CSS_AI, "css")

    # 4. menu HTML
    t = replace_once(t, html_status_marker, HTML_AI + html_status_marker, "html")

    # 5. JS module
    t = replace_once(t, JS_MARKER, JS_AI + JS_MARKER, "js-module")

    # 6. bindings
    t = replace_once(t, BIND_MARKER, JS_BIND + BIND_MARKER, "bindings")

    # 7. phím tắt Alt+A
    t = replace_all(t, KEY_OLD, KEY_NEW, "key-a", 1)
    t = replace_once(t, KEY_COMMENT_OLD, KEY_COMMENT_NEW, "key-comment")

    # 8. chuỗi version hiển thị (2 chỗ: menu + detectAndAdapt)
    t = replace_all(t, ver_str_old, ver_str_new, "ver-str", 2)

    write(path, t)
    print("OK patched:", path)

# ---------- MOBILE ----------
patch(
    MOBILE,
    '        <div id="sk-status">■</div>\n',
    "// @description  Bản cho điện thoại (Firefox Android + Tampermonkey): floating icon ⚡ mở giao diện, nút thu nhỏ về icon, kéo-thả cảm ứng + đầy đủ tính năng God Mode (Auto Pilot, Memory, Quick Fill, Đúng/Sai, Tự luận)\n",
    "// @description  Bản cho điện thoại (Firefox Android + Tampermonkey): floating icon ⚡ mở giao diện, nút thu nhỏ về icon, kéo-thả cảm ứng + đầy đủ tính năng God Mode (Auto Pilot, Memory, Quick Fill, Đúng/Sai, Tự luận) + AI Auto Answer (dán API key AI free để AI tự giải: Gemini/Groq/OpenRouter/Custom)\n",
    "15.3.1",
    "15.4.0",
    "v15.3.1",
    "v15.4.0",
)

# ---------- DESKTOP ----------
patch(
    DESKTOP,
    '        <div id="sk-status">■ Hidden · \\` show</div>\n',
    "// @description  Hợp nhất: Cinematic UI + Auto Pilot (Loop Review & Auto Submit) + MathJax/No-Reload File Sync + Full Utilities + Result Page Learn + Đúng/Sai + Tự luận\n",
    "// @description  Hợp nhất: Cinematic UI + Auto Pilot (Loop Review & Auto Submit) + MathJax/No-Reload File Sync + Full Utilities + Result Page Learn + Đúng/Sai + Tự luận + AI Auto Answer (dán API key AI free: Gemini/Groq/OpenRouter/Custom)\n",
    "15.3",
    "15.4.0",
    "v15.3",
    "v15.4.0",
)

print("DONE")
