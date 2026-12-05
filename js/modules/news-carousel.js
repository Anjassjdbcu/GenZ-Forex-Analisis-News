(() => {
  "use strict";

  const STYLE_ID = "gfxc-news-carousel-style";
  const CAROUSEL_ID = "gfxc-news-swiper-root";

  const state = {
    loading: false,
    lastUpdated: null,
    slide1News: [
      {
        impact: "HIGH IMPACT",
        currency: "USD • XAU/USD",
        time: "Cabang Data NVIDIA",
        title: "Saringan Data Makro Utama (CPI / NFP / FOMC / PPI)",
        summary: "Cabang Data NVIDIA menyaring rilis inflasi, tenaga kerja AS, dan kebijakan suku bunga The Fed yang menggerakkan DXY & Emas.",
      },
      {
        impact: "HIGH IMPACT",
        currency: "USD • EUR/USD",
        time: "Cabang Data NVIDIA",
        title: "Pergerakan Imbal Hasil Obligasi AS (US10Y) & Likuiditas Dolar",
        summary: "Pemantauan perubahan ekspektasi suku bunga bank sentral dan rilis data ekonomi utama menjelang sesi New York.",
      },
    ],
    slide2News: [
      {
        impact: "HIGH IMPACT",
        currency: "GLOBAL • GOLD",
        time: "Cabang Data NVIDIA",
        title: "Sentimen Geopolitik & Permintaan Aset Safe-Haven Global",
        summary: "Cabang Data NVIDIA menyaring katalis geopolitik, cadangan emas bank sentral, dan pergeseran sentimen risk-on / risk-off.",
      },
      {
        impact: "MEDIUM-HIGH",
        currency: "GBP • JPY • INDEX",
        time: "Cabang Data NVIDIA",
        title: "Pernyataan Pejabat Bank Sentral (ECB, BoE, BoJ) & Volatilitas Sesi",
        summary: "Ringkasan pernyataan pejabat moneter global yang memicu lonjakan volatilitas pada sesi London hingga awal sesi Amerika.",
      },
    ],
    fourAiSummaries: [
      {
        id: "gemini",
        name: "AI 1 • Gemini 4 Hydrogen",
        badge: "Makro & DXY",
        text: "Siap merangkum korelasi DXY terhadap XAU/USD dan pair mayor dari data berita aktif.",
      },
      {
        id: "gpt",
        name: "AI 2 • GPT-6 Astra",
        badge: "Volatilitas",
        text: "Siap memetakan skenario lonjakan volatilitas dan reaksi harga saat rilis berita.",
      },
      {
        id: "claude",
        name: "AI 3 • Claude Latest",
        badge: "Sentimen & Risiko",
        text: "Siap mengevaluasi sentimen risk-on/risk-off serta risiko pasar global.",
      },
      {
        id: "nvidia_data",
        name: "AI 4 • NVIDIA Cabang Data",
        badge: "Ambil & Saring Data",
        text: "Mengambil & menyaring data berita Slide 1-2 sekaligus memberi ringkasan ke-4.",
      },
    ],
    nvidiaBranch: {
      feederLabel: "1) Cabang Data NVIDIA • Ambil & saring berita pasar global (Slide 1 & 2)",
      branch1Label: "2) Cabang Ringkas NVIDIA #1 (Nemotron Ultra 253B) • Gabung & validasi 4 AI",
      branch2Label: "3) Cabang Ringkas NVIDIA #2 (Nemotron Super 49B v1.5) • Perjelas kesimpulan akhir",
      status: "1 Key NVIDIA → 3 Cabang (6 AI)",
      finalSummary:
        "Wadah ringkasan akhir aktif. Cukup 1 API Key NVIDIA akan membuka 3 cabang otomatis: 1 cabang mengambil & menyaring data berita, lalu bersama Gemini 4 Hydrogen, GPT-6 Astra, dan Claude membuat 4 ringkasan awal, kemudian 2 cabang terbaik NVIDIA menyatukan dan memperjelas hasil akhirnya di kotak ini.",
    },
  };

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      #${CAROUSEL_ID} {
        width: 100%;
        box-sizing: border-box;
        margin-top: 10px;
      }

      /* Track geser horizontal tanpa scrollbar & tanpa indikator angka 1/3 */
      .gfxc-news-track {
        display: flex;
        flex-direction: row;
        overflow-x: auto;
        overflow-y: hidden;
        scroll-snap-type: x mandatory;
        scroll-behavior: smooth;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none;
        -ms-overflow-style: none;
        gap: 12px;
        border-radius: 18px;
      }
      .gfxc-news-track::-webkit-scrollbar {
        display: none;
        width: 0;
        height: 0;
      }

      .gfxc-news-slide {
        flex: 0 0 100%;
        width: 100%;
        min-width: 100%;
        box-sizing: border-box;
        scroll-snap-align: start;
        scroll-snap-stop: always;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.14);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border-radius: 18px;
        padding: 14px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .gfxc-slide-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding-bottom: 6px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      }

      .gfxc-slide-title {
        font-size: 13px;
        font-weight: 700;
        letter-spacing: 0.2px;
      }

      .gfxc-ai-filter-pill {
        font-size: 10px;
        font-weight: 700;
        padding: 3px 8px;
        border-radius: 999px;
        background: rgba(16, 185, 129, 0.18);
        color: #34d399;
        border: 1px solid rgba(16, 185, 129, 0.35);
        white-space: nowrap;
      }

      .gfxc-news-item-card {
        background: rgba(15, 23, 42, 0.32);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 13px;
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .gfxc-news-meta {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        font-size: 10px;
      }

      .gfxc-impact-badge {
        background: rgba(244, 63, 94, 0.2);
        color: #fda4af;
        border: 1px solid rgba(244, 63, 94, 0.4);
        padding: 2px 7px;
        border-radius: 6px;
        font-weight: 700;
      }

      .gfxc-curr-tag {
        opacity: 0.85;
        font-weight: 600;
      }

      .gfxc-news-item-title {
        font-size: 13px;
        font-weight: 700;
        line-height: 1.35;
      }

      .gfxc-news-item-desc {
        font-size: 11.5px;
        line-height: 1.45;
        opacity: 0.82;
      }

      .gfxc-4ai-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }
      @media (max-width: 380px) {
        .gfxc-4ai-grid {
          grid-template-columns: 1fr;
        }
      }

      .gfxc-ai-mini-card {
        background: rgba(15, 23, 42, 0.35);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 11px;
        padding: 9px 10px;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .gfxc-ai-mini-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 4px;
        font-size: 10.5px;
        font-weight: 700;
      }

      .gfxc-ai-mini-sub {
        font-size: 9.5px;
        opacity: 0.72;
      }

      .gfxc-ai-mini-body {
        font-size: 11px;
        line-height: 1.4;
        opacity: 0.88;
      }

      .gfxc-nvidia-master-slot {
        background: linear-gradient(145deg, rgba(16, 185, 129, 0.15), rgba(6, 78, 59, 0.3));
        border: 1px solid rgba(52, 211, 153, 0.45);
        border-radius: 14px;
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 7px;
      }

      .gfxc-nvidia-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        flex-wrap: wrap;
      }

      .gfxc-nvidia-badge {
        background: #10b981;
        color: #022c22;
        font-size: 10px;
        font-weight: 800;
        padding: 3px 8px;
        border-radius: 6px;
        letter-spacing: 0.3px;
      }

      .gfxc-nvidia-models {
        font-size: 10px;
        opacity: 0.85;
        line-height: 1.4;
      }

      .gfxc-nvidia-final-text {
        font-size: 12px;
        line-height: 1.5;
        font-weight: 500;
        white-space: pre-line;
      }

      .gfxc-run-ai-btn {
        align-self: flex-end;
        background: rgba(16, 185, 129, 0.22);
        color: #6ee7b7;
        border: 1px solid rgba(52, 211, 153, 0.45);
        border-radius: 8px;
        padding: 6px 11px;
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
      }
      .gfxc-run-ai-btn:disabled {
        opacity: 0.6;
        cursor: wait;
      }
    `;
    document.head.appendChild(style);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getSbClient() {
    if (window.GenzDB?.sb) return window.GenzDB.sb;
    if (window.supabaseClient) return window.supabaseClient;
    if (window.sb && typeof window.sb.auth === "object") return window.sb;
    if (window.supabase?.createClient && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
      return window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
    }
    return null;
  }

  async function loadKeysAndSavedNews() {
    const sb = getSbClient();
    const keys = {};
    if (!sb) return keys;

    try {
      const { data } = await sb.from("ai_keys").select("id, api_key");
      if (Array.isArray(data)) {
        data.forEach((row) => {
          if (row.id && row.api_key && !String(row.api_key).startsWith("TEMPEL_")) {
            keys[row.id] = String(row.api_key).trim();
          }
        });
      }
    } catch (_) {}

    try {
      const { data: newsRows } = await sb
        .from("ai_news")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(6);

      if (Array.isArray(newsRows) && newsRows.length > 0) {
        const mapped = newsRows.map((n) => ({
          impact: n.impact || "HIGH IMPACT",
          currency: n.currency || n.pair || "USD • GLOBAL",
          time: n.time_label || "Cabang Data NVIDIA",
          title: n.title || n.headline || "Update Berita Pasar Global",
          summary: n.summary || n.ai_summary || n.description || "",
        }));
        state.slide1News = mapped.slice(0, Math.ceil(mapped.length / 2));
        if (mapped.length > 1) {
          state.slide2News = mapped.slice(Math.ceil(mapped.length / 2));
        }
      }
    } catch (_) {}

    return keys;
  }

  async function callNvidiaBranch(nvidiaSingleKey, models, systemPrompt, userPrompt, maxTokens = 450) {
    for (const model of models) {
      try {
        const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${nvidiaSingleKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
            temperature: 0.25,
            max_tokens: maxTokens,
          }),
        });
        if (!res.ok) continue;
        const json = await res.json();
        const text = json.choices?.[0]?.message?.content?.trim();
        if (text) return text;
      } catch (_) {}
    }
    return "";
  }

  async function callGemini4Hydrogen(apiKey, prompt) {
    const models = ["gemini-4-hydrogen", "gemini-3.5-pro", "gemini-2.5-pro", "gemini-2.5-flash"];
    for (const model of models) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
            }),
          }
        );
        if (!res.ok) continue;
        const data = await res.json();
        const txt = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (txt) return txt;
      } catch (_) {}
    }
    return "";
  }

  async function callGpt6Astra(apiKey, prompt) {
    const models = ["gpt-6-astra", "gpt-5.2", "gpt-5", "gpt-4.1", "gpt-4o"];
    for (const model of models) {
      try {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            messages: [{ role: "user", content: prompt }],
            max_tokens: 200,
          }),
        });
        if (!res.ok) continue;
        const data = await res.json();
        const txt = data.choices?.[0]?.message?.content?.trim();
        if (txt) return txt;
      } catch (_) {}
    }
    return "";
  }

  async function callClaudeLatest(apiKey, prompt) {
    const models = ["claude-sonnet-4-6", "claude-opus-4-6", "claude-sonnet-4-20250514", "claude-3-7-sonnet-latest"];
    for (const model of models) {
      try {
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
            "anthropic-dangerous-direct-browser-access": "true",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            max_tokens: 200,
            messages: [{ role: "user", content: prompt }],
          }),
        });
        if (!res.ok) continue;
        const data = await res.json();
        const txt = data.content?.[0]?.text?.trim();
        if (txt) return txt;
      } catch (_) {}
    }
    return "";
  }

  async function runSixAiPipeline() {
    if (state.loading) return;
    state.loading = true;
    renderCarouselContent();

    const keys = await loadKeysAndSavedNews();
    const geminiKey = keys.gemini_api_key || keys.google_ai_key || "";
    const openaiKey = keys.openai_api_key || "";
    const claudeKey = keys.claude_api_key || keys.anthropic_api_key || "";
    // Cukup 1 API Key NVIDIA untuk membuka semua 3 cabang NVIDIA
    const nvidiaSingleKey = keys.nvidia_api_key || "";

    // CABANG 1 DARI 1 KEY NVIDIA: Mengambil & Menyaring Data Berita Pasar Global (Slide 1 & 2)
    if (nvidiaSingleKey) {
      const todayStr = new Date().toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });

      const currentContext = [...state.slide1News, ...state.slide2News]
        .map((n) => `- [${n.currency}] ${n.title}: ${n.summary}`)
        .join("\n");

      const dataFeedRaw = await callNvidiaBranch(
        nvidiaSingleKey,
        [
          "nvidia/llama-3.1-nemotron-ultra-253b-v1",
          "nvidia/llama-3.3-nemotron-super-49b-v1.5",
          "meta/llama-3.3-70b-instruct",
        ],
        "Anda adalah Cabang Data NVIDIA (Global Market Data Feeder) untuk GenZ Forex. Saring 4 berita makro forex, emas (XAU/USD), dan pasar global paling berdampak hari ini. Balas HANYA JSON valid.",
        `Tanggal: ${todayStr}\nKonteks berita tersimpan:\n${currentContext}\n\nHasilkan JSON array berisi 4 item berita dengan format persis: [{"impact":"HIGH IMPACT","currency":"USD • XAU/USD","title":"...","summary":"..."}]`,
        550
      );

      if (dataFeedRaw) {
        try {
          const jsonMatch = dataFeedRaw.match(/\[[\s\S]*\]/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            if (Array.isArray(parsed) && parsed.length >= 2) {
              const formatted = parsed.slice(0, 4).map((item) => ({
                impact: item.impact || "HIGH IMPACT",
                currency: item.currency || "USD • GLOBAL",
                time: "Cabang Data NVIDIA",
                title: item.title || "Update Pasar Global",
                summary: item.summary || "",
              }));
              state.slide1News = formatted.slice(0, 2);
              state.slide2News = formatted.slice(2, 4).length ? formatted.slice(2, 4) : formatted.slice(0, 2);
            }
          }
        } catch (_) {}
      }
    }

    const combinedHeadlines = [...state.slide1News, ...state.slide2News]
      .map((item, i) => `${i + 1}. [${item.currency}] ${item.title}: ${item.summary}`)
      .join("\n");

    // 4 AI MEMBERI RINGKASAN AWAL (Gemini 4 Hydrogen, GPT-6 Astra, Claude Latest, NVIDIA Cabang Data)
    await Promise.allSettled([
      (async () => {
        if (!geminiKey) return;
        const txt = await callGemini4Hydrogen(
          geminiKey,
          `Anda adalah Gemini 4 Hydrogen. Ringkas dampak berita forex & emas berikut dalam 2 kalimat singkat bahasa Indonesia (fokus DXY & XAU/USD):\n${combinedHeadlines}`
        );
        if (txt) state.fourAiSummaries[0].text = txt;
      })(),

      (async () => {
        if (!openaiKey) return;
        const txt = await callGpt6Astra(
          openaiKey,
          `Anda adalah GPT-6 Astra. Ringkas skenario volatilitas dan reaksi harga dari berita berikut dalam 2 kalimat bahasa Indonesia:\n${combinedHeadlines}`
        );
        if (txt) state.fourAiSummaries[1].text = txt;
      })(),

      (async () => {
        if (!claudeKey) return;
        const txt = await callClaudeLatest(
          claudeKey,
          `Anda adalah Claude versi terbaru. Ringkas sentimen risiko global dan arah arus modal dari berita berikut dalam 2 kalimat bahasa Indonesia:\n${combinedHeadlines}`
        );
        if (txt) state.fourAiSummaries[2].text = txt;
      })(),

      (async () => {
        if (!nvidiaSingleKey) return;
        const txt = await callNvidiaBranch(
          nvidiaSingleKey,
          [
            "nvidia/llama-3.1-nemotron-ultra-253b-v1",
            "meta/llama-3.3-70b-instruct",
          ],
          "Anda adalah Cabang Data NVIDIA (AI ke-4). Berikan ringkasan objektif 2 kalimat bahasa Indonesia atas data berita yang telah Anda saring.",
          combinedHeadlines,
          180
        );
        if (txt) state.fourAiSummaries[3].text = txt;
      })(),
    ]);

    // CABANG 2 & 3 DARI 1 KEY NVIDIA YANG SAMA: Menyatukan & Memperjelas Semua Hasil 4 AI
    const fourSummariesText = state.fourAiSummaries
      .map((a) => `- ${a.name} (${a.badge}): ${a.text}`)
      .join("\n");

    if (nvidiaSingleKey) {
      // Cabang Ringkas NVIDIA #1 (AI ke-5): Menggabungkan & memvalidasi silang 4 AI
      const branchSummary1 = await callNvidiaBranch(
        nvidiaSingleKey,
        [
          "nvidia/llama-3.1-nemotron-ultra-253b-v1",
          "meta/llama-3.3-70b-instruct",
        ],
        "Anda adalah Cabang Ringkas NVIDIA #1 (Global Market Synthesizer). Gabungkan dan validasi silang ringkasan dari Gemini 4 Hydrogen, GPT-6 Astra, Claude Latest, dan NVIDIA Cabang Data.",
        `Data Berita:\n${combinedHeadlines}\n\nRingkasan 4 AI:\n${fourSummariesText}\n\nSusun sintesis menyeluruh dalam bahasa Indonesia.`,
        450
      );

      // Cabang Ringkas NVIDIA #2 (AI ke-6): Memperjelas & menyusun kesimpulan akhir terpadu
      const branchSummary2 = await callNvidiaBranch(
        nvidiaSingleKey,
        [
          "nvidia/llama-3.3-nemotron-super-49b-v1.5",
          "nvidia/llama-3.1-nemotron-ultra-253b-v1",
          "meta/llama-3.3-70b-instruct",
        ],
        "Anda adalah Cabang Ringkas NVIDIA #2 (Executive Clarifier GenZ Forex). Perjelas dan satukan hasil analisis berikut menjadi kesimpulan akhir yang rapi dan mudah dipahami trader.",
        `Hasil Cabang Ringkas NVIDIA #1:\n${branchSummary1 || fourSummariesText}\n\nFormat output dalam 4 poin singkat bahasa Indonesia:\n• Bias Utama Pasar:\n• Pair & Emas (XAU/USD):\n• Katalis Berita Kunci:\n• Catatan Risiko:`,
        420
      );

      const finalOutput = branchSummary2 || branchSummary1;
      if (finalOutput) {
        state.nvidiaBranch.status = "Aktif • 1 Key NVIDIA (3 Cabang)";
        state.nvidiaBranch.finalSummary = finalOutput;
      }
    } else {
      state.nvidiaBranch.status = "Menunggu nvidia_api_key di Supabase";
    }

    state.lastUpdated = new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });
    state.loading = false;
    renderCarouselContent();
  }

  function renderCarouselContent() {
    const root = document.getElementById(CAROUSEL_ID);
    if (!root) return;

    const renderNewsCards = (list) =>
      list
        .map(
          (item) => `
          <div class="gfxc-news-item-card">
            <div class="gfxc-news-meta">
              <span class="gfxc-impact-badge">${escapeHtml(item.impact)}</span>
              <span class="gfxc-curr-tag">${escapeHtml(item.currency)} • ${escapeHtml(item.time)}</span>
            </div>
            <div class="gfxc-news-item-title">${escapeHtml(item.title)}</div>
            <div class="gfxc-news-item-desc">${escapeHtml(item.summary)}</div>
          </div>
        `
        )
        .join("");

    const renderFourAi = () =>
      state.fourAiSummaries
        .map(
          (ai) => `
          <div class="gfxc-ai-mini-card">
            <div class="gfxc-ai-mini-head">
              <span>${escapeHtml(ai.name)}</span>
              <span class="gfxc-ai-mini-sub">${escapeHtml(ai.badge)}</span>
            </div>
            <div class="gfxc-ai-mini-body">${escapeHtml(ai.text)}</div>
          </div>
        `
        )
        .join("");

    root.innerHTML = `
      <div class="gfxc-news-track" aria-label="Slide Berita AI">
        <!-- SLIDE 1: Berita High Impact #1 -->
        <section class="gfxc-news-slide">
          <div class="gfxc-slide-head">
            <span class="gfxc-slide-title">Berita High Impact #1</span>
            <span class="gfxc-ai-filter-pill">Cabang Data NVIDIA • Geser →</span>
          </div>
          ${renderNewsCards(state.slide1News)}
        </section>

        <!-- SLIDE 2: Berita High Impact #2 -->
        <section class="gfxc-news-slide">
          <div class="gfxc-slide-head">
            <span class="gfxc-slide-title">Berita High Impact #2</span>
            <span class="gfxc-ai-filter-pill">Cabang Data NVIDIA • Geser →</span>
          </div>
          ${renderNewsCards(state.slide2News)}
        </section>

        <!-- SLIDE 3 (TERAKHIR): Ringkasan 4 AI + 2 Cabang Ringkas NVIDIA (Total 6 AI) -->
        <section class="gfxc-news-slide">
          <div class="gfxc-slide-head">
            <span class="gfxc-slide-title">Ringkasan 4 AI &amp; Cabang NVIDIA</span>
            <span class="gfxc-ai-filter-pill">${escapeHtml(state.nvidiaBranch.status)}</span>
          </div>

          <div class="gfxc-4ai-grid">
            ${renderFourAi()}
          </div>

          <!-- Wadah Ringkasan Akhir dari 2 Cabang Terbaik NVIDIA -->
          <div id="gfxc-nvidia-final-summary" class="gfxc-nvidia-master-slot">
            <div class="gfxc-nvidia-header">
              <span class="gfxc-nvidia-badge">CABANG 2 AI NVIDIA • KESIMPULAN AKHIR</span>
              <button id="gfxc-refresh-news-ai" class="gfxc-run-ai-btn" ${state.loading ? "disabled" : ""}>
                ${state.loading ? "Membuka Cabang AI..." : "Perbarui 6 AI"}
              </button>
            </div>
            <div class="gfxc-nvidia-models">
              ${escapeHtml(state.nvidiaBranch.feederLabel)}<br/>
              ${escapeHtml(state.nvidiaBranch.branch1Label)}<br/>
              ${escapeHtml(state.nvidiaBranch.branch2Label)}
            </div>
            <div class="gfxc-nvidia-final-text">${escapeHtml(state.nvidiaBranch.finalSummary)}</div>
          </div>
        </section>
      </div>
    `;

    const btn = root.querySelector("#gfxc-refresh-news-ai");
    if (btn) {
      btn.onclick = () => runSixAiPipeline();
    }
  }

  function mountNewsCarousel() {
    if (document.getElementById(CAROUSEL_ID)) return;

    const allElements = Array.from(document.querySelectorAll("div, section"));
    const slot1 = allElements.find(
      (el) =>
        el.children.length === 0 &&
        /slot berita high impact\s*#?1/i.test((el.textContent || "").trim())
    );

    if (slot1) {
      const wrapper = slot1.parentElement?.parentElement || slot1.parentElement;
      if (wrapper && !/kalender ekonomi/i.test(wrapper.firstElementChild?.textContent || "")) {
        wrapper.innerHTML = "";
        const container = document.createElement("div");
        container.id = CAROUSEL_ID;
        wrapper.appendChild(container);
        renderCarouselContent();
        return;
      }
    }

    const headerCard = allElements.find(
      (el) =>
        el.children.length <= 3 &&
        /kalender ekonomi\s*&\s*news/i.test((el.textContent || "").trim())
    );

    if (headerCard && headerCard.parentElement) {
      Array.from(headerCard.parentElement.children).forEach((child) => {
        if (child !== headerCard && /slot berita high impact/i.test(child.textContent || "")) {
          child.remove();
        }
      });

      const container = document.createElement("div");
      container.id = CAROUSEL_ID;
      headerCard.insertAdjacentElement("afterend", container);
      renderCarouselContent();
    }
  }

  function init() {
    injectStyles();
    mountNewsCarousel();

    const observer = new MutationObserver(() => {
      if (!document.getElementById(CAROUSEL_ID)) {
        mountNewsCarousel();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    loadKeysAndSavedNews().then(() => {
      renderCarouselContent();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
