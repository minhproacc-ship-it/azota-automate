// ==UserScript==
// @name         Azota God Mode Mobile - Firefox Android Edition
// @namespace    http://tampermonkey.net/
// @run-at       document-start
// @version      15.4.0
// @description  Bản cho điện thoại (Firefox Android + Tampermonkey): floating icon ⚡ mở giao diện, nút thu nhỏ về icon, kéo-thả cảm ứng + đầy đủ tính năng God Mode (Auto Pilot, Memory, Quick Fill, Đúng/Sai, Tự luận) + AI Auto Answer (dán API key AI free để AI tự giải: Gemini/Groq/OpenRouter/Custom)
// @author       Skappa & Nexus Agent
// @match        *://*.azota.vn/*
// @grant        none
// ==/UserScript==

(function () {
  "use strict";
  const init = () => {
    const DB_KEY = "skappa_study_memory";
    let pilotInterval = null;
    // Persistent pilot state preserved across stop/start so we can resume
    // without recomputing per-question delay.
    let skPilotState = null;
    let savedPilotResume = null;

    // --- 1. CSS UI (Cinematic Cyberpunk Dark Emerald — Mobile Edition) ---
    const style = document.createElement("style");
    style.innerHTML = `
        #skappa-menu {
            position: fixed; z-index: 10001;
            background: rgba(8, 12, 10, 0.94);
            border: 1.5px solid rgba(0, 255, 136, 0.35);
            padding: 14px; border-radius: 16px; color: #00ff88;
            font-family: 'Consolas', 'Fira Code', 'SF Mono', monospace;
            box-shadow: 0 0 40px rgba(0, 255, 136, 0.07),
                        0 0 80px rgba(0, 255, 136, 0.03),
                        inset 0 0 30px rgba(0, 255, 136, 0.02);
            width: min(280px, calc(100vw - 20px));
            max-height: calc(100vh - 16px);
            max-height: calc(100dvh - 16px);
            overflow-y: auto;
            -webkit-overflow-scrolling: touch;
            text-align: center; cursor: default;
            backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
            transition: border-color 0.4s, box-shadow 0.4s;
            user-select: none; -webkit-user-select: none;
        }
        #skappa-menu.pilot-active {
            border-color: rgba(255, 51, 102, 0.5);
            box-shadow: 0 0 40px rgba(255, 51, 102, 0.12),
                        0 0 80px rgba(255, 51, 102, 0.05),
                        inset 0 0 30px rgba(255, 51, 102, 0.02);
        }

        .sk-title {
            font-size: 13px; font-weight: 700;
            margin-bottom: 10px; padding-bottom: 8px;
            cursor: move; letter-spacing: 2.5px;
            border-bottom: 1px solid rgba(0, 255, 136, 0.1);
            text-shadow: 0 0 20px rgba(0, 255, 136, 0.3);
            animation: sk-title-pulse 3s ease-in-out infinite;
            display: flex; align-items: center; justify-content: space-between;
            gap: 8px; touch-action: none;
        }
        .sk-title .sk-ver {
            font-size: 9px; opacity: 0.35; letter-spacing: 1px;
            font-weight: 400; margin-left: 4px;
        }
        .sk-title-text { text-align: left; }

        /* Nút thu nhỏ panel về icon ⚡ */
        .sk-min-btn {
            width: 26px; height: 26px; min-width: 26px;
            border-radius: 7px;
            background: rgba(0, 255, 136, 0.06);
            border: 1px solid rgba(0, 255, 136, 0.3);
            color: #00ff88; font-size: 15px; font-weight: 700;
            font-family: 'Consolas', monospace; line-height: 1;
            cursor: pointer; touch-action: manipulation;
            display: inline-flex; align-items: center; justify-content: center;
            transition: all 0.25s;
        }
        .sk-min-btn:active {
            transform: scale(0.92);
            background: rgba(0, 255, 136, 0.18);
            border-color: rgba(0, 255, 136, 0.6);
        }

        /* Floating icon ⚡ (FAB) cho điện thoại */
        #skappa-fab {
            position: fixed; z-index: 10002;
            width: 46px; height: 46px;
            border-radius: 50%;
            display: flex; align-items: center; justify-content: center;
            background: rgba(8, 12, 10, 0.95);
            border: 1.5px solid rgba(0, 255, 136, 0.45);
            color: #00ff88;
            font-size: 21px;
            font-family: 'Consolas', 'Fira Code', monospace;
            box-shadow: 0 0 18px rgba(0,255,136,0.18), 0 4px 12px rgba(0,0,0,0.4);
            cursor: pointer;
            touch-action: none;
            user-select: none; -webkit-user-select: none;
            -webkit-touch-callout: none;
            transition: transform 0.2s ease, border-color 0.4s, box-shadow 0.4s;
            animation: sk-fab-glow 3s ease-in-out infinite;
        }
        #skappa-fab:active { transform: scale(0.9); }
        #skappa-fab.pilot-active {
            border-color: rgba(255, 51, 102, 0.6);
            color: #ff5577;
            box-shadow: 0 0 22px rgba(255, 51, 102, 0.25), 0 4px 12px rgba(0,0,0,0.4);
            animation: sk-pilot-pulse 1.5s ease-in-out infinite;
        }

        .sk-section {
            font-size: 9px; color: rgba(0, 255, 136, 0.4);
            text-transform: uppercase; letter-spacing: 1.5px;
            display: block; text-align: left; margin: 9px 0 4px;
            font-weight: 600;
        }

        .sk-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 6px; }
        .sk-grid-4 { grid-template-columns: repeat(4, 1fr); }

        .sk-btn {
            width: 100%; padding: 10px 4px; min-height: 38px;
            background: rgba(0, 255, 136, 0.04);
            border: 1px solid rgba(0, 255, 136, 0.25);
            color: #00ff88; cursor: pointer;
            font-size: 10px; font-weight: 600;
            border-radius: 8px;
            transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
            letter-spacing: 0.3px; position: relative; overflow: hidden;
            touch-action: manipulation;
        }
        .sk-btn:hover {
            background: rgba(0, 255, 136, 0.12);
            border-color: rgba(0, 255, 136, 0.6);
            box-shadow: 0 0 18px rgba(0, 255, 136, 0.12);
            transform: translateY(-1px);
        }
        .sk-btn:active { transform: scale(0.95); }

        .sk-btn-orange { border-color: rgba(255, 170, 0, 0.3); color: #ffaa00; background: rgba(255, 170, 0, 0.03); }
        .sk-btn-orange:hover { background: rgba(255, 170, 0, 0.15); border-color: rgba(255, 170, 0, 0.6); box-shadow: 0 0 18px rgba(255, 170, 0, 0.12); }

        .sk-btn-red { border-color: rgba(255, 68, 68, 0.3); color: #ff5555; background: rgba(255, 68, 68, 0.03); }
        .sk-btn-red:hover { background: rgba(255, 68, 68, 0.15); border-color: rgba(255, 68, 68, 0.6); color: #fff; box-shadow: 0 0 18px rgba(255, 68, 68, 0.15); }

        .sk-btn-blue { border-color: rgba(0, 170, 255, 0.3); color: #44bbff; background: rgba(0, 170, 255, 0.03); }
        .sk-btn-blue:hover { background: rgba(0, 170, 255, 0.15); border-color: rgba(0, 170, 255, 0.6); box-shadow: 0 0 18px rgba(0, 170, 255, 0.12); }

        .sk-btn-cyan { border-color: rgba(0, 204, 255, 0.3); color: #44ddff; background: rgba(0, 204, 255, 0.03); }
        .sk-btn-cyan:hover { background: rgba(0, 204, 255, 0.15); border-color: rgba(0, 204, 255, 0.6); box-shadow: 0 0 18px rgba(0, 204, 255, 0.12); }

        .sk-btn-pilot {
            padding: 12px 4px; background: rgba(0, 255, 136, 0.08);
            border: 1.5px solid rgba(0, 255, 136, 0.4);
            font-size: 11px; letter-spacing: 1px;
        }
        .sk-btn-pilot:hover { background: rgba(0, 255, 136, 0.2); }
        .sk-btn-pilot.active {
            background: rgba(255, 51, 102, 0.1);
            border-color: rgba(255, 51, 102, 0.5);
            color: #ff5577;
            animation: sk-pilot-pulse 1.5s ease-in-out infinite;
        }
        .sk-btn-pilot.active:hover { background: rgba(255, 51, 102, 0.2); border-color: rgba(255, 51, 102, 0.7); color: #fff; }

        .sk-input {
            box-sizing: border-box; width: 100%; padding: 9px 10px;
            background: rgba(0, 255, 136, 0.04);
            border: 1px solid rgba(0, 255, 136, 0.15);
            color: #fff; text-align: center; border-radius: 8px;
            font-size: 12px; outline: none;
            transition: border-color 0.25s, box-shadow 0.25s;
            font-family: inherit;
            touch-action: manipulation;
        }
        .sk-input:focus { border-color: rgba(0, 255, 136, 0.5); box-shadow: 0 0 12px rgba(0,255,136,0.08); }

        .sk-row { display: flex; gap: 6px; margin-bottom: 6px; align-items: center; }
        .sk-row .sk-input { flex: 1; }
        .sk-row .sk-btn { flex: 0 0 auto; width: auto; padding: 8px 14px; }

        .sk-info-icon {
            display: inline-flex; align-items: center; justify-content: center;
            width: 20px; height: 20px; min-width: 20px;
            background: rgba(0, 255, 136, 0.08);
            border: 1px solid rgba(0, 255, 136, 0.2);
            border-radius: 50%;
            color: rgba(0, 255, 136, 0.5);
            font-size: 9px; font-weight: 700; cursor: pointer;
            transition: all 0.25s; position: relative;
            line-height: 1; font-style: italic; font-family: serif;
            touch-action: manipulation;
        }
        .sk-info-icon:hover {
            background: rgba(0, 255, 136, 0.15);
            border-color: rgba(0, 255, 136, 0.5);
            color: #00ff88;
            box-shadow: 0 0 10px rgba(0,255,136,0.1);
        }
        .sk-info-icon .sk-tooltip {
            display: none; position: absolute;
            top: calc(100% + 8px); left: 50%; transform: translateX(-50%);
            background: rgba(8, 12, 10, 0.96);
            border: 1px solid rgba(0, 255, 136, 0.25);
            border-radius: 8px; padding: 8px 10px;
            white-space: normal; width: 190px; line-height: 1.5;
            text-align: left; word-break: break-word;
            font-size: 10px; font-family: 'Consolas', monospace;
            color: rgba(0, 255, 136, 0.8); z-index: 10002;
            box-shadow: 0 4px 20px rgba(0,0,0,0.5);
            pointer-events: none;
        }
        .sk-info-icon.active .sk-tooltip { display: block; }
        .sk-info-icon .sk-tooltip::after {
            content: ''; position: absolute;
            bottom: 100%; left: 50%; transform: translateX(-50%);
            border: 5px solid transparent; border-bottom-color: rgba(0, 255, 136, 0.25);
        }

        #sk-status {
            font-size: 9.5px; color: rgba(0, 255, 136, 0.5);
            margin-top: 9px; padding-top: 7px;
            border-top: 1px solid rgba(0, 255, 136, 0.07);
            letter-spacing: 0.5px; transition: color 0.3s;
        }
        #sk-status.sk-ok { color: rgba(0, 255, 136, 0.8); }
        #sk-status.sk-err { color: rgba(255, 68, 68, 0.8); }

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

        .hidden { display: none !important; }

        .item-answer, .answer-item, li,
        .question-standalone-box .answer {
            transition: background-color 0.35s ease, transform 0.2s ease, box-shadow 0.35s ease;
        }

        [style*="rgba(0,255,136"] {
            background: linear-gradient(135deg, rgba(0,255,136,0.08), rgba(0,255,136,0.25)) !important;
            border-radius: 10px !important;
            box-shadow: 0 0 20px rgba(0,255,136,0.12), 0 0 40px rgba(0,255,136,0.03), inset 0 0 12px rgba(0,255,136,0.04);
            border: 1px solid rgba(0,255,136,0.3) !important;
            transition: all 0.3s ease;
        }

        /* Màn hẹp: 4 nút A B C D xuống 2 hàng cho dễ bấm */
        @media (max-width: 359px) {
            #skappa-menu { width: calc(100vw - 16px); }
            .sk-grid-4 { grid-template-columns: repeat(2, 1fr); }
        }

        @keyframes sk-title-pulse {
            0%, 100% { text-shadow: 0 0 20px rgba(0, 255, 136, 0.2); }
            50% { text-shadow: 0 0 35px rgba(0, 255, 136, 0.5); }
        }
        @keyframes sk-fab-glow {
            0%, 100% { box-shadow: 0 0 14px rgba(0, 255, 136, 0.15), 0 4px 12px rgba(0,0,0,0.4); }
            50% { box-shadow: 0 0 26px rgba(0, 255, 136, 0.35), 0 4px 12px rgba(0,0,0,0.4); }
        }
        @keyframes sk-pilot-pulse {
            0%, 100% { box-shadow: 0 0 5px rgba(255, 51, 102, 0.1); }
            50% { box-shadow: 0 0 20px rgba(255, 51, 102, 0.25); }
        }
    `;
    document.head.appendChild(style);
    // ==========================================
    // 2. LÕI XỬ LÝ CHUẨN HÓA ĐÁP ÁN VÀ TOÁN HỌC
    // ==========================================
    const getDB = () => JSON.parse(localStorage.getItem(DB_KEY) || "{}");
    const saveDB = (db) => localStorage.setItem(DB_KEY, JSON.stringify(db));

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

    function resetAnswersUI() {
      const qs = getQuestions();
      qs.forEach((q) => {
        const options = [
          ...q.querySelectorAll(".item-answer, .answer-item, li"),
        ];
        options.forEach((opt) => {
          if (opt.style.backgroundColor.includes("rgba(0, 255, 136")) {
            opt.style.backgroundColor = "";
          }
        });
      });
    }

    // --- 3. Giao diện người dùng (Mobile Edition) ---
    const savedPos = JSON.parse(localStorage.getItem("skappa_pos_m")) || {
      top: "64px",
      right: "12px",
    };
    const menu = document.createElement("div");
    menu.id = "skappa-menu";
    Object.assign(menu.style, {
      position: "fixed",
      zIndex: 10001,
      top: savedPos.top,
      right: savedPos.right || "auto",
      left: savedPos.left || "auto",
    });

    menu.innerHTML = `
        <div class="sk-title" id="sk-header">
            <span class="sk-title-text" id="sk-title-text">⚡SKAPPA <span class="sk-ver">v15.4.0</span></span>
            <button type="button" class="sk-min-btn" id="sk-minimize" aria-label="Thu nhỏ về icon" title="Thu nhỏ (về icon)">–</button>
        </div>

        <span class="sk-section">Autopilot</span>
        <div class="sk-row">
            <button class="sk-btn sk-btn-pilot" id="pilotBtn">▶ PILOT</button>
            <input type="text" id="pilot-time" class="sk-input" value="" placeholder="0s or 3m43 or 2h">
            <span class="sk-info-icon">i<span class="sk-tooltip">Format: time,percent,submit,formula<br>Time: 30s / 3m43 / 2h<br>Percent: 0-100 (target %)<br>Submit: 1=auto, 0=manual<br>Formula: equal / tapered / 0.25;0.5;0.75;1<br>Ex: 3m43,50,1,equal</span></span>
        </div>

        <span class="sk-section">Memory</span>
        <div class="sk-grid">
            <button class="sk-btn sk-btn-orange" id="learnBtn">🧠 LEARN</button>
            <button class="sk-btn sk-btn-orange" id="reviewBtn">🎯 REVIEW</button>
        </div>
        <div class="sk-grid">
            <button class="sk-btn sk-btn-blue" id="exportBtn">⬇ EXPORT</button>
            <button class="sk-btn sk-btn-blue" id="importBtn">⬆ IMPORT</button>
        </div>
        <div class="sk-grid">
            <button class="sk-btn" id="dumpBtn">📋 LOG</button>
            <button class="sk-btn sk-btn-red" id="clearBtn">🗑 CLEAR</button>
        </div>

        <span class="sk-section">Quick Fill</span>
        <div class="sk-grid sk-grid-4">
            <button class="sk-btn" onclick="window.skRun(0)">A</button>
            <button class="sk-btn" onclick="window.skRun(1)">B</button>
            <button class="sk-btn" onclick="window.skRun(2)">C</button>
            <button class="sk-btn" onclick="window.skRun(3)">D</button>
        </div>
        <div class="sk-grid">
            <button class="sk-btn sk-btn-cyan" onclick="window.skRun('random')">🎲 RANDOM</button>
            <button class="sk-btn sk-btn-red" onclick="window.skSubmit()">🚀 SUBMIT</button>
        </div>

        <span class="sk-section">Dung/Sai</span>
        <div class="sk-grid">
            <button class="sk-btn sk-btn-cyan" onclick="window.skFillTF('dung')">✓ DUNG</button>
            <button class="sk-btn sk-btn-red" onclick="window.skFillTF('sai')">✗ SAI</button>
            <button class="sk-btn sk-btn-blue" onclick="window.skFillTFPtn()">TF PTN</button>
            <button class="sk-btn sk-btn-orange" onclick="window.skEssayDraft()">ESSAY</button>
        </div>

        <span class="sk-section">Pattern</span>
        <div class="sk-row">
            <input type="text" id="sk-pattern" class="sk-input" value="ABCD">
            <button class="sk-btn" onclick="window.skRun('ptn')">▶ RUN</button>
        </div>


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
        <div id="sk-status">■</div>
    `;
    document.body.appendChild(menu);
    menu.classList.add("hidden");

    // --- Floating icon ⚡ (FAB) cho điện thoại ---
    const fabSavedPos = JSON.parse(
      localStorage.getItem("skappa_fab_pos") || "null",
    );
    const fab = document.createElement("div");
    fab.id = "skappa-fab";
    fab.tabIndex = 0;
    fab.setAttribute("role", "button");
    fab.setAttribute("aria-label", "Mở giao diện SKAPPA");
    fab.title = "Chạm: mở giao diện · Giữ & kéo: di chuyển icon";
    if (fabSavedPos && fabSavedPos.left && fabSavedPos.top) {
      Object.assign(fab.style, {
        left: fabSavedPos.left,
        top: fabSavedPos.top,
        right: "auto",
        bottom: "auto",
      });
    } else {
      Object.assign(fab.style, { right: "14px", bottom: "30px" });
    }
    fab.innerHTML = "⚡";
    document.body.appendChild(fab);

    // Mở / thu nhỏ giao diện (icon ⚡ ↔ panel)
    function showPanel() {
      menu.classList.remove("hidden");
      fab.classList.add("hidden");
      clampToViewport(menu);
    }
    function hidePanel() {
      menu.classList.add("hidden");
      fab.classList.remove("hidden");
    }
    function togglePanel() {
      if (menu.classList.contains("hidden")) showPanel();
      else hidePanel();
    }

    // --- 4. Kéo thả cảm ứng (touch + chuột) cho FAB và panel ---
    function clampToViewport(el, margin) {
      const m = margin || 6;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return; // ẩn: bỏ qua
      const maxL = Math.max(m, window.innerWidth - r.width - m);
      const maxT = Math.max(m, window.innerHeight - r.height - m);
      const l = Math.min(Math.max(r.left, m), maxL);
      const t = Math.min(Math.max(r.top, m), maxT);
      el.style.left = l + "px";
      el.style.top = t + "px";
      el.style.right = "auto";
      el.style.bottom = "auto";
    }

    // handle = phần giữ để kéo, target = phần di chuyển
    // Tap (chạm không kéo) → gọi onTap; kéo vượt 8px → di chuyển + lưu vị trí
    function makeDraggable(handle, target, opts) {
      const opts_ = opts || {};
      const storageKey = opts_.storageKey || null;
      const onTap = opts_.onTap || null;
      const skipSelector = opts_.skipSelector || null;
      const DRAG_THRESHOLD = 8;
      let dragging = false,
        moved = false;
      let sx = 0,
        sy = 0,
        ox = 0,
        oy = 0;

      function posFromEvent(e) {
        if (e.touches && e.touches.length) {
          return { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }
        return { x: e.clientX, y: e.clientY };
      }

      function begin(e) {
        if (
          skipSelector &&
          e.target &&
          e.target.closest &&
          e.target.closest(skipSelector)
        )
          return;
        if (e.button !== undefined && e.button !== 0) return;
        const p = posFromEvent(e);
        const r = target.getBoundingClientRect();
        sx = p.x;
        sy = p.y;
        ox = r.left;
        oy = r.top;
        target.style.left = r.left + "px";
        target.style.top = r.top + "px";
        target.style.right = "auto";
        target.style.bottom = "auto";
        moved = false;
        dragging = true;
        if (e.pointerId !== undefined && handle.setPointerCapture) {
          try {
            handle.setPointerCapture(e.pointerId);
          } catch (err) {
            /* ignore */
          }
        }
        if (e.cancelable) e.preventDefault();
      }

      function move(e) {
        if (!dragging) return;
        const p = posFromEvent(e);
        const dx = p.x - sx,
          dy = p.y - sy;
        if (!moved && Math.sqrt(dx * dx + dy * dy) > DRAG_THRESHOLD)
          moved = true;
        if (!moved) return;
        target.style.left = ox + dx + "px";
        target.style.top = oy + dy + "px";
        if (e.cancelable) e.preventDefault();
      }

      function finish() {
        if (!dragging) return;
        dragging = false;
        if (moved) {
          clampToViewport(target);
          if (storageKey) {
            try {
              localStorage.setItem(
                storageKey,
                JSON.stringify({
                  top: target.style.top,
                  left: target.style.left,
                }),
              );
            } catch (err) {
              /* ignore */
            }
          }
        } else if (onTap) {
          onTap();
        }
      }

      if (window.PointerEvent) {
        handle.addEventListener("pointerdown", begin);
        handle.addEventListener("pointermove", move);
        handle.addEventListener("pointerup", finish);
        handle.addEventListener("pointercancel", finish);
      } else {
        handle.addEventListener("touchstart", begin, { passive: false });
        handle.addEventListener("touchmove", move, { passive: false });
        handle.addEventListener("touchend", finish);
        handle.addEventListener("mousedown", begin);
        document.addEventListener("mousemove", move);
        document.addEventListener("mouseup", finish);
      }
    }

    // Panel: kéo bằng tiêu đề (bỏ qua nút thu nhỏ)
    makeDraggable(document.getElementById("sk-header"), menu, {
      storageKey: "skappa_pos_m",
      skipSelector: ".sk-min-btn",
    });
    // Icon ⚡: chạm để mở, kéo để di chuyển
    makeDraggable(fab, fab, {
      storageKey: "skappa_fab_pos",
      onTap: () => togglePanel(),
    });
    fab.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        togglePanel();
      }
    });

    // Xoay màn hình / đổi kích thước → giữ icon & panel luôn trong màn hình
    function reclampAll() {
      clampToViewport(fab);
      if (!menu.classList.contains("hidden")) clampToViewport(menu);
    }
    window.addEventListener("resize", reclampAll);
    window.addEventListener("orientationchange", () =>
      setTimeout(reclampAll, 300),
    );

    // Đồng bộ trạng thái Pilot lên cả panel và icon ⚡
    function setPilotActive(on) {
      menu.classList.toggle("pilot-active", on);
      fab.classList.toggle("pilot-active", on);
    }
    // ==========================================
    // 5. CÁC TÍNH NĂNG CỐT LÕI
    // ==========================================
    window.skLearn = function () {
      if (isResultPage()) {
        window.skLearnFromResult();
        return;
      }

      const db = getDB();
      const qs = getQuestions();
      let count = 0;

      qs.forEach((q) => {
        const type = detectQuestionType(q);

        if (type === "truefalse") {
          const subItems = q.querySelectorAll(".item-answer");
          subItems.forEach((item) => {
            const subPart = getSubPart(item);
            if (!subPart) return;
            const selectedBtn = item.querySelector(".selected-answer");
            if (!selectedBtn) return;
            const value = selectedBtn
              .querySelector(".text-xs")
              ?.textContent?.trim();
            if (!value) return;

            const key = getQuestionKey(q, subPart);
            db[key] = value;
            count++;
          });
          return;
        }

        if (type === "essay") {
          const textarea = q.querySelector("textarea");
          if (textarea && textarea.value.trim()) {
            const key = getQuestionKey(q);
            db[key] = textarea.value.trim();
            count++;
          }
          return;
        }

        const key = getQuestionKey(q);
        const selected =
          q
            .querySelector(".border-selected-answer")
            ?.closest(".item-answer, .answer-item") ||
          q.querySelector(".selected");

        const ans = selected?.querySelector(".answer-content");
        if (!ans) return;

        db[key] = normalize(getContent(ans));
        count++;
      });

      saveDB(db);
      updateStatus(`Learned ${count} answers!`);
    };

    // Helper: extract answer content from an .answer div (result page)
    function extractAnswerContent(aDiv) {
      const hook = aDiv.querySelector("azt-dynamic-hook");
      if (hook) {
        const wrapper = document.createElement("div");
        wrapper.innerHTML =
          "<azt-dynamic-hook>" + hook.innerHTML + "</azt-dynamic-hook>";
        return getContent(wrapper);
      }
      const clone = aDiv.cloneNode(true);
      const lbl = clone.querySelector(".answer-label");
      if (lbl) lbl.remove();
      return getContent(clone);
    }

    window.skLearnFromResult = function () {
      const db = getDB();
      const rawBoxes = [
        ...document.querySelectorAll(
          ".question-standalone-box, .question-standalone-content-box",
        ),
      ];
      const seenIds = new Set();
      const questionBoxes = rawBoxes.filter((box) => {
        const qid = resolveQid(box);
        if (qid && seenIds.has(qid)) return false;
        if (qid) seenIds.add(qid);
        return true;
      });
      let count = 0;

      questionBoxes.forEach((qBox) => {
        const key = getQuestionKey(qBox);
        if (!key) return;

        const allKeyTexts = [...qBox.querySelectorAll(".keyText")];

        // --- Đúng/Sai detection ---
        for (let kt of allKeyTexts) {
          if (kt.textContent.includes("Đáp án đúng")) {
            const lalas = kt.querySelectorAll(".lalala");
            if (lalas.length > 0) {
              lalas.forEach((lala) => {
                const m = lala.textContent
                  .trim()
                  .match(/^([a-dA-D])\s*\)\s*(.+)$/);
                if (m) {
                  const letter = m[1].toLowerCase();
                  const answer = m[2].trim();
                  if (answer === "Đúng" || answer === "Sai") {
                    db[`${key}_${letter}`] = answer;
                    count++;
                  }
                }
              });
              return;
            }
          }
        }

        // --- Tự luận detection ---
        let essayAnswer = null;

        // Helper: extract bracketed content from a node's textContent or from
        // its child spans (commonly span.text-danger). Returns cleaned string
        // or null.
        function extractFromNode(node) {
          if (!node) return null;
          const txt = (node.textContent || "").trim();
          // Prefer explicit bracketed form: [ ... ]
          const bracket = txt.match(/\[\s*([^\]]+)\s*\]/);
          if (bracket && bracket[1]) {
            return bracket[1].trim();
          }

          // Otherwise, try to join child spans that often contain each char
          const spans =
            node.querySelectorAll && node.querySelectorAll("span.text-danger");
          if (spans && spans.length > 0) {
            let built = Array.from(spans)
              .map((s) => s.textContent || "")
              .join("");
            built = built.replace(/\[|\]/g, "").trim();
            // keep if contains a digit and not just the word 'nhập'
            if (
              built &&
              /\d/.test(built) &&
              !built.toLowerCase().includes("nhập")
            )
              return built;
          }

          return null;
        }

        // 1) If there's an explicit "Đáp án được chấp nhận" marker, look
        // for bracketed content near it (same or following .keyText nodes).
        for (let i = 0; i < allKeyTexts.length && !essayAnswer; i++) {
          const kt = allKeyTexts[i];
          const text = kt.textContent || "";
          if (text.includes("Đáp án được chấp nhận")) {
            // try the same node
            essayAnswer = extractFromNode(kt);
            if (essayAnswer) break;

            // try subsequent .keyText nodes which commonly hold the bracket
            for (let j = i + 1; j < allKeyTexts.length; j++) {
              essayAnswer = extractFromNode(allKeyTexts[j]);
              if (essayAnswer) break;
            }
            break;
          }
        }

        // 2) Fallback: scan all .keyText nodes for bracketed content or
        // text-danger spans (preferred over student's answer area).
        if (!essayAnswer) {
          for (let kt of allKeyTexts) {
            essayAnswer = extractFromNode(kt);
            if (essayAnswer) break;
          }
        }

        // 3) Final fallback: sometimes accepted answer is rendered outside
        // .keyText (rare) — try to look for any .answer-box .keyText-like
        // patterns or explicit .text-danger sequences under the qBox.
        if (!essayAnswer) {
          const anyDanger = qBox.querySelectorAll("span.text-danger");
          if (anyDanger && anyDanger.length > 0) {
            // try to build a candidate from contiguous text-danger spans
            let built = Array.from(anyDanger)
              .map((s) => s.textContent || "")
              .join("");
            built = built.replace(/\[|\]/g, "").trim();
            if (
              built &&
              /\d/.test(built) &&
              !built.toLowerCase().includes("nhập")
            ) {
              essayAnswer = built;
            }
          }
        }

        if (essayAnswer !== null) {
          db[key] = essayAnswer;
          count++;
          return;
        }

        // --- Multiple choice (existing logic) ---
        if (!key || /^\d+$/.test(key) === false) return;

        const correctAnswerSpan = qBox.querySelector(".keyText");
        if (!correctAnswerSpan) return;

        const matchResult = correctAnswerSpan.textContent.match(
          /Đáp án đúng:\s*([A-D])/,
        );
        if (!matchResult) return;
        const correctLetter = matchResult[1];

        const answerDivs = qBox.querySelectorAll(".answer");
        let correctAnswerContent = null;

        answerDivs.forEach((aDiv) => {
          const label = aDiv.querySelector(".answer-label");
          if (!label) return;
          const labelText = label.textContent.trim();
          if (
            !labelText.startsWith(correctLetter + ".") &&
            labelText.replace(".", "").trim() !== correctLetter
          )
            return;

          correctAnswerContent = extractAnswerContent(aDiv);
        });

        if (!correctAnswerContent) return;

        db[key] = normalize(correctAnswerContent);
        count++;
      });

      saveDB(db);
      updateStatus(`Learned ${count} answers from result page!`);
    };

    window.skReview = function () {
      if (isResultPage()) {
        return window.skReviewOnResult();
      }

      const db = getDB();
      const qs = getQuestions();
      let matched = 0;

      qs.forEach((q) => {
        const type = detectQuestionType(q);

        if (type === "truefalse") {
          const subItems = q.querySelectorAll(".item-answer");
          subItems.forEach((item) => {
            const subPart = getSubPart(item);
            if (!subPart) return;
            const baseKey = getQuestionKey(q);
            const itemKey = `${baseKey}_${subPart}`;
            const saved = db[itemKey];
            if (!saved) return;

            const btns = item.querySelectorAll("button");
            for (let btn of btns) {
              const txt = btn.querySelector(".text-xs")?.textContent?.trim();
              if (txt === saved) {
                if (!btn.classList.contains("selected-answer")) {
                  robustClick(btn);
                }
                matched++;
                break;
              }
            }
          });
          return;
        }

        if (type === "essay") {
          const key = getQuestionKey(q);
          const saved = db[key];
          if (!saved) return;

          const textarea = q.querySelector("textarea");
          if (textarea) {
            if (textarea.value !== saved) {
              textarea.value = saved;
              textarea.dispatchEvent(new Event("input", { bubbles: true }));
              textarea.dispatchEvent(new Event("change", { bubbles: true }));
            }
            matched++;
          }
          return;
        }

        const key = getQuestionKey(q);
        const saved = db[key];
        if (!saved) return;

        const options = [
          ...q.querySelectorAll(".item-answer, .answer-item, li"),
        ];
        const best = findBest(options, saved);

        if (best) {
          if (!best.style.backgroundColor.includes("rgba(0, 255, 136")) {
            robustClick(best);
            best.style.backgroundColor = "rgba(0,255,136,0.25)";
          }
          matched++;
        }
      });

      updateStatus(`Auto-filled ${matched} matches!`);
      return matched;
    };

    window.skReviewOnResult = function () {
      const db = getDB();
      const questionBoxes = [
        ...document.querySelectorAll(
          ".question-standalone-box, .question-standalone-content-box",
        ),
      ];
      let matched = 0;

      questionBoxes.forEach((qBox) => {
        const key = getQuestionKey(qBox);
        if (!key) return;

        // Check if this is a TF question by looking for saved sub-keys
        const tfKeys = Object.keys(db).filter(
          (k) => k.startsWith(key + "_") && /^[a-d]$/.test(k.split("_").pop()),
        );
        if (tfKeys.length > 0) {
          const allKeyTexts = qBox.querySelectorAll(".keyText");
          for (let kt of allKeyTexts) {
            if (kt.textContent.includes("Thí sinh chọn")) {
              const lalas = kt.querySelectorAll(".lalala");
              lalas.forEach((lala) => {
                const m = lala.textContent
                  .trim()
                  .match(/^([a-dA-D])\s*\)\s*(.+)$/);
                if (m) {
                  const letter = m[1].toLowerCase();
                  const chosen = m[2].trim();
                  const subKey = `${key}_${letter}`;
                  const saved = db[subKey];
                  if (saved && chosen === saved) {
                    lala.style.fontWeight = "bold";
                    lala.style.textDecoration = "underline";
                    matched++;
                  }
                }
              });
              return;
            }
          }
          return;
        }

        const saved = db[key];
        if (!saved) return;

        const answerDivs = [...qBox.querySelectorAll(".answer")];
        if (answerDivs.length === 0) return;

        let best = null;
        let bestScore = 0;

        answerDivs.forEach((aDiv) => {
          const txt = extractAnswerContent(aDiv);
          let score = 0;
          if (normalize(txt) === saved) score = 100;
          else if (match(txt, saved)) score = 70;
          if (score > bestScore) {
            bestScore = score;
            best = aDiv;
          }
        });

        if (best) {
          if (!best.style.backgroundColor.includes("rgba(0, 255, 136")) {
            best.style.backgroundColor = "rgba(0,255,136,0.25)";
            best.style.borderRadius = "6px";
          }
          matched++;
        }
      });

      updateStatus(`Highlighted ${matched} correct answers!`);
      return matched;
    };
    // --- Hệ thống Auto Pilot ---
    window.togglePilot = function () {
      if (isResultPage()) {
        updateStatus("Pilot not available on result page!");
        return;
      }

      const btn = document.getElementById("pilotBtn");

      // If pilot is running, stop it. Save resume state if percent-target.
      if (pilotInterval) {
        if (skPilotState && skPilotState.percentProvided) {
          const elapsed = Date.now() - (skPilotState.startTime || Date.now());
          const remaining = Math.max(0, skPilotState.totalMs - elapsed);
          savedPilotResume = {
            remainingMs: remaining,
            percentProvided: true,
            percent: skPilotState.percent,
            autoSubmit: skPilotState.autoSubmit,
            tfFormula: skPilotState.tfFormula,
          };
        }
        clearInterval(pilotInterval);
        pilotInterval = null;
        skPilotState = null;
        btn.innerText = "▶ PILOT";
        btn.classList.remove("active");
        setPilotActive(false);
        updateStatus(
          savedPilotResume
            ? "Pilot Paused. Resume available."
            : "Pilot Stopped.",
        );
        return;
      }

      // Start pilot
      btn.innerText = "■ PILOT";
      btn.classList.add("active");
      setPilotActive(true);
      updateStatus("Pilot searching questions...");

      // Read composite input and parse (or use saved resume state)
      let totalMs, percentProvided, percentValue, autoSubmit, tfFormula;
      if (savedPilotResume) {
        totalMs = savedPilotResume.remainingMs;
        percentProvided = savedPilotResume.percentProvided;
        percentValue = savedPilotResume.percent;
        autoSubmit = savedPilotResume.autoSubmit;
        tfFormula = savedPilotResume.tfFormula;
      } else {
        const raw = (document.getElementById("pilot-time")?.value || "").trim();
        const parsed = parsePilotInput(raw);
        totalMs = parsed.totalMs;
        percentProvided = parsed.percentProvided;
        percentValue = parsed.percent;
        autoSubmit = parsed.autoSubmit;
        tfFormula = parsed.tfFormula;
      }

      const MIN_INTERVAL = 20;
      const db = getDB();

      // Build sub-item level pool
      // Each item = { key, questionKey, subPart, pointValue, type }
      const qs = getQuestions();
      const itemsPool = [];
      const seenKeys = new Set();
      qs.forEach((q) => {
        const qKey = getQuestionKey(q);
        if (!qKey) return;
        if (seenKeys.has(qKey)) return;
        seenKeys.add(qKey);
        const type = detectQuestionType(q);

        if (type === "truefalse") {
          const subItems = q.querySelectorAll(".item-answer");
          subItems.forEach((item) => {
            const subPart = getSubPart(item);
            if (!subPart) return;
            const itemKey = `${qKey}_${subPart}`;
            if (!db[itemKey]) return;
            itemsPool.push({
              key: itemKey,
              questionKey: qKey,
              subPart,
              pointValue: 1,
              type: "truefalse",
            });
          });
        } else {
          if (type === "essay") {
            if (!db[qKey]) return;
          }
          itemsPool.push({
            key: qKey,
            questionKey: qKey,
            subPart: null,
            pointValue: 1,
            type,
          });
        }
      });

      if (itemsPool.length === 0 && totalMs > 0) {
        updateStatus("No answerable questions found.");
        btn.innerText = "▶ PILOT";
        btn.classList.remove("active");
        setPilotActive(false);
        return;
      }

      const totalPoints = itemsPool.reduce((s, it) => s + it.pointValue, 0);
      const perItem =
        totalMs > 0
          ? Math.max(Math.floor(totalMs / itemsPool.length), MIN_INTERVAL)
          : MIN_INTERVAL;

      // Both paths use iterative flipping with calculateScore

      skPilotState = {
        totalMs,
        itemsPool,
        totalPoints,
        perItem,
        percentProvided: !!percentProvided,
        percent: percentValue,
        autoSubmit: !!autoSubmit,
        tfFormula: tfFormula || [0.25, 0.5, 0.75, 1],
        startTime: Date.now(),
      };

      savedPilotResume = null;
      updateStatus(
        `Pilot: ${itemsPool.length} items, ${perItem}ms/item${percentProvided ? `, target ${percentValue}%` : ""}${autoSubmit ? ", auto-submit" : ""}`,
      );

      // Process a single item (returns true if state changed)
      function processItem(item) {
        const q = findQuestionElementByKey(item.questionKey);
        if (!q) return false;
        const shouldBeCorrect = skPilotState.fillCorrect
          ? skPilotState.fillCorrect.has(item.key)
          : true;

        if (item.type === "truefalse") {
          const subItems = q.querySelectorAll(".item-answer");
          let targetItem = null;
          subItems.forEach((si) => {
            if (getSubPart(si) === item.subPart) targetItem = si;
          });
          if (!targetItem) return false;
          const saved = db[item.key];
          const selectedBtn =
            targetItem.querySelector(".selected-answer") ||
            targetItem.querySelector(".border-selected-answer") ||
            targetItem.querySelector(".selected") ||
            targetItem.querySelector('button[aria-pressed="true"]');
          const currentTxt = selectedBtn
            ? (
                selectedBtn.querySelector(".text-xs")?.textContent ||
                selectedBtn.textContent ||
                ""
              ).trim()
            : "";
          const isCurrentlyCorrect = currentTxt === saved;

          if (shouldBeCorrect && !isCurrentlyCorrect) {
            for (let b of targetItem.querySelectorAll("button")) {
              const txt = b.querySelector(".text-xs")?.textContent?.trim();
              if (txt === saved) {
                robustClick(b);
                return true;
              }
            }
          } else if (!shouldBeCorrect && (!selectedBtn || isCurrentlyCorrect)) {
            for (let b of targetItem.querySelectorAll("button")) {
              const txt = b.querySelector(".text-xs")?.textContent?.trim();
              if (txt && txt !== saved) {
                robustClick(b);
                return true;
              }
            }
          }
          return false;
        }

        if (item.type === "essay") {
          const textarea = q.querySelector("textarea");
          if (!textarea) return false;
          const saved = db[item.key];
          if (!saved) return false;
          const nativeSetter = Object.getOwnPropertyDescriptor(
            window.HTMLTextAreaElement.prototype,
            "value",
          ).set;

          if (shouldBeCorrect) {
            if (textarea.value !== saved) {
              nativeSetter.call(textarea, saved);
              textarea.dispatchEvent(new Event("input", { bubbles: true }));
              textarea.dispatchEvent(new Event("change", { bubbles: true }));
              return true;
            }
          } else {
            const trimmed = saved.trim();
            const num = parseFloat(trimmed);
            const isNumber =
              !isNaN(num) && isFinite(num) && !/[a-df-zA-DF-Z]/.test(trimmed);
            let wrongAnswer = "";
            if (isNumber) {
              const smallOffset = 0.1 + Math.random() * 2.3;
              if (Math.random() > 0.5) {
                wrongAnswer = num * -1;
                if (wrongAnswer === num)
                  wrongAnswer =
                    num + (Math.random() > 0.5 ? smallOffset : -smallOffset);
              } else {
                wrongAnswer =
                  num + (Math.random() > 0.5 ? smallOffset : -smallOffset);
              }
              wrongAnswer = String(Math.round(wrongAnswer * 100) / 100);
            }
            if (textarea.value !== wrongAnswer) {
              nativeSetter.call(textarea, wrongAnswer);
              textarea.dispatchEvent(new Event("input", { bubbles: true }));
              textarea.dispatchEvent(new Event("change", { bubbles: true }));
              return true;
            }
          }
          return false;
        }

        // Multiple choice
        if (shouldBeCorrect) {
          if (!isQuestionDoneCorrectly(q)) {
            applySavedToQuestion(q);
            return true;
          }
        } else {
          const saved = db[item.key];
          if (!saved) return false;
          const selected =
            q
              .querySelector(".border-selected-answer")
              ?.closest(".item-answer, .answer-item") ||
            q.querySelector(".selected") ||
            q.querySelector(".answer-item.selected") ||
            q.querySelector(".item-answer.selected");
          if (selected) {
            const targetEl =
              selected.querySelector(".answer-content") || selected;
            const curTxt = getContent(targetEl) || "";
            if (
              curTxt &&
              !match(curTxt, saved) &&
              normalize(curTxt) !== normalize(saved)
            )
              return false;
          }
          const options = Array.from(
            q.querySelectorAll(".item-answer, .answer-item, li"),
          );
          const pool = options.filter((opt) => {
            const tEl = opt.querySelector(".answer-content") || opt;
            return normalize(getContent(tEl)) !== saved;
          });
          if (pool.length > 0) {
            robustClick(pool[Math.floor(Math.random() * pool.length)]);
            return true;
          }
        }
        return false;
      }

      // Calculate current score based on T/F formula (reserved for future use)
      void (
        function calculateScore(/* tfFormula */) {
          const curDb = getDB();
          const qs = getQuestions();
          let score = 0;
          let total = 0;
          const seenKeys = new Set();

          qs.forEach((q) => {
            const qKey = getQuestionKey(q);
            if (!qKey || seenKeys.has(qKey)) return;
            seenKeys.add(qKey);
            const type = detectQuestionType(q);

            if (type === "truefalse") {
              const subItems = q.querySelectorAll(".item-answer");
              let correctCount = 0;
              subItems.forEach((item) => {
                const subPart = getSubPart(item);
                if (!subPart) return;
                const itemKey = `${qKey}_${subPart}`;
                const saved = curDb[itemKey];
                if (!saved) return;
                const selectedBtn =
                  item.querySelector(".selected-answer") ||
                  item.querySelector(".border-selected-answer") ||
                  item.querySelector(".selected") ||
                  item.querySelector('button[aria-pressed="true"]');
                if (selectedBtn) {
                  const txt = (
                    selectedBtn.querySelector(".text-xs")?.textContent ||
                    selectedBtn.textContent ||
                    ""
                  ).trim();
                  if (txt === saved) correctCount++;
                }
              });
              // Look up formula for this many correct sub-items
              // tfFormula[0]=score for 1 correct, [1]=for 2 correct, etc.
              const formulaScore =
                correctCount > 0 && correctCount <= tfFormula.length
                  ? tfFormula[correctCount - 1]
                  : 0;
              score += formulaScore;
              // Max possible = last element of formula
              total += tfFormula[tfFormula.length - 1];
            } else {
              // MC/essay: 1 point each
              const saved = curDb[qKey];
              if (!saved) return;
              total += 1;
              const selected =
                q
                  .querySelector(".border-selected-answer")
                  ?.closest(".item-answer, .answer-item") ||
                q.querySelector(".selected") ||
                q.querySelector(".answer-item.selected") ||
                q.querySelector(".item-answer.selected");
              if (selected) {
                const targetEl =
                  selected.querySelector(".answer-content") || selected;
                const curTxt = getContent(targetEl) || "";
                if (
                  match(curTxt, saved) ||
                  normalize(curTxt) === normalize(saved)
                )
                  score += 1;
              }
            }
          });
          return { score, total };
        }
      );

      // Find optimal set of flips to reach target score exactly
      // Uses enumeration of all T/F state combinations + MC count
      // tfQuestions = [{ qKey, subItemCount }] - actual sub-item count per question
      // Returns { mcFlips: number, tfStates: { qKey: flipCount } }
      function findOptimalFlips(
        tfQuestions,
        mcCount,
        totalScore,
        targetScore,
        formula,
      ) {
        const maxReduction = totalScore - targetScore;
        if (maxReduction <= 0) return { mcFlips: 0, tfStates: {} };

        // Pre-compute T/F state reductions for each question
        // State k = flip k sub-items (0 to subItemCount)
        // Reduction = formula[subItemCount-1] - formula[subItemCount-1-k] (for k > 0)
        const tfStates = tfQuestions.map(({ qKey, subItemCount }) => {
          const maxIdx = Math.min(subItemCount, formula.length) - 1; // formula index for all correct
          const oldPts = formula[maxIdx]; // all correct initially
          const states = [];
          for (let k = 0; k <= subItemCount; k++) {
            const newIdx = maxIdx - k;
            const newPts = newIdx >= 0 ? formula[newIdx] : 0;
            states.push({ flipCount: k, reduction: oldPts - newPts });
          }
          return states;
        });

        // Enumerate all T/F state combinations
        const n = tfQuestions.length;
        let bestCombo = null;
        let bestScore = -Infinity;
        let bestTotalFlips = -1;

        // Recursive enumeration
        function enumerate(idx, tfReduction, tfStateMap) {
          if (idx === n) {
            // Calculate MC needed - check BOTH floor and ceil for optimal result
            const remaining = maxReduction - tfReduction;
            const candidates = [Math.floor(remaining), Math.ceil(remaining)];

            for (const mcCandidate of candidates) {
              const mcNeeded = Math.max(0, Math.min(mcCandidate, mcCount));
              const finalScore = totalScore - tfReduction - mcNeeded;

              if (finalScore >= targetScore) {
                const totalFlips =
                  mcNeeded +
                  Object.values(tfStateMap).reduce((s, v) => s + v, 0);
                const dist = finalScore - targetScore;
                const bestDist = bestScore - targetScore;

                if (
                  bestCombo === null ||
                  dist < bestDist ||
                  (dist === bestDist && totalFlips > bestTotalFlips)
                ) {
                  bestCombo = {
                    mcFlips: mcNeeded,
                    tfStates: { ...tfStateMap },
                  };
                  bestScore = finalScore;
                  bestTotalFlips = totalFlips;
                }
              }
            }
            return;
          }

          const qKey = tfQuestions[idx].qKey;
          for (let k = 0; k <= tfQuestions[idx].subItemCount; k++) {
            const newReduction = tfReduction + tfStates[idx][k].reduction;
            if (newReduction > maxReduction + 0.001) continue; // prune
            tfStateMap[qKey] = k;
            enumerate(idx + 1, newReduction, tfStateMap);
          }
        }

        enumerate(0, 0, {});
        return bestCombo || { mcFlips: 0, tfStates: {} };
      }

      function pilotDone() {
        clearInterval(pilotInterval);
        pilotInterval = null;
        btn.innerText = "▶ PILOT";
        btn.classList.remove("active");
        setPilotActive(false);
        if (skPilotState.autoSubmit) {
          updateStatus("Pilot finished. Submitting...");
          skPilotState = null;
          window.skSubmit();
        } else {
          updateStatus("Pilot finished.");
          skPilotState = null;
        }
      }

      // Fast path: no time → use skReview to fill all correct, then flip wrong ones
      if (totalMs <= 0) {
        pilotInterval = setInterval(() => {
          const fillCount = window.skReview();
          if (fillCount > 0) {
            clearInterval(pilotInterval);
            pilotInterval = null;

            const formula = tfFormula || [0.25, 0.5, 0.75, 1];

            if (percentProvided) {
              const freshDb = getDB();
              const freshQs = getQuestions();
              const freshPool = [];
              const freshSeen = new Set();
              // Track T/F correct counts per question for internal score calculation
              const tfCorrectCounts = {}; // qKey -> number of correct sub-items
              const tfSubItemTotals = {}; // qKey -> total sub-items
              let mcCorrectCount = 0;
              let mcTotalCount = 0;

              freshQs.forEach((q) => {
                const qKey = getQuestionKey(q);
                if (!qKey || freshSeen.has(qKey)) return;
                freshSeen.add(qKey);
                const type = detectQuestionType(q);
                if (type === "truefalse") {
                  let correctCount = 0;
                  let totalCount = 0;
                  q.querySelectorAll(".item-answer").forEach((item) => {
                    const subPart = getSubPart(item);
                    if (!subPart) return;
                    const itemKey = `${qKey}_${subPart}`;
                    if (!freshDb[itemKey]) return;
                    totalCount++;
                    // Check if currently correct
                    const selectedBtn =
                      item.querySelector(".selected-answer") ||
                      item.querySelector(".border-selected-answer") ||
                      item.querySelector(".selected") ||
                      item.querySelector('button[aria-pressed="true"]');
                    if (selectedBtn) {
                      const txt = (
                        selectedBtn.querySelector(".text-xs")?.textContent ||
                        selectedBtn.textContent ||
                        ""
                      ).trim();
                      if (txt === freshDb[itemKey]) correctCount++;
                    }
                    freshPool.push({
                      key: itemKey,
                      questionKey: qKey,
                      subPart,
                      type: "truefalse",
                    });
                  });
                  tfCorrectCounts[qKey] = correctCount;
                  tfSubItemTotals[qKey] = totalCount;
                } else {
                  if (type === "essay" && !freshDb[qKey]) return;
                  mcTotalCount++;
                  // Check if currently correct
                  const selected =
                    q
                      .querySelector(".border-selected-answer")
                      ?.closest(".item-answer, .answer-item") ||
                    q.querySelector(".selected") ||
                    q.querySelector(".answer-item.selected") ||
                    q.querySelector(".item-answer.selected");
                  if (selected) {
                    const targetEl =
                      selected.querySelector(".answer-content") || selected;
                    const curTxt = getContent(targetEl) || "";
                    if (
                      match(curTxt, freshDb[qKey]) ||
                      normalize(curTxt) === normalize(freshDb[qKey])
                    )
                      mcCorrectCount++;
                  }
                  freshPool.push({
                    key: qKey,
                    questionKey: qKey,
                    subPart: null,
                    type,
                  });
                }
              });

              // Calculate initial score internally
              let currentScore = mcCorrectCount;
              for (const qKey in tfCorrectCounts) {
                const count = tfCorrectCounts[qKey];
                if (count > 0 && count <= formula.length) {
                  currentScore += formula[count - 1];
                }
              }
              let totalPts = mcTotalCount;
              for (const _idx in tfSubItemTotals) {
                totalPts += formula[formula.length - 1];
              }
              const targetScore = (percentValue / 100) * totalPts;

              if (currentScore > targetScore) {
                // Use exact enumeration to find optimal flips
                const tfQuestionInfo = Object.keys(tfCorrectCounts).map(
                  (qKey) => ({
                    qKey,
                    subItemCount: tfSubItemTotals[qKey] || 4,
                  }),
                );
                const mcPoolCount = freshPool.filter(
                  (it) => it.type !== "truefalse",
                ).length;
                const optResult = findOptimalFlips(
                  tfQuestionInfo,
                  mcPoolCount,
                  currentScore,
                  targetScore,
                  formula,
                );

                // Build execution list: MC items + T/F sub-items
                const execList = [];

                // Add MC items to flip
                const mcItems = freshPool.filter(
                  (it) => it.type !== "truefalse",
                );
                const mcShuffled = shuffleArray(mcItems.slice());
                for (
                  let i = 0;
                  i < optResult.mcFlips && i < mcShuffled.length;
                  i++
                ) {
                  execList.push(mcShuffled[i]);
                }

                // Add T/F sub-items to flip
                for (const qKey in optResult.tfStates) {
                  const flipCount = optResult.tfStates[qKey];
                  if (flipCount <= 0) continue;
                  const tfSubItems = freshPool.filter(
                    (it) => it.type === "truefalse" && it.questionKey === qKey,
                  );
                  const tfShuffled = shuffleArray(tfSubItems.slice());
                  for (let i = 0; i < flipCount && i < tfShuffled.length; i++) {
                    execList.push(tfShuffled[i]);
                  }
                }

                // Shuffle for fairness (mix MC and T/F)
                const finalList = shuffleArray(execList);

                // Execute all flips
                for (const item of finalList) {
                  const q = findQuestionElementByKey(item.questionKey);
                  if (!q) continue;
                  if (item.type === "truefalse") {
                    q.querySelectorAll(".item-answer").forEach((si) => {
                      if (getSubPart(si) !== item.subPart) return;
                      const saved = freshDb[item.key];
                      if (!saved) return;
                      for (let b of si.querySelectorAll("button")) {
                        const txt = b
                          .querySelector(".text-xs")
                          ?.textContent?.trim();
                        if (txt && txt !== saved) {
                          robustClick(b);
                          break;
                        }
                      }
                    });
                  } else if (item.type === "essay") {
                    const saved = freshDb[item.key];
                    if (!saved) continue;
                    const textarea = q.querySelector("textarea");
                    if (!textarea) continue;
                    const nativeSetter = Object.getOwnPropertyDescriptor(
                      window.HTMLTextAreaElement.prototype,
                      "value",
                    ).set;
                    const trimmed = saved.trim();
                    const num = parseFloat(trimmed);
                    const isNumber =
                      !isNaN(num) &&
                      isFinite(num) &&
                      !/[a-df-zA-DF-Z]/.test(trimmed);
                    let wrongAnswer = "";
                    if (isNumber) {
                      const smallOffset = 0.1 + Math.random() * 2.3;
                      if (Math.random() > 0.5) {
                        wrongAnswer = num * -1;
                        if (wrongAnswer === num)
                          wrongAnswer =
                            num +
                            (Math.random() > 0.5 ? smallOffset : -smallOffset);
                      } else {
                        wrongAnswer =
                          num +
                          (Math.random() > 0.5 ? smallOffset : -smallOffset);
                      }
                      wrongAnswer = String(Math.round(wrongAnswer * 100) / 100);
                    }
                    nativeSetter.call(textarea, wrongAnswer);
                    textarea.dispatchEvent(
                      new Event("input", { bubbles: true }),
                    );
                    textarea.dispatchEvent(
                      new Event("change", { bubbles: true }),
                    );
                  } else {
                    const saved = freshDb[item.key];
                    if (!saved) continue;
                    const options = Array.from(
                      q.querySelectorAll(".item-answer, .answer-item, li"),
                    );
                    const pool = options.filter((opt) => {
                      const tEl = opt.querySelector(".answer-content") || opt;
                      return normalize(getContent(tEl)) !== saved;
                    });
                    if (pool.length > 0)
                      robustClick(
                        pool[Math.floor(Math.random() * pool.length)],
                      );
                  }
                }
              }
            }

            btn.innerText = "▶ PILOT";
            btn.classList.remove("active");
            setPilotActive(false);
            if (autoSubmit) {
              updateStatus("Pilot finished. Submitting...");
              skPilotState = null;
              window.skSubmit();
            } else {
              updateStatus("Pilot finished.");
              skPilotState = null;
            }
          }
        }, 10);
        return;
      }

      // Paced path: time limit → fill all, then flip items until score ≤ target
      const formula = tfFormula || [0.25, 0.5, 0.75, 1];
      let itemIdx = 0;
      let phase = 0; // 0=fill all, 1=flip wrong
      let flipTargets = [];
      let internalScore = 0;
      let internalTotal = 0;
      let internalTarget = 0;
      const internalTfCounts = {}; // qKey -> correct sub-item count
      const internalTfTotals = {}; // qKey -> total sub-items

      pilotInterval = setInterval(() => {
        if (!skPilotState) {
          clearInterval(pilotInterval);
          pilotInterval = null;
          return;
        }

        if (phase === 0) {
          // Phase 0: fill all items
          if (itemIdx >= skPilotState.itemsPool.length) {
            if (!percentProvided) {
              pilotDone();
              return;
            }
            // Calculate internal score and collect flip targets
            const curDb = getDB();
            const curQs = getQuestions();
            const seenKeys = new Set();
            let mcCorrect = 0;
            let mcTotal = 0;

            curQs.forEach((q) => {
              const qKey = getQuestionKey(q);
              if (!qKey || seenKeys.has(qKey)) return;
              seenKeys.add(qKey);
              const type = detectQuestionType(q);
              if (type === "truefalse") {
                let correctCount = 0;
                let totalCount = 0;
                q.querySelectorAll(".item-answer").forEach((item) => {
                  const subPart = getSubPart(item);
                  if (!subPart) return;
                  const itemKey = `${qKey}_${subPart}`;
                  const saved = curDb[itemKey];
                  if (!saved) return;
                  totalCount++;
                  const selectedBtn =
                    item.querySelector(".selected-answer") ||
                    item.querySelector(".border-selected-answer") ||
                    item.querySelector(".selected") ||
                    item.querySelector('button[aria-pressed="true"]');
                  if (selectedBtn) {
                    const txt = (
                      selectedBtn.querySelector(".text-xs")?.textContent ||
                      selectedBtn.textContent ||
                      ""
                    ).trim();
                    if (txt === saved) {
                      correctCount++;
                      flipTargets.push({
                        type: "truefalse",
                        element: item,
                        questionKey: qKey,
                        saved,
                        key: itemKey,
                      });
                    }
                  }
                });
                internalTfCounts[qKey] = correctCount;
                internalTfTotals[qKey] = totalCount;
              } else {
                mcTotal++;
                const saved = curDb[qKey];
                if (!saved) return;
                const selected =
                  q
                    .querySelector(".border-selected-answer")
                    ?.closest(".item-answer, .answer-item") ||
                  q.querySelector(".selected") ||
                  q.querySelector(".answer-item.selected") ||
                  q.querySelector(".item-answer.selected");
                let isCorrect = false;
                if (selected) {
                  const targetEl =
                    selected.querySelector(".answer-content") || selected;
                  const curTxt = getContent(targetEl) || "";
                  isCorrect =
                    match(curTxt, saved) ||
                    normalize(curTxt) === normalize(saved);
                }
                if (isCorrect) {
                  mcCorrect++;
                  flipTargets.push({
                    type: type === "essay" ? "essay" : "mc",
                    questionKey: qKey,
                    saved,
                    key: qKey,
                  });
                }
              }
            });

            internalScore = mcCorrect;
            internalTotal = mcTotal;
            for (const qKey in internalTfCounts) {
              const count = internalTfCounts[qKey];
              if (count > 0 && count <= formula.length) {
                internalScore += formula[count - 1];
              }
              internalTotal += formula[formula.length - 1];
            }
            internalTarget = (percentValue / 100) * internalTotal;

            // Use exact enumeration to find optimal flips
            const tfQuestionInfo = Object.keys(internalTfTotals).map(
              (qKey) => ({
                qKey,
                subItemCount: internalTfTotals[qKey] || 4,
              }),
            );
            const mcPoolCount = flipTargets.filter(
              (it) => it.type !== "truefalse",
            ).length;
            const optResult = findOptimalFlips(
              tfQuestionInfo,
              mcPoolCount,
              internalScore,
              internalTarget,
              formula,
            );

            // Build execution list: MC items + T/F sub-items
            const execList = [];

            // Add MC items to flip
            const mcFlip = flipTargets.filter((it) => it.type !== "truefalse");
            const mcShuffled = shuffleArray(mcFlip.slice());
            for (
              let i = 0;
              i < optResult.mcFlips && i < mcShuffled.length;
              i++
            ) {
              execList.push(mcShuffled[i]);
            }

            // Add T/F sub-items to flip
            for (const qKey in optResult.tfStates) {
              const flipCount = optResult.tfStates[qKey];
              if (flipCount <= 0) continue;
              const tfSubItems = flipTargets.filter(
                (it) => it.type === "truefalse" && it.questionKey === qKey,
              );
              const tfShuffled = shuffleArray(tfSubItems.slice());
              for (let i = 0; i < flipCount && i < tfShuffled.length; i++) {
                execList.push(tfShuffled[i]);
              }
            }

            // Shuffle for fairness (mix MC and T/F)
            flipTargets = shuffleArray(execList);
            phase = 1;
            itemIdx = 0;
            return;
          }
          processItem(skPilotState.itemsPool[itemIdx]);
          itemIdx++;
          // ---------- live pilot progress ----------
          const elapsed_p = Date.now() - (skPilotState.startTime || 0);
          const remain_p = Math.max(0, skPilotState.totalMs - elapsed_p);
          const pct_p = Math.round(
            (itemIdx / skPilotState.itemsPool.length) * 100,
          );
          const remainStr_p =
            remain_p > 60_000
              ? Math.round(remain_p / 1000) + "s"
              : (remain_p / 1000).toFixed(1) + "s";
          updateStatus(
            `Fill ${itemIdx}/${skPilotState.itemsPool.length} (${pct_p}%) ${remainStr_p} left`,
          );
          // ----------------------------------------
        } else {
          // Phase 1: execute pre-calculated flips one at a time
          if (itemIdx >= flipTargets.length) {
            pilotDone();
            return;
          }
          const item = flipTargets[itemIdx];
          const q = findQuestionElementByKey(item.questionKey);
          if (q) {
            if (item.type === "truefalse") {
              for (let b of item.element.querySelectorAll("button")) {
                const txt = b.querySelector(".text-xs")?.textContent?.trim();
                if (txt && txt !== item.saved) {
                  robustClick(b);
                  break;
                }
              }
            } else if (item.type === "essay") {
              const textarea = q.querySelector("textarea");
              if (textarea) {
                const nativeSetter = Object.getOwnPropertyDescriptor(
                  window.HTMLTextAreaElement.prototype,
                  "value",
                ).set;
                const trimmed = item.saved.trim();
                const num = parseFloat(trimmed);
                const isNumber =
                  !isNaN(num) &&
                  isFinite(num) &&
                  !/[a-df-zA-DF-Z]/.test(trimmed);
                let wrongAnswer = "";
                if (isNumber) {
                  const smallOffset = 0.1 + Math.random() * 2.3;
                  if (Math.random() > 0.5) {
                    wrongAnswer = num * -1;
                    if (wrongAnswer === num)
                      wrongAnswer =
                        num +
                        (Math.random() > 0.5 ? smallOffset : -smallOffset);
                  } else {
                    wrongAnswer =
                      num + (Math.random() > 0.5 ? smallOffset : -smallOffset);
                  }
                  wrongAnswer = String(Math.round(wrongAnswer * 100) / 100);
                }
                nativeSetter.call(textarea, wrongAnswer);
                textarea.dispatchEvent(new Event("input", { bubbles: true }));
                textarea.dispatchEvent(new Event("change", { bubbles: true }));
              }
            } else {
              const options = Array.from(
                q.querySelectorAll(".item-answer, .answer-item, li"),
              );
              const pool = options.filter((opt) => {
                const tEl = opt.querySelector(".answer-content") || opt;
                return normalize(getContent(tEl)) !== item.saved;
              });
              if (pool.length > 0)
                robustClick(pool[Math.floor(Math.random() * pool.length)]);
            }
          }
          itemIdx++;
          // ---------- live flip progress ----------
          const elapsed_f = Date.now() - (skPilotState.startTime || 0);
          const remain_f = Math.max(0, skPilotState.totalMs - elapsed_f);
          const pct_f = Math.round((itemIdx / flipTargets.length) * 100);
          const remainStr_f =
            remain_f > 60_000
              ? Math.round(remain_f / 1000) + "s"
              : (remain_f / 1000).toFixed(1) + "s";
          updateStatus(
            `Flip ${itemIdx}/${flipTargets.length} (${pct_f}%) ${remainStr_f} left`,
          );
          // ----------------------------------------
        }

        // Time limit check with 5s buffer
        const elapsed = Date.now() - (skPilotState.startTime || 0);
        if (elapsed >= skPilotState.totalMs + 5000) {
          clearInterval(pilotInterval);
          pilotInterval = null;
          btn.innerText = "▶ PILOT";
          btn.classList.remove("active");
          setPilotActive(false);
          if (skPilotState.autoSubmit) {
            updateStatus("Time limit reached. Submitting...");
            skPilotState = null;
            window.skSubmit();
          } else {
            updateStatus("Time limit reached. Pilot stopped.");
            skPilotState = null;
          }
        }
      }, perItem);
    };

    // --- File Sync ---
    window.skExportToFile = function () {
      const db = localStorage.getItem(DB_KEY);
      if (!db || db === "{}") {
        alert("Bộ nhớ hiện tại trống rỗng, không có dữ liệu để xuất!");
        return;
      }
      try {
        const blob = new Blob([db], {
          type: "application/json;charset=utf-8;",
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", `skappa_azota_backup.json`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        updateStatus("Exported File!");
      } catch (e) {
        console.error(e);
        alert("Gặp lỗi trong quá trình xuất file!");
      }
    };

    window.skImportFromFile = function () {
      const fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.accept = ".json";

      fileInput.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
          try {
            const jsonStr = event.target.result;
            const parsed = JSON.parse(jsonStr);

            if (typeof parsed === "object" && parsed !== null) {
              const currentDB = getDB();
              const mergedDB = Object.assign({}, currentDB, parsed);
              saveDB(mergedDB);

              resetAnswersUI();
              alert(
                `Đồng bộ file thành công! Đã nạp ${Object.keys(parsed).length} câu hỏi.`,
              );
              updateStatus("Imported File!");
            } else {
              alert("Cấu trúc file JSON backup không đúng định dạng!");
            }
          } catch (err) {
            console.error(err);
            alert("File được chọn bị lỗi cấu trúc!");
          }
        };
        reader.readAsText(file, "UTF-8");
      };
      fileInput.click();
    };

    // --- Đúng/Sai & Tự luận helpers ---
    window.skFillTF = function (mode) {
      const questions = getQuestions();
      let filled = 0;

      questions.forEach((q) => {
        if (detectQuestionType(q) !== "truefalse") return;
        const subItems = q.querySelectorAll(".item-answer");
        subItems.forEach((item) => {
          const btns = item.querySelectorAll("button");
          for (let btn of btns) {
            const txt = btn.querySelector(".text-xs")?.textContent?.trim();
            if (
              (mode === "dung" && txt === "Đúng") ||
              (mode === "sai" && txt === "Sai")
            ) {
              btn.click();
              filled++;
              break;
            }
          }
        });
      });

      updateStatus(`Filled ${filled} TF answers (${mode})!`);
    };

    window.skFillTFPtn = function () {
      const questions = getQuestions();
      const patternStr = (
        document.getElementById("sk-pattern").value || "ABCD"
      ).toUpperCase();
      let filled = 0;

      questions.forEach((q, idx) => {
        if (detectQuestionType(q) !== "truefalse") return;
        const char = patternStr[idx % patternStr.length];
        const fillDung = char === "A" || char === "C";

        const subItems = q.querySelectorAll(".item-answer");
        subItems.forEach((item) => {
          const btns = item.querySelectorAll("button");
          for (let btn of btns) {
            const txt = btn.querySelector(".text-xs")?.textContent?.trim();
            if ((fillDung && txt === "Đúng") || (!fillDung && txt === "Sai")) {
              btn.click();
              filled++;
              break;
            }
          }
        });
      });

      updateStatus(`Filled ${filled} TF answers (pattern)!`);
    };

    window.skEssayDraft = function () {
      const questions = getQuestions();
      let filled = 0;

      questions.forEach((q) => {
        if (detectQuestionType(q) !== "essay") return;
        const textarea = q.querySelector("textarea");
        if (textarea) {
          const draft = String(Math.round(Math.random() * 10000) / 100);
          textarea.value = draft;
          textarea.dispatchEvent(new Event("input", { bubbles: true }));
          textarea.dispatchEvent(new Event("change", { bubbles: true }));
          filled++;
        }
      });

      updateStatus(`Filled ${filled} essay drafts!`);
    };
    // --- Quick Fill Automator ---
    window.skRun = function (mode) {
      if (window._skRunBusy) {
        updateStatus("Busy...");
        return;
      }
      window._skRunBusy = true;
      const questions = getQuestions();
      const patternStr = (
        document.getElementById("sk-pattern").value || "ABCD"
      ).toUpperCase();
      let i = 0;
      updateStatus("Running...");

      const interval = setInterval(() => {
        if (i >= questions.length) {
          updateStatus("Process Complete");
          window._skRunBusy = false;
          return clearInterval(interval);
        }
        updateStatus(`Running ${i + 1}/${questions.length}...`);

        const q = questions[i];
        const type = detectQuestionType(q);

        if (type === "truefalse") {
          const char =
            mode === "ptn" ? patternStr[i % patternStr.length] : null;
          const fillDung = char
            ? char === "A" || char === "C"
            : mode === "random"
              ? Math.random() > 0.5
              : mode === 0 || mode === 2;

          const subItems = q.querySelectorAll(".item-answer");
          subItems.forEach((item) => {
            const btns = item.querySelectorAll("button");
            // random: pick random btn
            if (mode === "random") {
              const idx = Math.floor(Math.random() * btns.length);
              if (btns[idx]) btns[idx].click();
            } else {
              for (let btn of btns) {
                const txt = btn.querySelector(".text-xs")?.textContent?.trim();
                if (
                  (fillDung && txt === "Đúng") ||
                  (!fillDung && txt === "Sai")
                ) {
                  btn.click();
                  break;
                }
              }
            }
          });
          i++;
          return;
        }

        if (type === "essay") {
          const textarea = q.querySelector("textarea");
          if (textarea) {
            const draft = String(Math.round(Math.random() * 10000) / 100);
            textarea.value = draft;
            textarea.dispatchEvent(new Event("input", { bubbles: true }));
            textarea.dispatchEvent(new Event("change", { bubbles: true }));
          }
          i++;
          return;
        }

        // Multiple choice
        const items = q.querySelectorAll(
          ".answer-item, .item-answer, li, .radio-box",
        );
        let idx;

        if (mode === "ptn") {
          const char = patternStr[i % patternStr.length];
          idx = char ? char.charCodeAt(0) - 65 : 0;
        } else if (mode === "random") {
          idx = Math.floor(Math.random() * Math.min(items.length, 4));
        } else {
          idx = mode;
        }

        if (items[idx]) {
          items[idx].scrollIntoView({ behavior: "instant", block: "center" });
          items[idx].click();
        }
        i++;
      }, 100);
    };

    // --- Force Submit ---
    window.skSubmit = function () {
      // ---------- safety check ----------
      const qsSubmit = getQuestions();
      const totalSub = qsSubmit.length;
      const answeredSub = qsSubmit.filter((q) => {
        const selected =
          q.querySelector(
            '.selected-answer, .border-selected-answer, .selected, button[aria-pressed="true"]',
          ) || q.querySelector("textarea:not(:placeholder-shown)");
        return !!selected;
      }).length;
      const rate =
        totalSub > 0 ? Math.round((answeredSub / totalSub) * 100) : 0;
      if (rate < 50) {
        if (
          !confirm(
            `⚠️ Chỉ ${answeredSub}/${totalSub} câu (${rate}%) có đáp án. Nộp bài tiếp?`,
          )
        ) {
          updateStatus(`Submit cancelled (${rate}% filled).`);
          return;
        }
      }
      // --------------------------------
      updateStatus("Trying to submit...");
      const mainBtn = Array.from(document.querySelectorAll("button")).find(
        (b) =>
          b.innerText.includes("Nộp bài") &&
          (b.innerHTML.includes("svg") || b.classList.contains("btn-primary")),
      );

      if (!mainBtn) {
        updateStatus("Submit button not found");
        return;
      }
      mainBtn.click();

      let attempts = 0;
      const checkModal = setInterval(() => {
        const confirmBtn = Array.from(
          document.querySelectorAll(
            "app-coazt-confirm-exam-dialog button.btn-primary, .modal-footer button.btn-primary",
          ),
        ).find((btn) => btn.textContent.includes("Nộp bài"));
        if (confirmBtn) {
          clearInterval(checkModal);
          confirmBtn.click();
          updateStatus("SUBMITTED!");
        }
        if (++attempts > 20) clearInterval(checkModal);
      }, 20);
    };

    // --- AI Auto Answer (phiên bản ai-builtin) ---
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
            .map((m) => String(m.name || "").replace(/^models\//, ""))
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
          .replace(/\s+/g, " ")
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
      return out.join("\n");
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

    // --- 6. Tiện ích & Event Binding ---
    function updateStatus(msg) {
      document.getElementById("sk-status").innerText = msg;
    }

    // Parse strings like "3m43", "3h", "10" (seconds) into milliseconds
    function parsePilotTime(str) {
      if (!str) return 0;
      str = str.trim().toLowerCase();

      // plain integer -> seconds
      if (/^\d+$/.test(str)) {
        return parseInt(str, 10) * 1000;
      }

      // match patterns like 3h, 3m43s, 2m, 45s, 1h2m3s
      const re = /(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/;
      const m = str.match(re);
      if (!m) return 0;

      const h = parseInt(m[1] || "0", 10);
      const mm = parseInt(m[2] || "0", 10);
      const s = parseInt(m[3] || "0", 10);
      return (h * 3600 + mm * 60 + s) * 1000;
    }

    // Parse composite pilot input: formats: "30" or "30,50" or ",30" (time,percent)
    // returns { totalMs, percent (0..100), percentProvided }
    function parsePilotInput(raw) {
      const out = {
        totalMs: 0,
        percent: 100,
        percentProvided: false,
        autoSubmit: true,
        tfFormula: [0.25, 0.5, 0.75, 1],
      };
      if (!raw || !raw.trim()) return out;
      const s = raw.trim();
      const parts = s.split(",").map((p) => p.trim());
      const timePart = parts[0] || "";
      const percPart = parts.length > 1 ? parts[1] : null;
      const submitPart = parts.length > 2 ? parts[2] : null;
      const formulaPart = parts.length > 3 ? parts[3] : null;

      // parse time
      if (timePart) {
        out.totalMs = parsePilotTime(timePart);
      }

      if (percPart != null) {
        out.percentProvided = true;
        let rawP = percPart.replace(/[%\s]/g, "");
        let v = parseFloat(rawP);
        if (isNaN(v)) v = 100;
        v = Math.abs(v);
        if (v > 100) v = v / 100;
        if (v < 0) v = -v;
        out.percent = Math.max(0, Math.min(100, v));
      }

      // parse auto-submit flag: 1 = auto-submit, 0 = just stop
      // default: true if no time specified, false if time specified
      if (submitPart != null && submitPart !== "") {
        out.autoSubmit = submitPart === "1";
      } else {
        out.autoSubmit = out.totalMs <= 0;
      }

      // parse T/F scoring formula
      if (formulaPart) {
        const fp = formulaPart.trim().toLowerCase();
        if (fp === "equal") {
          out.tfFormula = [0.25, 0.5, 0.75, 1];
        } else if (fp === "tapered") {
          out.tfFormula = [0.1, 0.25, 0.5, 1];
        } else {
          const nums = fp
            .split(";")
            .map((n) => parseFloat(n.trim()))
            .filter((n) => !isNaN(n));
          if (nums.length > 0) out.tfFormula = nums;
        }
      }

      return out;
    }

    // Shuffle helper
    function shuffleArray(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = a[i];
        a[i] = a[j];
        a[j] = t;
      }
      return a;
    }

    // Apply saved answer(s) from DB to a single question element
    function applySavedToQuestion(q) {
      try {
        const db = getDB();
        const type = detectQuestionType(q);

        if (type === "truefalse") {
          const subItems = q.querySelectorAll(".item-answer");
          subItems.forEach((item) => {
            const subPart = getSubPart(item);
            if (!subPart) return;
            const baseKey = getQuestionKey(q);
            const itemKey = `${baseKey}_${subPart}`;
            const saved = db[itemKey];
            if (!saved) return;

            const btns = item.querySelectorAll("button");
            for (let btn of btns) {
              const txt = btn.querySelector(".text-xs")?.textContent?.trim();
              if (txt === saved) {
                if (!btn.classList.contains("selected-answer"))
                  robustClick(btn);
                return;
              }
            }
          });
          return;
        }

        if (type === "essay") {
          const key = getQuestionKey(q);
          const saved = db[key];
          if (!saved) return;
          const textarea = q.querySelector("textarea");
          if (textarea) {
            if (textarea.value !== saved) {
              textarea.value = saved;
              textarea.dispatchEvent(new Event("input", { bubbles: true }));
              textarea.dispatchEvent(new Event("change", { bubbles: true }));
            }
          }
          return;
        }

        // Multiple choice
        const key = getQuestionKey(q);
        const saved = db[key];
        if (!saved) return;

        const options = [
          ...q.querySelectorAll(".item-answer, .answer-item, li"),
        ];
        const best = findBest(options, saved);
        if (best) {
          if (!best.style.backgroundColor.includes("rgba(0, 255, 136")) {
            robustClick(best);
            best.style.backgroundColor = "rgba(0,255,136,0.25)";
          }
        }
      } catch (e) {
        console.warn("applySavedToQuestion error", e);
      }
    }

    // Robust click helper: tries to click the most likely interactive child and
    // dispatches a synthetic click event to help frameworks that listen to DOM events.
    function robustClick(el) {
      if (!el) return;
      try {
        const clickable = el.querySelector("button, input, label") || el;
        if (clickable.scrollIntoView)
          clickable.scrollIntoView({ behavior: "instant", block: "center" });
        // try native click
        try {
          clickable.click();
        } catch {
          /* fallthrough */
        }
        // dispatch an explicit event as well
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

    function findQuestionElementByKey(key) {
      const qs = getQuestions();
      for (let q of qs) {
        const k = getQuestionKey(q);
        if (k === key) return q;
      }
      return null;
    }

    // Check whether a question currently has the correct answer applied.
    // "Correct" means the student's selected/entered answer matches the saved DB
    // answer (using the same matching logic as review/fill).
    function isQuestionDoneCorrectly(q) {
      try {
        const db = getDB();
        const type = detectQuestionType(q);

        if (type === "truefalse") {
          const subItems = q.querySelectorAll(".item-answer");
          for (let item of subItems) {
            const subPart = getSubPart(item);
            if (!subPart) return false; // can't determine
            const baseKey = getQuestionKey(q);
            const itemKey = `${baseKey}_${subPart}`;
            const saved = db[itemKey];
            if (!saved) return false;

            const selectedBtn =
              item.querySelector(".selected-answer") ||
              item.querySelector(".border-selected-answer") ||
              item.querySelector(".selected") ||
              item.querySelector('button[aria-pressed="true"]');
            if (!selectedBtn) return false;
            const txt = (
              selectedBtn.querySelector(".text-xs")?.textContent ||
              selectedBtn.textContent ||
              ""
            ).trim();
            if (!txt) return false;
            if (txt !== saved) return false;
          }
          return true;
        }

        if (type === "essay") {
          const key = getQuestionKey(q);
          const saved = db[key];
          if (!saved) return false;
          const textarea = q.querySelector("textarea");
          if (!textarea) return false;
          const cur = textarea.value || "";
          if (!cur) return false;
          // use fuzzy matching as in findBest
          return match(cur, saved) || normalize(cur) === normalize(saved);
        }

        // multiple choice
        const key = getQuestionKey(q);
        const saved = db[key];
        if (!saved) return false;

        const selected =
          q
            .querySelector(".border-selected-answer")
            ?.closest(".item-answer, .answer-item") ||
          q.querySelector(".selected") ||
          q.querySelector(".answer-item.selected") ||
          q.querySelector(".item-answer.selected");
        if (!selected) return false;
        const targetEl = selected.querySelector(".answer-content") || selected;
        const curTxt = getContent(targetEl) || "";
        return match(curTxt, saved) || normalize(curTxt) === normalize(saved);
      } catch (e) {
        console.warn("isQuestionDoneCorrectly error", e);
        return false;
      }
    }

    document.getElementById("pilotBtn").onclick = window.togglePilot;
    document.getElementById("learnBtn").onclick = window.skLearn;
    document.getElementById("reviewBtn").onclick = window.skReview;
    document.getElementById("exportBtn").onclick = window.skExportToFile;
    document.getElementById("importBtn").onclick = window.skImportFromFile;
    // Nút thu nhỏ: panel → icon ⚡
    document.getElementById("sk-minimize").onclick = () => hidePanel();

    document.getElementById("dumpBtn").onclick = () => {
      console.log("Azota Memory Database:", getDB());
      alert("Check Console (F12) to see data!");
    };
    document.getElementById("clearBtn").onclick = () => {
      if (confirm("Xóa toàn bộ đáp án đã học?")) {
        localStorage.removeItem(DB_KEY);
        resetAnswersUI();
        updateStatus("Database Cleared");
      }
    };

    // --- AI Auto Answer: nạp config + gắn sự kiện ---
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

    // --- Info icon click-to-toggle ---
    document.querySelector(".sk-info-icon")?.addEventListener("click", (e) => {
      e.currentTarget.classList.toggle("active");
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".sk-info-icon")) {
        document
          .querySelectorAll(".sk-info-icon.active")
          .forEach((el) => el.classList.remove("active"));
      }
    });

    // --- 7. Phím tắt (desktop / bàn phím Bluetooth) ---
    document.addEventListener("keydown", (e) => {
      if (e.code === "Backquote") togglePanel();
      // Alt+L = Learn, Alt+R = Review, Alt+P = Pilot, Alt+S = Submit, Alt+A = AI Answer
      if (e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
        switch (e.key.toLowerCase()) {
          case "l":
            e.preventDefault();
            window.skLearn();
            break;
          case "r":
            e.preventDefault();
            window.skReview();
            break;
          case "p":
            e.preventDefault();
            window.togglePilot();
            break;
          case "s":
            e.preventDefault();
            window.skSubmit();
            break;
          case "a":
            e.preventDefault();
            window.skAIAnswer();
            break;
        }
      }
    });

    // --- 8. Auto-detect page type on load ---
    function detectAndAdapt() {
      if (isResultPage()) {
        document.getElementById("sk-title-text").innerHTML =
          '⚡SKAPPA RESULT <span class="sk-ver">v15.4.0</span>';
        document.getElementById("learnBtn").innerHTML = "🧠 LEARN";
        document.getElementById("reviewBtn").innerHTML = "🎯 HIGHLIGHT";
        updateStatus("■ Result page · – thu nhỏ");
      } else {
        updateStatus("■ – thu nhỏ · ⚡ mở lại");
      }
    }

    detectAndAdapt();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
