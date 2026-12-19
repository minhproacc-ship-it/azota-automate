// ==UserScript==
// @name         Azota AI Auto Answer
// @namespace    https://github.com/minhproacc-ship-it/azota-automate
// @run-at       document-end
// @version      1.2.0
// @description  AI tự giải bài thi azota.vn: dán API key AI free (Gemini / Groq / OpenRouter / Custom), CHỌN MODEL trong dropdown (tự tải danh sách model theo key) → AI đọc đề, giải và điền đáp án (trắc nghiệm / Đúng-Sai / tự luận). Câu lỗi tự thử lại + model dự phòng. Cài riêng lẻ được, không cần God Mode.
// @author       Skappa & Nexus Agent
// @match        *://*.azota.vn/*
// @grant        none
// ==/UserScript==

(function () {
  "use strict";

  // ==========================================================
  // AI Auto Answer (standalone) — nhánh ai-builtin
  // Dán API key AI free (Gemini / Groq / OpenRouter / Custom
  // OpenAI-compatible) vào panel 🤖 → chọn model trong dropdown (tự tải
  // danh sách model theo key) → 🔌 TEST kiểm tra key → 🤖 AI ANSWER để AI
  // tự giải và điền đáp án; câu lỗi/bị bỏ sót sẽ được thử lại và đổi sang
  // model dự phòng nếu cần.
  // Hướng dẫn lấy key free: docs/ai-builtin.md
  // Dùng được độc lập; cài kèm God Mode v15.4+ cũng không xung đột.
  // ==========================================================

  const CFG_KEY = "azota_ai_cfg";
  const DEFAULT_MODELS = {
    gemini: "gemini-2.0-flash",
    groq: "openai/gpt-oss-120b",
    openrouter: "meta-llama/llama-3.3-70b-instruct:free",
    custom: "",
  };
  // Danh sách model dựng sẵn (hiện ngay khi chưa tải được danh sách trực tiếp từ API)
  const STATIC_MODELS = {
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
  const FALLBACK_MODELS = {
    gemini: "gemini-2.5-flash",
    groq: "openai/gpt-oss-20b",
    openrouter: "meta-llama/llama-3.3-70b-instruct:free",
    custom: "",
  };

  // ---------- 1. CSS ----------
  const style = document.createElement("style");
  style.innerHTML = `
      #azota-ai-panel {
          position: fixed; z-index: 10002;
          bottom: 76px; right: 16px;
          background: rgba(8, 12, 10, 0.94);
          border: 1.5px solid rgba(0, 255, 136, 0.35);
          padding: 12px; border-radius: 14px; color: #00ff88;
          font-family: 'Consolas', 'Fira Code', 'SF Mono', monospace;
          box-shadow: 0 0 40px rgba(0, 255, 136, 0.07),
                      inset 0 0 30px rgba(0, 255, 136, 0.02);
          width: 240px; text-align: center; cursor: default;
          backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
          transition: border-color 0.4s;
          user-select: none;
      }
      #azota-ai-panel.aai-running {
          border-color: rgba(255, 51, 102, 0.5);
          animation: aai-pulse 1.5s ease-in-out infinite;
      }
      @keyframes aai-pulse {
          0%, 100% { box-shadow: 0 0 8px rgba(255, 51, 102, 0.1); }
          50% { box-shadow: 0 0 26px rgba(255, 51, 102, 0.25); }
      }
      .aai-title {
          font-size: 12px; font-weight: 700;
          margin-bottom: 10px; padding-bottom: 8px;
          cursor: move; letter-spacing: 2px;
          border-bottom: 1px solid rgba(0, 255, 136, 0.1);
          display: flex; justify-content: space-between; align-items: center;
          text-shadow: 0 0 20px rgba(0, 255, 136, 0.3);
      }
      .aai-title .aai-ver {
          font-size: 9px; opacity: 0.35; letter-spacing: 1px; font-weight: 400;
      }
      .aai-hide {
          background: none; border: none; color: rgba(0, 255, 136, 0.5);
          font-size: 12px; cursor: pointer; padding: 0 2px; line-height: 1;
          font-family: inherit;
      }
      .aai-hide:hover { color: #00ff88; }
      .aai-section {
          font-size: 8px; color: rgba(0, 255, 136, 0.4);
          text-transform: uppercase; letter-spacing: 1.5px;
          display: block; text-align: left; margin: 9px 0 4px; font-weight: 600;
      }
      .aai-row { display: flex; gap: 5px; margin-bottom: 5px; }
      .aai-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; margin-bottom: 5px; }
      .aai-row .aai-input { flex: 1; min-width: 0; }
      #azota-ai-panel .aai-input {
          box-sizing: border-box; width: 100%; padding: 6px 8px;
          background: rgba(0, 255, 136, 0.04);
          border: 1px solid rgba(0, 255, 136, 0.15);
          color: #fff; text-align: center; border-radius: 8px;
          font-size: 10px; outline: none; font-family: inherit;
          transition: border-color 0.25s;
      }
      #azota-ai-panel .aai-input:focus { border-color: rgba(0, 255, 136, 0.5); }
      #azota-ai-panel select.aai-input {
          text-align: left; padding: 8px; cursor: pointer;
          appearance: none; -webkit-appearance: none;
      }
      #aai-key, #aai-model, #aai-url { text-align: left; }
      .aai-eye {
          width: 32px; min-width: 32px; border-radius: 8px;
          background: rgba(0, 255, 136, 0.06);
          border: 1px solid rgba(0, 255, 136, 0.3);
          color: #00ff88; font-size: 13px; line-height: 1;
          cursor: pointer; touch-action: manipulation;
          display: inline-flex; align-items: center; justify-content: center;
      }
      .aai-eye:active { transform: scale(0.92); background: rgba(0, 255, 136, 0.18); }
      .aai-btn {
          width: 100%; padding: 7px 4px;
          background: rgba(0, 255, 136, 0.04);
          border: 1px solid rgba(0, 255, 136, 0.25);
          color: #00ff88; cursor: pointer;
          font-size: 9.5px; font-weight: 600;
          border-radius: 8px; letter-spacing: 0.3px;
          font-family: inherit;
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
      }
      .aai-btn:hover {
          background: rgba(0, 255, 136, 0.12);
          border-color: rgba(0, 255, 136, 0.6);
          box-shadow: 0 0 18px rgba(0, 255, 136, 0.12);
      }
      .aai-btn:active { transform: scale(0.95); }
      .aai-btn-blue { border-color: rgba(0, 170, 255, 0.3); color: #44bbff; background: rgba(0, 170, 255, 0.03); }
      .aai-btn-blue:hover { background: rgba(0, 170, 255, 0.15); border-color: rgba(0, 170, 255, 0.6); box-shadow: 0 0 18px rgba(0, 170, 255, 0.12); }
      .aai-btn-cyan { border-color: rgba(0, 204, 255, 0.3); color: #44ddff; background: rgba(0, 204, 255, 0.03); }
      .aai-btn-cyan:hover { background: rgba(0, 204, 255, 0.15); border-color: rgba(0, 204, 255, 0.6); box-shadow: 0 0 18px rgba(0, 204, 255, 0.12); }
      .aai-run {
          padding: 9px 4px; background: rgba(0, 255, 136, 0.08);
          border: 1.5px solid rgba(0, 255, 136, 0.4);
          font-size: 10px; letter-spacing: 1px;
      }
      .aai-run:hover { background: rgba(0, 255, 136, 0.2); }
      .aai-note {
          font-size: 9px; color: rgba(0, 255, 136, 0.45);
          text-align: left; margin: 4px 0 2px; line-height: 1.45;
      }
      #aai-status {
          font-size: 8.5px; color: rgba(0, 255, 136, 0.5);
          margin-top: 9px; padding-top: 7px;
          border-top: 1px solid rgba(0, 255, 136, 0.07);
          letter-spacing: 0.5px; text-align: left;
          transition: color 0.3s;
      }
      #aai-status.aai-ok { color: rgba(0, 255, 136, 0.8); }
      #aai-status.aai-err { color: rgba(255, 68, 68, 0.8); }
      #azota-ai-badge {
          position: fixed; z-index: 10002;
          bottom: 16px; right: 16px;
          width: 44px; height: 44px; border-radius: 50%;
          background: rgba(8, 12, 10, 0.92);
          border: 1.5px solid rgba(0, 255, 136, 0.45);
          color: #00ff88; font-size: 20px; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          box-shadow: 0 0 24px rgba(0, 255, 136, 0.15);
          touch-action: manipulation;
      }
      .aai-hidden { display: none !important; }
  `;
  document.head.appendChild(style);

  // ---------- 2. Panel + badge ----------
  const panel = document.createElement("div");
  panel.id = "azota-ai-panel";
  panel.innerHTML = `
      <div class="aai-title" id="aai-header">
          <span>🤖 AZOTA AI <span class="aai-ver">v1.2.0</span></span>
          <button type="button" class="aai-hide" id="aai-hide" title="Ẩn panel (mở lại bằng nút 🤖 dưới góc phải)">✕</button>
      </div>

      <span class="aai-section">AI Provider</span>
      <div class="aai-row">
          <select id="aai-provider" class="aai-input">
              <option value="gemini">Google Gemini (free)</option>
              <option value="groq">Groq (free)</option>
              <option value="openrouter">OpenRouter (free)</option>
              <option value="custom">Custom (OpenAI-compatible)</option>
          </select>
      </div>

      <span class="aai-section">API Key</span>
      <div class="aai-row">
          <input type="password" id="aai-key" class="aai-input" placeholder="Dán API key AI free vào đây" autocomplete="off" spellcheck="false">
          <button type="button" class="aai-eye" id="aai-eye" title="Hiện/ẩn API key">👁</button>
      </div>

      <span class="aai-section">Model</span>
      <div class="aai-row">
          <select id="aai-model" class="aai-input"></select>
          <button type="button" class="aai-eye" id="aai-model-refresh" title="Tải danh sách model từ API theo key">⟳</button>
      </div>
      <div class="aai-row" id="aai-url-row" style="display:none">
          <input type="text" id="aai-url" class="aai-input" placeholder="Base URL (Custom): https://.../v1" autocomplete="off" autocapitalize="off" spellcheck="false">
      </div>

      <div class="aai-grid">
          <button type="button" class="aai-btn aai-btn-blue" id="aai-test">🔌 TEST</button>
          <button type="button" class="aai-btn aai-btn-cyan" id="aai-save">💾 SAVE</button>
      </div>
      <div class="aai-row">
          <button type="button" class="aai-btn aai-run" id="aai-run">🤖 AI ANSWER</button>
      </div>
      <div class="aai-note" id="aai-note">Key free tại aistudio.google.com → Get API key</div>
      <div id="aai-status">■ Standalone AI · bấm 🤖 AI ANSWER (Alt+A)</div>
  `;
  document.body.appendChild(panel);

  const badge = document.createElement("button");
  badge.id = "azota-ai-badge";
  badge.type = "button";
  badge.title = "Azota AI Auto Answer";
  badge.textContent = "🤖";
  badge.classList.add("aai-hidden");
  document.body.appendChild(badge);

  // ---------- 3. Kéo thả panel (chuột + cảm ứng) ----------
  const savedPos = JSON.parse(localStorage.getItem("azota_ai_pos") || "{}");
  if (savedPos.top) {
    panel.style.top = savedPos.top;
    panel.style.bottom = "auto";
  }
  if (savedPos.left) {
    panel.style.left = savedPos.left;
    panel.style.right = "auto";
  }

  const header = document.getElementById("aai-header");
  let drag = null;
  function dragStart(x, y) {
    drag = { dx: panel.offsetLeft - x, dy: panel.offsetTop - y };
  }
  function dragMove(x, y) {
    if (!drag) return;
    panel.style.left = x + drag.dx + "px";
    panel.style.top = y + drag.dy + "px";
    panel.style.right = "auto";
    panel.style.bottom = "auto";
  }
  function dragEnd() {
    if (!drag) return;
    drag = null;
    localStorage.setItem(
      "azota_ai_pos",
      JSON.stringify({ top: panel.style.top, left: panel.style.left }),
    );
  }
  header.addEventListener("mousedown", (e) => {
    if (e.target.id === "aai-hide") return;
    dragStart(e.clientX, e.clientY);
  });
  document.addEventListener("mousemove", (e) => dragMove(e.clientX, e.clientY));
  document.addEventListener("mouseup", dragEnd);
  header.addEventListener(
    "touchstart",
    (e) => {
      const t = e.touches[0];
      dragStart(t.clientX, t.clientY);
    },
    { passive: true },
  );
  document.addEventListener(
    "touchmove",
    (e) => {
      if (!drag) return;
      const t = e.touches[0];
      dragMove(t.clientX, t.clientY);
    },
    { passive: true },
  );
  document.addEventListener("touchend", dragEnd);

  // ---------- 4. Helpers nhận diện câu hỏi (rút gọn từ God Mode) ----------
  const normalize = (txt) =>
    (txt || "")
      .replace(/\s+/g, " ")
      .replace(/[^\wÀ-ỹ0-9.VΩ°\-\/ ,|]/g, "")
      .toLowerCase()
      .trim();

  function getContent(el) {
    if (!el) return "";
    const clone = el.cloneNode(true);
    const mathContainers = clone.querySelectorAll("mjx-container, .MathJax");
    if (mathContainers.length > 0) {
      mathContainers.forEach((container) => {
        const mathML = container.querySelector("math");
        if (mathML) {
          container.outerHTML = mathML.outerHTML;
        } else {
          container.outerHTML = container.innerHTML;
        }
      });
      return clone.innerHTML;
    }
    return el.innerText;
  }

  function detectQuestionType(q) {
    const tfBtns = q.querySelectorAll(".item-answer button span.text-xs");
    for (let btn of tfBtns) {
      const t = btn.textContent.trim();
      if (t === "Đúng" || t === "Sai") return "truefalse";
    }
    if (q.querySelector("textarea")) return "essay";
    return "multiple";
  }

  function getSubPart(itemAnswer) {
    const label = itemAnswer.querySelector(".answer-content .font-medium");
    if (label) {
      const m = label.textContent.trim().match(/^([a-dA-D])/);
      if (m) return m[1].toLowerCase();
    }
    return null;
  }

  function getQuestionKey(q, subPart) {
    const el =
      q.querySelector('[id^="question_all_"]') ||
      q.querySelector('[id^="question_render_element_"]') ||
      q.querySelector('[id^="question_render_container_"]');

    const id = el?.id?.match(/(\d+)$/)?.[1];
    if (id) return subPart ? `${id}_${subPart}` : id;

    if (
      q.id &&
      /^question_(all|render_element|render_container)_/.test(q.id)
    ) {
      const selfId = q.id.match(/(\d+)$/)?.[1];
      if (selfId) return subPart ? `${selfId}_${subPart}` : selfId;
    }

    const key = normalize(getContent(q)).slice(0, 120);
    return subPart ? `${key}_${subPart}` : key;
  }

  const resolveQid = (el) => {
    while (el) {
      const id = getQuestionKey(el);
      if (id && /^\d+$/.test(id)) return id;
      el = el.parentElement;
    }
    return null;
  };

  function getQuestions() {
    const selectors = [
      ".azt-question",
      ".question-standalone-box",
      ".question-standalone-content-box",
      ".question-item",
      ".quiz-answer-item",
      "div[data-order]",
    ];

    const seen = new Set();
    const seenIds = new Set();
    const result = [];
    selectors.forEach((s) => {
      document.querySelectorAll(s).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        const qid = resolveQid(el);
        if (qid && seenIds.has(qid)) return;
        if (qid) seenIds.add(qid);
        result.push(el);
      });
    });
    return result;
  }

  function isResultPage() {
    return (
      !!document.querySelector("app-answer-test") ||
      !!document.querySelector(
        ".question-standalone-answer-box-for-student",
      ) ||
      window.location.href.includes("/answer-test/")
    );
  }

  function match(a, b) {
    a = normalize(a);
    b = normalize(b);
    if (a === b) return true;
    if (a.includes(b) || b.includes(a)) return true;

    let hit = 0;
    for (let c of a) if (b.includes(c)) hit++;
    return hit > Math.min(a.length, b.length) * 0.6;
  }

  function findBest(options, saved) {
    let best = null;
    let bestScore = 0;

    options.forEach((opt) => {
      const targetEl = opt.querySelector(".answer-content") || opt;
      const txt = getContent(targetEl);
      let score = 0;

      if (normalize(txt) === saved) score = 100;
      else if (match(txt, saved)) score = 70;

      if (score > bestScore) {
        bestScore = score;
        best = opt;
      }
    });
    return best;
  }

  function robustClick(el) {
    if (!el) return;
    try {
      const clickable = el.querySelector("button, input, label") || el;
      if (clickable.scrollIntoView)
        clickable.scrollIntoView({ behavior: "instant", block: "center" });
      try {
        clickable.click();
      } catch {
        /* fallthrough */
      }
      clickable.dispatchEvent(
        new MouseEvent("click", {
          bubbles: true,
          cancelable: true,
          view: window,
        }),
      );
    } catch (e) {
      console.warn("robustClick error", e);
    }
  }

  function updateStatus(msg, cls) {
    const el = document.getElementById("aai-status");
    if (!el) return;
    el.textContent = msg;
    el.className = cls || "";
  }

  // ---------- 4b. Model picker (dropdown, tự tải danh sách model theo key) ----------
  async function fetchModels(cfg) {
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
          .map((m) => String(m.name || "").replace(/^models\//, ""))
          .filter(
            (n) =>
              /gemini/i.test(n) && !/embedding|aqa|tts|image|audio|veo/i.test(n),
          );
      }
    } catch {
      /* ignore */
    }
    return [];
  }

  function populateModelSelect(models, keep) {
    const sel = document.getElementById("aai-model");
    if (!sel) return;
    const provider =
      (document.getElementById("aai-provider")?.value || "gemini").trim() ||
      "gemini";
    const def = DEFAULT_MODELS[provider] || "";
    const list = (
      models && models.length ? models : STATIC_MODELS[provider] || []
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

  function bindModelSelect() {
    const sel = document.getElementById("aai-model");
    if (!sel || sel.dataset.bound) return;
    sel.dataset.bound = "1";
    sel.addEventListener("change", () => {
      if (sel.value !== "__custom__") return;
      const m = (prompt("Nhập tên model (vd: qwen/qwen3-32b):", "") || "").trim();
      if (m) {
        const o = document.createElement("option");
        o.value = m;
        o.textContent = m;
        sel.insertBefore(o, sel.querySelector('option[value="__custom__"]'));
        sel.value = m;
      } else {
        sel.value = "";
      }
    });
  }

  async function refreshModelList(live) {
    let list = [];
    if (live) list = await fetchModels(readCfg(false));
    populateModelSelect(list);
  }

  // ---------- 5. Config ----------
  function readCfg(save) {
    const cfg = {
      provider:
        (document.getElementById("aai-provider")?.value || "gemini").trim() ||
        "gemini",
      key: (document.getElementById("aai-key")?.value || "").trim(),
      model: (() => {
        const v = (document.getElementById("aai-model")?.value || "").trim();
        return v === "__custom__" ? "" : v;
      })(),
      url: (document.getElementById("aai-url")?.value || "").trim(),
    };
    if (save) localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
    return cfg;
  }

  function syncUI() {
    const provider =
      document.getElementById("aai-provider")?.value || "gemini";
    const urlRow = document.getElementById("aai-url-row");
    const note = document.getElementById("aai-note");
    const hints = {
      gemini: "Key free tại aistudio.google.com → Get API key · chọn model trong danh sách",
      groq: "Key free tại console.groq.com → API Keys · chọn model (gpt-oss-120b mạnh nhất) · 429 tự nghỉ & thử lại",
      openrouter: "Key free tại openrouter.ai/keys · chọn model có đuôi :free",
      custom: "Điền Base URL (vd https://api.openai.com/v1) + API key + chọn/nhập model",
    };
    // Nạp danh sách model tĩnh (không giữ lựa chọn cũ khi đổi provider)
    populateModelSelect(null, "");
    if (urlRow)
      urlRow.style.display = provider === "custom" ? "block" : "none";
    if (note) note.textContent = hints[provider] || "";
  }

  function loadCfgToUI() {
    let cfg = {};
    try {
      cfg = JSON.parse(localStorage.getItem(CFG_KEY) || "{}") || {};
    } catch {
      cfg = {};
    }
    // Fallback: dùng config AI của God Mode (skappa_ai_cfg) nếu có
    if (!cfg.key) {
      try {
        const gmCfg = JSON.parse(
          localStorage.getItem("skappa_ai_cfg") || "{}",
        );
        if (gmCfg && gmCfg.key) cfg = gmCfg;
      } catch {
        /* bỏ qua */
      }
    }
    const sel = document.getElementById("aai-provider");
    if (
      sel &&
      cfg.provider &&
      [...sel.options].some((o) => o.value === cfg.provider)
    ) {
      sel.value = cfg.provider;
    }
    if (cfg.key) document.getElementById("aai-key").value = cfg.key;
    if (cfg.url) document.getElementById("aai-url").value = cfg.url;
    syncUI();
    // Chọn lại model đã lưu (nạp vào dropdown nếu danh sách chưa có)
    const modelSel = document.getElementById("aai-model");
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
    bindModelSelect();
    // Đã có key thì tải danh sách model trực tiếp từ API (chạy nền)
    if (cfg.key) refreshModelList(true);
  }

  // ---------- 6. Gọi API AI ----------
  async function aiCall(prompt, cfg) {
    const provider = cfg.provider || "gemini";
    const apiKey = (cfg.key || "").trim();
    if (!apiKey) throw new Error("Chưa dán API key!");
    const model =
      (cfg.model || "").trim() ||
      DEFAULT_MODELS[provider] ||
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
          ? (cfg.url || "").trim().replace(/\/+$/, "")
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
      throw new Error("HTTP " + res.status + (detail ? " — " + detail : ""));
    }
    if (!text) throw new Error("AI trả về rỗng — kiểm tra key/model.");
    return text;
  }

  // ---------- 7. Thu thập đề ----------
  function questionText(q) {
    try {
      const clone = q.cloneNode(true);
      clone
        .querySelectorAll(
          ".item-answer, .answer-item, .answer, button, textarea, input, select, .keyText, .answer-label, script, style",
        )
        .forEach((el) => el.remove());
      return (clone.innerText || clone.textContent || "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 1200);
    } catch {
      return "";
    }
  }

  function collectItems() {
    const items = [];
    const seen = new Set();
    getQuestions().forEach((q) => {
      const key = getQuestionKey(q);
      if (!key || seen.has(key)) return;
      seen.add(key);
      const type = detectQuestionType(q);
      const stem = questionText(q);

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
              .replace(/\s+/g, " ")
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
          .replace(/^\s*[a-hA-H]\s*[).:\]-]\s*/, "")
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

  // ---------- 8. Prompt + parse ----------
  function buildPrompt(items) {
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
    return out.join("\n");
  }

  function parseJSON(raw) {
    let txt = String(raw || "").trim();
    txt = txt.replace(/```json/gi, "").replace(/```/g, "").trim();
    const s = txt.indexOf("[");
    const e = txt.lastIndexOf("]");
    if (s !== -1 && e > s) txt = txt.slice(s, e + 1);
    return JSON.parse(txt);
  }

  // ---------- 9. Điền đáp án ----------
  function applyAnswer(item, ans) {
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
            if (
              btn.querySelector(".text-xs")?.textContent?.trim() === want
            ) {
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
      console.warn("applyAnswer error", e);
      return false;
    }
  }

  // ---------- 10. TEST + AI ANSWER ----------
  window.azotaAITest = async function () {
    const cfg = readCfg(true);
    updateStatus("AI testing...");
    try {
      const reply = await aiCall('Trả lời đúng một từ: "OK"', cfg);
      updateStatus("AI OK ✓ " + String(reply).slice(0, 40), "aai-ok");
      refreshModelList(true); // tải danh sách model theo key (chạy nền)
    } catch (e) {
      updateStatus(
        "AI LỖI: " + String(e.message || e).slice(0, 120),
        "aai-err",
      );
    }
  };

  window.azotaAIAnswer = async function () {
    if (isResultPage()) {
      updateStatus("AI: không chạy ở trang kết quả!", "aai-err");
      return;
    }
    if (window._azotaAIBusy) {
      updateStatus("AI đang chạy...");
      return;
    }
    const cfg = readCfg(true);
    if (!cfg.key) {
      updateStatus("Chưa dán API key AI (ô API Key)!", "aai-err");
      return;
    }
    const items = collectItems();
    if (!items.length) {
      updateStatus("Không tìm thấy câu hỏi nào!", "aai-err");
      return;
    }

    const btn = document.getElementById("aai-run");
    const oldText = btn.innerText;
    window._azotaAIBusy = true;
    btn.innerText = "■ AI...";
    panel.classList.add("aai-running");

    // Batch nhỏ + nghỉ giữa các lượt gọi để tránh 429 (Groq free ~30 req/phút,
    // output tokens/phút giới hạn theo model). 429 đã tự retry trong aiCall.
    const BATCH = 5;
    const BATCH_GAP_MS = 4000;
    const RETRY_BATCH = 3;
    const RETRY_GAP_MS = 6000;
    let done = 0;

    // Giải 1 lô câu → điền đáp án → trả về các câu CHƯA được điền
    async function solveBatch(batch, cfgUse) {
      let answers = [];
      try {
        const reply = await aiCall(buildPrompt(batch), cfgUse);
        answers = parseJSON(reply);
        if (!Array.isArray(answers))
          throw new Error("AI không trả về mảng JSON");
      } catch (e) {
        console.warn("AI batch error", e);
        updateStatus(
          "AI lỗi: " + String(e.message || e).slice(0, 90),
          "aai-err",
        );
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
          ok = applyAnswer(item, ans);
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
    async function runPass(list, cfgUse, size, gap, label) {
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
        const missed = await solveBatch(slice, cfgUse);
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
      let pending = await runPass(items, cfg, BATCH, BATCH_GAP_MS, "AI đang giải");
      // Lượt 2: thử lại các câu lỗi / bị bỏ sót — lô 3 câu, nghỉ lâu hơn
      if (pending.length) {
        pending = await runPass(
          pending,
          cfg,
          RETRY_BATCH,
          RETRY_GAP_MS,
          "AI thử lại",
        );
      }
      // Lượt 3: model dự phòng (nhẹ, ổn định) cho các câu còn sót
      const fb = FALLBACK_MODELS[cfg.provider] || "";
      const using = (cfg.model || "").trim() || DEFAULT_MODELS[cfg.provider];
      if (pending.length && fb && fb !== using) {
        pending = await runPass(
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
        failed ? "aai-err" : "aai-ok",
      );
    } finally {
      window._azotaAIBusy = false;
      btn.innerText = oldText;
      panel.classList.remove("aai-running");
    }
  };

  // ---------- 11. Bindings + phím tắt ----------
  loadCfgToUI();
  document.getElementById("aai-provider").onchange = syncUI;
  const modelRefreshBtn = document.getElementById("aai-model-refresh");
  if (modelRefreshBtn) {
    modelRefreshBtn.onclick = async (e) => {
      const b = e.currentTarget;
      b.textContent = "⏳";
      await refreshModelList(true);
      b.textContent = "⟳";
      updateStatus("Đã tải danh sách model từ API!", "aai-ok");
    };
  }
  document.getElementById("aai-save").onclick = () => {
    readCfg(true);
    updateStatus("AI config đã lưu!", "aai-ok");
  };
  document.getElementById("aai-test").onclick = () => window.azotaAITest();
  document.getElementById("aai-run").onclick = () => window.azotaAIAnswer();
  document.getElementById("aai-eye").onclick = (e) => {
    const input = document.getElementById("aai-key");
    input.type = input.type === "password" ? "text" : "password";
    e.currentTarget.textContent = input.type === "password" ? "👁" : "🙈";
  };
  document.getElementById("aai-hide").onclick = () => {
    panel.classList.add("aai-hidden");
    badge.classList.remove("aai-hidden");
  };
  badge.onclick = () => {
    panel.classList.remove("aai-hidden");
    badge.classList.add("aai-hidden");
  };

  document.addEventListener("keydown", (e) => {
    if (e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
      const k = e.key.toLowerCase();
      // Alt+A = AI ANSWER (nếu God Mode v15.4+ đã có panel AI thì để nó xử lý)
      if (k === "a") {
        if (document.getElementById("sk-ai-provider")) return;
        e.preventDefault();
        window.azotaAIAnswer();
      }
      // Alt+Q = ẩn/hiện panel AI
      if (k === "q") {
        e.preventDefault();
        panel.classList.toggle("aai-hidden");
        badge.classList.toggle("aai-hidden");
      }
    }
  });

  if (isResultPage()) {
    updateStatus("■ Trang kết quả — AI chỉ chạy ở trang làm bài.");
  }
})();
