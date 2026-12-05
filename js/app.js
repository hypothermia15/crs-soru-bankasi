import {
  normalizeText,
  prepareBoardMatcher,
  matchAnswer,
  buildMaskedHint,
} from "./matcher.js";
import {
  todayKey,
  addDaysKey,
  loadState,
  saveState,
  touchActivity,
  computeNextSm2,
  previewSm2Intervals,
  enqueueItemsForSrs,
  getDueSrsIds,
  getAcademicTitle,
  exportProgressJson,
  parseImportedProgress,
} from "./srs.js";

const TOPIC_COLORS = {
  bp: "#0f766e",
  dehb: "#0284c7",
  dep: "#be123c",
  kaygi: "#7c3aed",
  oob: "#1d4ed8",
  osb: "#b45309",
  zy: "#9a3412",
};

let DATA = null;
let ITEMS_BY_ID = new Map();
let BOARDS_BY_ID = new Map();
let STATE = loadState();

let ACTIVE_TAB = "boards";
let BOARD_FILTERS = { topic: "all", domain: "all", status: "all", q: "" };
let ATLAS_FILTERS = { q: "", topic: "all", domain: "all", rank: "all", sourceType: "all" };
let ATLAS_LIMIT = 40;

// Active play session state
let PLAY = {
  boardId: null,
  prepared: [],
  foundIds: new Set(),
  hintedIds: new Set(),
  revealedAll: false,
  lastFoundId: null,
  timerEnabled: false,
  timerSeconds: 180,
  timerHandle: null,
};

// Active SM-2 review session state
let SRS_SESSION = {
  queue: [],
  currentId: null,
  flipped: false,
  showHint: false,
  typedStatus: null,
};

let MODAL_ITEM_ID = null;

function $(id) {
  return document.getElementById(id);
}

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeUrl(url) {
  const s = (url || "").trim();
  return /^https?:\/\//i.test(s) ? s : "";
}

function toast(msg) {
  const region = $("toast-region");
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  region.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 0.2s";
    setTimeout(() => el.remove(), 220);
  }, 2600);
}

const THEME_META = { light: "#f7f5f0", sepia: "#f3ead8", dark: "#0e141a" };
const FONT_SCALES = [1, 1.1, 1.2];

function applyTheme(theme) {
  const valid = theme === "dark" || theme === "sepia" ? theme : "light";
  STATE.theme = valid;
  document.documentElement.setAttribute("data-theme", valid);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", THEME_META[valid]);
  document.querySelectorAll("[data-set-theme]").forEach((btn) => {
    const active = btn.dataset.setTheme === valid;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });
  saveState(STATE);
}

function applyFontScale(scale) {
  const val = FONT_SCALES.includes(Number(scale)) ? Number(scale) : 1;
  STATE.fontScale = val;
  document.documentElement.style.setProperty("--font-scale", String(val));
  const btn = $("font-toggle");
  if (btn) {
    btn.classList.toggle("scaled", val > 1);
    btn.title = `Yazı boyutu: %${Math.round(val * 100)} (değiştirmek için tıklayın)`;
  }
  saveState(STATE);
}

function renderMasteryRingSvg(pct, size = 66, strokeWidth = 6) {
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = circ * (1 - clamped / 100);
  const cx = size / 2;
  return `
    <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Genel hakimiyet yüzde ${clamped}">
      <circle cx="${cx}" cy="${cx}" r="${r.toFixed(1)}" fill="none" stroke="var(--border-strong)" stroke-opacity="0.45" stroke-width="${strokeWidth}" />
      <circle cx="${cx}" cy="${cx}" r="${r.toFixed(1)}" fill="none" stroke="var(--primary)" stroke-width="${strokeWidth}"
        stroke-linecap="round" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"
        transform="rotate(-90 ${cx} ${cx})" />
      <text x="${cx}" y="${cx + 4}" text-anchor="middle" fill="var(--ink)" font-family="var(--font-mono)" font-size="${size > 80 ? 18 : 13}" font-weight="700">%${clamped}</text>
    </svg>
  `;
}

function updateGlobalCounters() {
  const dueIds = getDueSrsIds(STATE);
  const dueBadge = $("nav-due-count");
  dueBadge.textContent = dueIds.length;
  dueBadge.classList.toggle("has-due", dueIds.length > 0);

  $("streak-value").textContent = `${STATE.stats.streakDays || 0} gün`;

  // Hero metrics
  const allFound = new Set();
  let startedBoards = 0;
  for (const [, bp] of Object.entries(STATE.boardProgress)) {
    if ((bp.foundIds || []).length > 0) startedBoards++;
    for (const id of bp.foundIds || []) allFound.add(id);
  }
  const totalItems = DATA?.meta?.itemCount || 1536;
  const pct = totalItems > 0 ? Math.round((allFound.size / totalItems) * 100) : 0;
  $("hero-mastered").textContent = allFound.size;
  $("hero-boards-started").textContent = `${startedBoards} / ${DATA.meta.boardCount}`;
  $("hero-srs-due").textContent = dueIds.length;
  const ringEl = $("hero-mastery-ring");
  if (ringEl) ringEl.innerHTML = renderMasteryRingSvg(pct, 64, 5.5);

  renderHeroScope(allFound);
}

function renderHeroScope(allFoundSet) {
  const grid = $("hero-topics-grid");
  if (grid && DATA?.meta?.topics) {
    const foundByTopic = new Map();
    for (const b of DATA.boards) {
      const prog = STATE.boardProgress[b.id];
      const cnt = (prog?.foundIds || []).length;
      if (cnt > 0) {
        foundByTopic.set(b.topicSlug, (foundByTopic.get(b.topicSlug) || 0) + cnt);
      }
    }
    grid.innerHTML = DATA.meta.topics
      .map((t) => {
        const color = TOPIC_COLORS[t.slug] || t.accent || "#0f766e";
        const found = foundByTopic.get(t.slug) || 0;
        const pct = t.itemCount > 0 ? Math.round((found / t.itemCount) * 100) : 0;
        const isActive = BOARD_FILTERS.topic === t.slug;
        return `
          <button type="button" class="hero-topic-card${isActive ? " active" : ""}" data-hero-topic="${esc(t.slug)}" title="${esc(t.title)}">
            <span class="hero-topic-top">
              <span class="hero-topic-dot" style="background:${color}"></span>
              <span class="hero-topic-name">${esc(t.short)}</span>
            </span>
            <span class="hero-topic-meta">
              <span>${t.boardCount} pano · ${t.itemCount} madde</span>
              <span>%${pct}</span>
            </span>
            <span class="hero-topic-bar"><span style="width:${pct}%;background:${color}"></span></span>
          </button>
        `;
      })
      .join("");
  }

  const rankStrip = $("hero-rank-strip");
  if (rankStrip && DATA?.meta?.ranks && !rankStrip.dataset.rendered) {
    const pills = DATA.meta.ranks
      .map(
        (r) =>
          `<span class="rank-ladder-pill r${r.order}">${esc(r.name)} <b>+${r.points}p</b> <span>(${r.count})</span></span>`
      )
      .join("");
    rankStrip.innerHTML = `<div class="rank-ladder-pills">${pills}</div><span class="rank-ladder-note">Birebir alıntı &amp; DOI/PMID · Veriler tarayıcınızda saklanır</span>`;
    rankStrip.dataset.rendered = "1";
  }
}

function switchTab(tab) {
  stopTimer();
  ACTIVE_TAB = tab;
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === (tab === "play" ? "boards" : tab));
  });
  ["boards", "play", "srs", "atlas"].forEach((v) => {
    $(`view-${v}`).classList.toggle("hidden", v !== tab);
  });
  if (tab === "boards") renderBoardsGallery();
  if (tab === "srs") renderSrsView();
  if (tab === "atlas") {
    renderAnalytics();
    renderAtlasList();
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ==================== BOARDS GALLERY ==================== */

function initFiltersUI() {
  const pills = $("topic-pills");
  pills.innerHTML = "";
  const makePill = (slug, label, count, color) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "topic-pill" + (BOARD_FILTERS.topic === slug ? " active" : "");
    btn.dataset.topic = slug;
    btn.innerHTML = color
      ? `<span class="dot" style="background:${color}"></span><span>${esc(label)}</span><span class="badge-mono">${count}</span>`
      : `<span>${esc(label)}</span><span class="badge-mono">${count}</span>`;
    btn.addEventListener("click", () => {
      BOARD_FILTERS.topic = slug;
      pills.querySelectorAll(".topic-pill").forEach((p) =>
        p.classList.toggle("active", p.dataset.topic === slug)
      );
      renderBoardsGallery();
    });
    pills.appendChild(btn);
  };
  makePill("all", "Tümü", DATA.meta.boardCount, null);
  for (const t of DATA.meta.topics) {
    makePill(t.slug, t.short, t.boardCount, TOPIC_COLORS[t.slug] || t.accent);
  }

  // Topic pills & Hero scope cards share filter state
  const heroGrid = $("hero-topics-grid");
  if (heroGrid) {
    heroGrid.addEventListener("click", (e) => {
      const card = e.target.closest("[data-hero-topic]");
      if (!card) return;
      const slug = card.dataset.heroTopic;
      BOARD_FILTERS.topic = BOARD_FILTERS.topic === slug ? "all" : slug;
      $("topic-pills")
        .querySelectorAll(".topic-pill")
        .forEach((p) => p.classList.toggle("active", p.dataset.topic === BOARD_FILTERS.topic));
      renderBoardsGallery();
      $("boards-grid").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  // Domain selects
  for (const selId of ["filter-domain", "srs-add-domain", "atlas-domain"]) {
    const sel = $(selId);
    for (const d of DATA.meta.domains) {
      const opt = document.createElement("option");
      opt.value = d.name;
      opt.textContent = `${d.name} (${d.count})`;
      sel.appendChild(opt);
    }
  }
  // Topic selects for SRS & Atlas
  for (const selId of ["srs-add-topic", "atlas-topic"]) {
    const sel = $(selId);
    for (const t of DATA.meta.topics) {
      const opt = document.createElement("option");
      opt.value = t.slug;
      opt.textContent = `${t.short} (${t.itemCount})`;
      sel.appendChild(opt);
    }
  }
  // Source types for Atlas
  const stSel = $("atlas-source-type");
  for (const st of DATA.meta.sourceTypes) {
    const opt = document.createElement("option");
    opt.value = st.name;
    opt.textContent = `${st.name} (${st.count})`;
    stSel.appendChild(opt);
  }
}

function renderBoardsGallery() {
  updateGlobalCounters();
  const grid = $("boards-grid");
  const qNorm = normalizeText(BOARD_FILTERS.q);

  const filtered = DATA.boards.filter((b) => {
    if (BOARD_FILTERS.topic !== "all" && b.topicSlug !== BOARD_FILTERS.topic) return false;
    if (BOARD_FILTERS.domain !== "all" && b.alan !== BOARD_FILTERS.domain) return false;

    const prog = STATE.boardProgress[b.id];
    const foundCount = (prog?.foundIds || []).length;
    const pct = b.itemCount > 0 ? foundCount / b.itemCount : 0;

    if (BOARD_FILTERS.status === "unstarted" && foundCount > 0) return false;
    if (BOARD_FILTERS.status === "inprogress" && (foundCount === 0 || pct >= 0.8)) return false;
    if (BOARD_FILTERS.status === "completed" && pct < 0.8) return false;

    if (qNorm) {
      const hay = normalizeText(`${b.id} ${b.konu} ${b.alan} ${b.soru}`);
      if (!hay.includes(qNorm)) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h3>Eşleşen pano bulunamadı</h3><p>Filtreleri gevşeterek diğer panoları görüntüleyebilirsiniz.</p></div>`;
    return;
  }

  grid.innerHTML = filtered
    .map((b) => {
      const prog = STATE.boardProgress[b.id];
      const found = (prog?.foundIds || []).length;
      const bestScore = prog?.bestScore || 0;
      const pct = Math.round((found / b.itemCount) * 100);
      const color = TOPIC_COLORS[b.topicSlug] || "#0f766e";
      const rankInfo = found > 0 ? getAcademicTitle(bestScore, b.maxPoints, found, b.itemCount) : null;

      return `
        <button class="board-card" data-board-id="${esc(b.id)}">
          <div>
            <div class="board-card-top">
              <span class="badge badge-topic" style="background:${color}">${esc(b.topicShort)}</span>
              <span class="badge badge-domain">${esc(b.alan)}</span>
              <span class="badge badge-mono">${esc(b.id.toUpperCase())}</span>
            </div>
            <p class="board-card-q" style="margin-top:11px">${esc(b.soru)}</p>
          </div>
          <div class="board-card-foot">
            <div class="board-meta-row">
              <span><strong>${found}</strong> / ${b.itemCount} madde (${pct}%)</span>
              ${
                rankInfo
                  ? `<span class="rank-pill rank-${rankInfo.level}">${esc(rankInfo.title)}</span>`
                  : `<span>${b.maxPoints} maks. puan</span>`
              }
            </div>
            <div class="mini-bar"><div class="mini-bar-fill" style="width:${pct}%"></div></div>
          </div>
        </button>
      `;
    })
    .join("");
}

function getDailyBoardId() {
  const key = todayKey();
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return DATA.boards[hash % DATA.boards.length].id;
}

/* ==================== ACTIVE BOARD PLAY ==================== */

function openBoard(boardId) {
  const board = BOARDS_BY_ID.get(boardId);
  if (!board) return;

  stopTimer();
  const saved = STATE.boardProgress[boardId] || { foundIds: [], bestScore: 0 };

  PLAY = {
    boardId,
    prepared: prepareBoardMatcher(board.items),
    foundIds: new Set(saved.foundIds || []),
    hintedIds: new Set(),
    revealedAll: false,
    lastFoundId: null,
    timerEnabled: $("toggle-timer").checked,
    timerSeconds: 180,
    timerHandle: null,
  };

  ACTIVE_TAB = "play";
  ["boards", "play", "srs", "atlas"].forEach((v) => {
    $(`view-${v}`).classList.toggle("hidden", v !== "play");
  });
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === "boards");
  });

  const color = TOPIC_COLORS[board.topicSlug] || "#0f766e";
  const tb = $("play-topic-badge");
  tb.textContent = board.topicShort;
  tb.style.background = color;
  $("play-domain-badge").textContent = board.alan;
  $("play-id-badge").textContent = board.id.toUpperCase();
  $("play-prompt").textContent = board.soru;
  $("recall-input").value = "";
  $("recall-input").disabled = false;
  $("finish-banner").classList.add("hidden");
  setFeedback("Türkçe veya İngilizce eş anlamlılar kabul edilir. Odaklanmak için / tuşuna basabilirsiniz.", "");

  renderRankLegend(board);
  renderPlayState();

  if (PLAY.timerEnabled) startTimer();
  $("recall-input").focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderRankLegend(board) {
  const legend = $("rank-legend");
  legend.innerHTML = DATA.meta.ranks
    .map((r) => {
      const cnt = board.rankCounts[r.name] || 0;
      if (!cnt) return "";
      return `<span class="rank-pill rank-${r.order}">${esc(r.name)} · ${cnt} madde (+${r.points}p)</span>`;
    })
    .join("");
}

function computeBoardScore(board, foundSet) {
  let score = 0;
  for (const it of board.items) {
    if (foundSet.has(it.id)) score += it.points;
  }
  return score;
}

function persistBoardProgress() {
  const board = BOARDS_BY_ID.get(PLAY.boardId);
  if (!board) return;
  const score = computeBoardScore(board, PLAY.foundIds);
  const prev = STATE.boardProgress[board.id] || { bestScore: 0, foundIds: [] };
  STATE.boardProgress[board.id] = {
    foundIds: [...PLAY.foundIds],
    bestScore: Math.max(prev.bestScore || 0, score),
    lastPlayed: new Date().toISOString(),
  };
  saveState(STATE);
  updateGlobalCounters();
}

function renderPlayState() {
  const board = BOARDS_BY_ID.get(PLAY.boardId);
  if (!board) return;

  const foundCount = PLAY.foundIds.size;
  const total = board.itemCount;
  const score = computeBoardScore(board, PLAY.foundIds);
  const pct = Math.round((foundCount / total) * 100);
  const rank = getAcademicTitle(score, board.maxPoints, foundCount, total);

  $("play-found-count").textContent = foundCount;
  $("play-total-count").textContent = total;
  $("play-score").textContent = score;
  $("play-max-score").textContent = board.maxPoints;
  $("play-progress-fill").style.width = `${pct}%`;

  const rb = $("play-rank-badge");
  rb.textContent = rank.title;
  rb.className = `rank-earned rank-${rank.level}`;

  const container = $("cards-board");
  container.innerHTML = board.items
    .map((it, idx) => {
      const isFound = PLAY.foundIds.has(it.id);
      const isMissed = !isFound && PLAY.revealedAll;
      const isHinted = !isFound && !isMissed && PLAY.hintedIds.has(it.id);
      const justFound = PLAY.lastFoundId === it.id;

      let cls = "answer-slot ";
      if (isFound) cls += "found-slot" + (justFound ? " just-found" : "");
      else if (isMissed) cls += "missed-slot";
      else cls += "hidden-slot";

      const clickable = isFound || isMissed ? `data-evidence-id="${esc(it.id)}" role="button" tabindex="0"` : "";
      const inSrs = Boolean(STATE.srs[it.id]);

      let bodyHtml = "";
      if (isFound || isMissed) {
        bodyHtml = `<div class="slot-body">${esc(it.yanit)}</div>`;
      } else if (isHinted) {
        bodyHtml = `<div class="slot-hint-text">${esc(buildMaskedHint(it.yanit))}</div>`;
      } else {
        bodyHtml = `<div class="slot-hidden-placeholder">#${idx + 1} · Gizli madde</div>`;
      }

      let footHtml = "";
      if (isFound) {
        footHtml = `<div class="slot-foot"><span>✓ Açıldı · Kaynak için tıklayın</span><span>${inSrs ? "🔁 Tekrarda" : esc(it.kaynakTuru)}</span></div>`;
      } else if (isMissed) {
        footHtml = `<div class="slot-foot"><span>Kaçırıldı · Kaynak için tıklayın</span><span>${inSrs ? "🔁 Tekrarda" : esc(it.kaynakTuru)}</span></div>`;
      } else if (isHinted) {
        footHtml = `<div class="slot-foot"><span>İpucu açık (${esc(it.kaynakTuru)})</span><span></span></div>`;
      } else {
        footHtml = `<div class="slot-foot"><span>${esc(it.kaynakTuru)}</span><span></span></div>`;
      }

      return `
        <div class="${cls}" ${clickable}>
          <div class="slot-head">
            <span class="rank-pill rank-${it.rankOrder}">${esc(it.kademe)}</span>
            <span class="slot-pts">+${it.points}p</span>
          </div>
          ${bodyHtml}
          ${footHtml}
        </div>
      `;
    })
    .join("");

  if (foundCount === total || PLAY.revealedAll) {
    showFinishBanner(board, foundCount, score, rank);
  }
}

function showFinishBanner(board, foundCount, score, rank) {
  stopTimer();
  const missedCount = board.itemCount - foundCount;
  const banner = $("finish-banner");
  banner.classList.remove("hidden");
  $("finish-summary").innerHTML =
    missedCount === 0
      ? `Tebrikler! <strong>${board.itemCount}/${board.itemCount}</strong> maddenin tamamını açtınız (<strong>${score} puan · ${esc(rank.title)}</strong>).`
      : `Pano tamamlandı: <strong>${foundCount}/${board.itemCount}</strong> madde açıldı (<strong>${score} puan · ${esc(rank.title)}</strong>). Kaçırılan <strong>${missedCount}</strong> maddeyi kaynaklarıyla inceleyebilir veya tekrar kuyruğuna ekleyebilirsiniz.`;
  $("btn-enqueue-missed").classList.toggle("hidden", missedCount === 0);
}

function setFeedback(text, kind) {
  const el = $("recall-feedback");
  el.textContent = text;
  el.className = "feedback-line" + (kind ? ` ${kind}` : "");
}

function handleRecallSubmit(e) {
  e.preventDefault();
  if (PLAY.revealedAll) return;
  const input = $("recall-input");
  const raw = input.value.trim();
  if (!raw) return;

  const res = matchAnswer(raw, PLAY.prepared, PLAY.foundIds);
  if (res.status === "match") {
    PLAY.foundIds.add(res.item.id);
    PLAY.lastFoundId = res.item.id;
    touchActivity(STATE);
    STATE.stats.totalRevealedCorrect = (STATE.stats.totalRevealedCorrect || 0) + 1;
    persistBoardProgress();
    input.value = "";
    setFeedback(
      `✓ Doğru! "${res.item.yanit}" (${res.item.kademe}, +${res.item.points} puan)`,
      "ok"
    );
    renderPlayState();
  } else if (res.status === "already") {
    setFeedback(`Bu madde zaten açıldı: "${res.item.yanit}". Farklı bir madde deneyin.`, "warn");
    input.select();
  } else if (res.status === "close") {
    setFeedback(
      `Çok yaklaştınız (${res.item.kademe} düzeyinde bir maddeye yakın). Biraz daha açık veya tam klinik terimle yazın.`,
      "warn"
    );
  } else {
    setFeedback(`"${raw}" bu panodaki kalan maddelerle eşleşmedi.`, "err");
    input.classList.remove("shake");
    void input.offsetWidth;
    input.classList.add("shake");
    input.select();
  }
}

function handleHint() {
  const board = BOARDS_BY_ID.get(PLAY.boardId);
  if (!board || PLAY.revealedAll) return;
  // Reveal hint for the easiest unrevealed & unhinted item first
  const candidate = board.items.find((it) => !PLAY.foundIds.has(it.id) && !PLAY.hintedIds.has(it.id));
  if (!candidate) {
    setFeedback("Tüm kalan maddeler için ipuçları zaten açıldı.", "warn");
    return;
  }
  PLAY.hintedIds.add(candidate.id);
  const shortQuote = candidate.alinti.length > 90 ? candidate.alinti.slice(0, 90) + "…" : candidate.alinti;
  setFeedback(`İpucu (${candidate.kademe}): "${shortQuote}"`, "warn");
  renderPlayState();
  $("recall-input").focus();
}

function startTimer() {
  stopTimer();
  const disp = $("timer-display");
  disp.classList.remove("hidden", "urgent");
  const renderTick = () => {
    const m = String(Math.floor(PLAY.timerSeconds / 60)).padStart(2, "0");
    const s = String(PLAY.timerSeconds % 60).padStart(2, "0");
    disp.textContent = `${m}:${s}`;
    disp.classList.toggle("urgent", PLAY.timerSeconds <= 30);
  };
  renderTick();
  PLAY.timerHandle = setInterval(() => {
    PLAY.timerSeconds--;
    renderTick();
    if (PLAY.timerSeconds <= 0) {
      stopTimer();
      PLAY.revealedAll = true;
      $("recall-input").disabled = true;
      setFeedback("Süre doldu! Tüm maddeler açıldı.", "warn");
      renderPlayState();
    }
  }, 1000);
}

function stopTimer() {
  if (PLAY.timerHandle) {
    clearInterval(PLAY.timerHandle);
    PLAY.timerHandle = null;
  }
}

/* ==================== SM-2 SPACED REPETITION ==================== */

function refreshSrsKpis() {
  const due = getDueSrsIds(STATE);
  const total = Object.keys(STATE.srs).length;
  const mature = Object.values(STATE.srs).filter((c) => (c.interval || 0) >= 14).length;
  $("srs-kpi-due").textContent = due.length;
  $("srs-kpi-total").textContent = total;
  $("srs-kpi-mature").textContent = mature;
  updateGlobalCounters();
}

function renderSrsForecast() {
  const host = $("srs-forecast-card");
  if (!host) return;
  const today = todayKey();
  const buckets = [];
  for (let d = 0; d < 7; d++) {
    const key = addDaysKey(d);
    buckets.push({
      key,
      label: d === 0 ? "Bugün" : `+${d}g`,
      count: 0,
      isToday: d === 0,
    });
  }
  let laterCount = 0;
  for (const card of Object.values(STATE.srs)) {
    if (!card?.due) continue;
    if (card.due <= today) {
      buckets[0].count++;
    } else {
      const hit = buckets.find((b, idx) => idx > 0 && b.key === card.due);
      if (hit) hit.count++;
      else laterCount++;
    }
  }
  buckets.push({ key: "later", label: "7g+", count: laterCount, isLater: true });

  const maxVal = Math.max(1, ...buckets.map((b) => b.count));
  const W = 640, H = 126, padL = 24, padR = 24, baseY = 96, maxBarH = 66;
  const step = (W - padL - padR) / buckets.length;
  const barW = Math.min(46, step * 0.56);

  const barsSvg = buckets
    .map((b, idx) => {
      const cx = padL + idx * step + step / 2;
      const x = cx - barW / 2;
      const bh = b.count > 0 ? Math.max(8, Math.round((b.count / maxVal) * maxBarH)) : 4;
      const y = baseY - bh;
      const fill = b.isToday
        ? (b.count > 0 ? "var(--warning)" : "var(--border-strong)")
        : b.isLater
        ? "var(--success)"
        : b.count > 0
        ? "var(--primary)"
        : "var(--border)";
      return `
        <g>
          <rect x="${x.toFixed(1)}" y="${y}" width="${barW.toFixed(1)}" height="${bh}" rx="6" fill="${fill}" fill-opacity="${b.count > 0 ? 0.88 : 0.45}"/>
          <text x="${cx.toFixed(1)}" y="${y - 6}" text-anchor="middle" fill="${b.count > 0 ? "var(--ink)" : "var(--muted)"}" font-family="var(--font-mono)" font-size="11.5" font-weight="700">${b.count}</text>
          <text x="${cx.toFixed(1)}" y="${baseY + 18}" text-anchor="middle" fill="var(--muted)" font-family="var(--font-sans)" font-size="11" font-weight="${b.isToday ? 700 : 500}">${esc(b.label)}</text>
        </g>
      `;
    })
    .join("");

  const totalQ = Object.keys(STATE.srs).length;
  host.innerHTML = `
    <div class="srs-forecast-head">
      <strong>7 Günlük SM-2 Tekrar Yükü Dağılımı</strong>
      <span class="muted">${totalQ === 0 ? "Henüz kuyrukta kart yok — tek tıkla hızlı başlangıç destesi ekleyin" : `${totalQ} aktif kartın önümüzdeki haftaya dağılımı`}</span>
    </div>
    <svg class="srs-forecast-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="7 günlük aralıklı tekrar yükü grafiği">
      <line x1="${padL}" y1="${baseY}" x2="${W - padR}" y2="${baseY}" stroke="var(--border-strong)" stroke-width="1"/>
      ${barsSvg}
    </svg>
    <div class="srs-quick-presets">
      <span>Hızlı Deste:</span>
      <button type="button" class="btn btn-secondary btn-sm" data-srs-preset="asistan">+ 10 Asistan Temel Kartı</button>
      <button type="button" class="btn btn-secondary btn-sm" data-srs-preset="farmako">+ 10 Tedavi &amp; Farmakoloji</button>
      <button type="button" class="btn btn-secondary btn-sm" data-srs-preset="uzman">+ 10 Uzman / Doçent Kartı</button>
    </div>
  `;
  host.querySelectorAll("[data-srs-preset]").forEach((btn) => {
    btn.addEventListener("click", () => handleSrsPreset(btn.dataset.srsPreset));
  });
}

function handleSrsPreset(kind) {
  const pool = [];
  for (const b of DATA.boards) {
    for (const it of b.items) {
      if (STATE.srs[it.id]) continue;
      if (kind === "asistan" && (it.kademe === "İntörn" || it.kademe === "Asistan")) pool.push(it.id);
      else if (kind === "farmako" && /tedavi|farmak|ilaç/i.test(`${b.alan} ${b.soru}`)) pool.push(it.id);
      else if (kind === "uzman" && (it.kademe === "Uzman" || it.kademe === "Doçent")) pool.push(it.id);
    }
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const picked = pool.slice(0, 10);
  if (picked.length === 0) {
    toast("Bu hazır destede kuyruğa eklenmemiş yeni kart kalmadı.");
    return;
  }
  enqueueItemsForSrs(STATE, picked);
  toast(`${picked.length} yeni kart tekrar kuyruğunuza eklendi.`);
  renderSrsView();
}

function renderSrsView() {
  refreshSrsKpis();
  renderSrsForecast();
  const due = getDueSrsIds(STATE);
  SRS_SESSION.queue = due;
  if (!SRS_SESSION.currentId || !due.includes(SRS_SESSION.currentId)) {
    SRS_SESSION.currentId = due[0] || null;
    SRS_SESSION.flipped = false;
    SRS_SESSION.showHint = false;
    SRS_SESSION.typedStatus = null;
  }
  renderSrsStage();
}

function renderSrsStage() {
  const stage = $("srs-stage");
  if (!SRS_SESSION.currentId) {
    const total = Object.keys(STATE.srs).length;
    stage.innerHTML = `
      <div class="empty-state">
        <h3>${total === 0 ? "Tekrar kuyruğunuz henüz boş" : "Bugünkü tüm tekrarlar bitti!"}</h3>
        <p>${
          total === 0
            ? "Yukarıdan konu/alan/kademe seçerek hemen 10–20 kartlık bir deste oluşturabilir veya panolarda kaçırdığınız maddeleri buraya aktarabilirsiniz."
            : "Harika gidiyorsunuz. İsterseniz yukarıdan yeni kartlar ekleyerek çalışmaya devam edebilirsiniz."
        }</p>
      </div>
    `;
    return;
  }

  const item = ITEMS_BY_ID.get(SRS_SESSION.currentId);
  const board = BOARDS_BY_ID.get(item.boardId);
  const cardState = STATE.srs[item.id];
  const color = TOPIC_COLORS[board.topicSlug] || "#0f766e";
  const previews = previewSm2Intervals(cardState);
  const link = safeUrl(item.url);

  stage.innerHTML = `
    <div class="srs-card">
      <div class="srs-card-meta">
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <span class="badge badge-topic" style="background:${color}">${esc(board.topicShort)}</span>
          <span class="badge badge-domain">${esc(board.alan)}</span>
          <span class="rank-pill rank-${item.rankOrder}">${esc(item.kademe)}</span>
        </div>
        <span class="badge badge-mono">Kalan: ${SRS_SESSION.queue.length} · Tekrar #${(cardState.reps || 0) + 1}</span>
      </div>

      <p class="srs-card-q">${esc(board.soru)}</p>

      <div class="srs-hint-box">
        <strong>Hedef madde ipucu (${esc(item.kademe)}):</strong>
        ${
          SRS_SESSION.showHint || SRS_SESSION.flipped
            ? `<span>${esc(buildMaskedHint(item.yanit))}</span><br><em style="font-size:12.5px">“${esc(item.alinti)}”</em>`
            : `<span>Literatür alıntısı ipucu için "İpucu Göster"e tıklayın veya aklınızdaki terimi aşağıya yazın.</span>`
        }
      </div>

      ${
        !SRS_SESSION.flipped
          ? `
            <form class="srs-recall-row" id="srs-check-form" autocomplete="off">
              <input type="text" id="srs-recall-input" class="text-input" placeholder="İsteğe bağlı: Yanıtı yazıp kontrol edin…" autocomplete="off" />
              <button type="submit" class="btn btn-secondary">Kontrol Et</button>
            </form>
            ${
              SRS_SESSION.typedStatus
                ? `<p class="feedback-line ${SRS_SESSION.typedStatus.kind}" style="margin:0 0 12px">${esc(SRS_SESSION.typedStatus.msg)}</p>`
                : ""
            }
            <div style="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap">
              <button type="button" class="btn btn-secondary" id="btn-srs-hint">İpucu Göster</button>
              <button type="button" class="btn btn-primary btn-lg" id="btn-srs-flip">Yanıtı Göster <kbd>Space</kbd></button>
            </div>
          `
          : `
            <div class="srs-answer-box">
              <span class="block-label">Kanonik Yanıt</span>
              <p class="srs-canonical">${esc(item.yanit)}</p>
              ${
                item.aliases.length
                  ? `<div class="alias-chips" style="margin-bottom:14px">${item.aliases
                      .map((a) => `<span class="alias-chip">${esc(a)}</span>`)
                      .join("")}</div>`
                  : ""
              }
              <blockquote class="evidence-quote" style="margin-bottom:12px">${esc(item.alinti)}</blockquote>
              <p class="citation-text">${esc(item.kaynak)}</p>
              <div class="citation-meta">
                <span class="badge badge-mono">${esc(item.doiPmid)}</span>
                <span class="badge">${esc(item.kaynakTuru)}</span>
                ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer" class="source-link">Kaynağı Aç ↗</a>` : ""}
              </div>

              <div class="srs-rate-grid">
                <button class="rate-btn rate-0" data-quality="0"><strong>1 · Tekrar</strong><span>${esc(previews[0])}</span></button>
                <button class="rate-btn rate-3" data-quality="3"><strong>2 · Zor</strong><span>${esc(previews[3])}</span></button>
                <button class="rate-btn rate-4" data-quality="4"><strong>3 · İyi</strong><span>${esc(previews[4])}</span></button>
                <button class="rate-btn rate-5" data-quality="5"><strong>4 · Kolay</strong><span>${esc(previews[5])}</span></button>
              </div>
            </div>
          `
      }
    </div>
  `;

  // Bind stage interactions
  const flipBtn = $("btn-srs-flip");
  if (flipBtn) {
    flipBtn.addEventListener("click", () => {
      SRS_SESSION.flipped = true;
      renderSrsStage();
    });
  }
  const hintBtn = $("btn-srs-hint");
  if (hintBtn) {
    hintBtn.addEventListener("click", () => {
      SRS_SESSION.showHint = true;
      renderSrsStage();
    });
  }
  const checkForm = $("srs-check-form");
  if (checkForm) {
    checkForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = ($("srs-recall-input").value || "").trim();
      if (!val) return;
      const singlePrepared = prepareBoardMatcher([item]);
      const res = matchAnswer(val, singlePrepared, new Set());
      if (res.status === "match") {
        SRS_SESSION.flipped = true;
        SRS_SESSION.typedStatus = { kind: "ok", msg: "✓ Tam isabet!" };
        toast("✓ Doğru hatırladınız!");
        renderSrsStage();
      } else if (res.status === "close") {
        SRS_SESSION.typedStatus = { kind: "warn", msg: "Çok yaklaştınız — yanıtı açıp karşılaştırabilirsiniz." };
        renderSrsStage();
      } else {
        SRS_SESSION.typedStatus = { kind: "err", msg: "Eşleşmedi — ipucu alabilir veya yanıtı açabilirsiniz." };
        renderSrsStage();
      }
    });
  }
  stage.querySelectorAll(".rate-btn").forEach((btn) => {
    btn.addEventListener("click", () => rateCurrentSrs(Number(btn.dataset.quality)));
  });
}

function rateCurrentSrs(quality) {
  if (!SRS_SESSION.currentId) return;
  const id = SRS_SESSION.currentId;
  STATE.srs[id] = computeNextSm2(STATE.srs[id], quality);
  STATE.stats.totalReviews = (STATE.stats.totalReviews || 0) + 1;
  touchActivity(STATE);
  saveState(STATE);

  // If rated "Tekrar" (0), move to end of current session queue
  SRS_SESSION.queue = SRS_SESSION.queue.filter((x) => x !== id);
  if (quality === 0) {
    SRS_SESSION.queue.push(id);
  }
  SRS_SESSION.currentId = SRS_SESSION.queue[0] || null;
  SRS_SESSION.flipped = false;
  SRS_SESSION.showHint = false;
  SRS_SESSION.typedStatus = null;

  refreshSrsKpis();
  renderSrsForecast();
  renderSrsStage();
}

function handleAddSrsBatch() {
  const topic = $("srs-add-topic").value;
  const domain = $("srs-add-domain").value;
  const rank = $("srs-add-rank").value;
  const count = Number($("srs-add-count").value) || 20;

  const pool = [];
  for (const b of DATA.boards) {
    if (topic !== "all" && b.topicSlug !== topic) continue;
    if (domain !== "all" && b.alan !== domain) continue;
    for (const it of b.items) {
      if (rank !== "all" && it.kademe !== rank) continue;
      if (!STATE.srs[it.id]) pool.push(it.id);
    }
  }
  // Shuffle gently so batches cover variety across boards
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const picked = pool.slice(0, count);
  if (picked.length === 0) {
    $("srs-builder-msg").textContent = "Bu filtrede kuyruğa eklenmemiş yeni kart kalmadı.";
    return;
  }
  enqueueItemsForSrs(STATE, picked);
  $("srs-builder-msg").textContent = `${picked.length} yeni kart bugünkü tekrar kuyruğunuza eklendi.`;
  renderSrsView();
}

/* ==================== ATLAS & ANALYTICS ==================== */

function renderAnalytics() {
  const allFound = new Set();
  let completedBoards = 0;
  for (const b of DATA.boards) {
    const bp = STATE.boardProgress[b.id];
    const cnt = (bp?.foundIds || []).length;
    if (b.itemCount > 0 && cnt / b.itemCount >= 0.8) completedBoards++;
    for (const id of bp?.foundIds || []) allFound.add(id);
  }
  const overallPct = DATA.meta.itemCount ? Math.round((allFound.size / DATA.meta.itemCount) * 100) : 0;

  const byTopic = DATA.meta.topics.map((t) => {
    let found = 0;
    for (const b of DATA.boards) {
      if (b.topicSlug !== t.slug) continue;
      for (const it of b.items) if (allFound.has(it.id)) found++;
    }
    return { slug: t.slug, label: t.short, found, total: t.itemCount, color: TOPIC_COLORS[t.slug] || "var(--primary)" };
  });

  const byRank = DATA.meta.ranks.map((r) => {
    let found = 0;
    for (const it of ITEMS_BY_ID.values()) {
      if (it.kademe === r.name && allFound.has(it.id)) found++;
    }
    return { name: r.name, order: r.order, label: r.name, found, total: r.count, color: `var(--rank-${r.order})` };
  });

  const renderClickableBars = (rows, filterAttr) =>
    rows
      .map((r) => {
        const pct = r.total ? Math.round((r.found / r.total) * 100) : 0;
        const val = filterAttr === "topic" ? r.slug : r.name;
        return `
          <button type="button" class="stat-row-btn" data-analytics-${filterAttr}="${esc(val)}" title="Atlası bu gruba göre filtrele">
            <div class="stat-row-top"><span>${esc(r.label)}</span><span>${r.found} / ${r.total} (${pct}%)</span></div>
            <div class="mini-bar"><div class="mini-bar-fill" style="width:${pct}%;background:${r.color}"></div></div>
          </button>
        `;
      })
      .join("");

  const grid = $("analytics-grid");
  grid.innerHTML = `
    <div class="analytics-card">
      <h3>Genel Hakimiyet Özeti</h3>
      <div class="analytics-ring-body">
        ${renderMasteryRingSvg(overallPct, 96, 8)}
        <div class="analytics-ring-stats">
          <div class="analytics-mini-stat"><span>Açılan madde</span><b>${allFound.size} / ${DATA.meta.itemCount}</b></div>
          <div class="analytics-mini-stat"><span>Tamamlanan pano</span><b>${completedBoards} / ${DATA.meta.boardCount}</b></div>
          <div class="analytics-mini-stat"><span>Toplam SM-2 tekrar</span><b>${STATE.stats.totalReviews || 0}</b></div>
          <div class="analytics-mini-stat"><span>Ardışık gün</span><b>${STATE.stats.streakDays || 0} gün</b></div>
        </div>
      </div>
    </div>
    <div class="analytics-card">
      <h3>Konulara Göre Hakimiyet</h3>
      ${renderClickableBars(byTopic, "topic")}
    </div>
    <div class="analytics-card">
      <h3>Akademik Kademe Merdiveni</h3>
      ${renderClickableBars(byRank, "rank")}
    </div>
  `;

  grid.querySelectorAll("[data-analytics-topic]").forEach((btn) => {
    btn.addEventListener("click", () => {
      ATLAS_FILTERS.topic = btn.dataset.analyticsTopic;
      $("atlas-topic").value = ATLAS_FILTERS.topic;
      ATLAS_LIMIT = 40;
      renderAtlasList();
    });
  });
  grid.querySelectorAll("[data-analytics-rank]").forEach((btn) => {
    btn.addEventListener("click", () => {
      ATLAS_FILTERS.rank = btn.dataset.analyticsRank;
      $("atlas-rank").value = ATLAS_FILTERS.rank;
      ATLAS_LIMIT = 40;
      renderAtlasList();
    });
  });
}

function renderAtlasList() {
  const qNorm = normalizeText(ATLAS_FILTERS.q);
  const matches = [];

  for (const b of DATA.boards) {
    if (ATLAS_FILTERS.topic !== "all" && b.topicSlug !== ATLAS_FILTERS.topic) continue;
    if (ATLAS_FILTERS.domain !== "all" && b.alan !== ATLAS_FILTERS.domain) continue;
    for (const it of b.items) {
      if (ATLAS_FILTERS.rank !== "all" && it.kademe !== ATLAS_FILTERS.rank) continue;
      if (ATLAS_FILTERS.sourceType !== "all" && it.kaynakTuru !== ATLAS_FILTERS.sourceType) continue;
      if (qNorm) {
        const hay = normalizeText(
          `${it.yanit} ${it.aliases.join(" ")} ${it.alinti} ${it.kaynak} ${it.doiPmid} ${b.soru}`
        );
        if (!hay.includes(qNorm)) continue;
      }
      matches.push({ item: it, board: b });
    }
  }

  $("atlas-count-line").textContent = `${matches.length} / ${DATA.meta.itemCount} madde gösteriliyor`;
  const shown = matches.slice(0, ATLAS_LIMIT);

  $("atlas-list").innerHTML = shown
    .map(({ item: it, board: b }) => {
      const color = TOPIC_COLORS[b.topicSlug] || "#0f766e";
      const link = safeUrl(it.url);
      const inSrs = Boolean(STATE.srs[it.id]);
      return `
        <article class="atlas-item">
          <div class="atlas-item-top">
            <div>
              <div class="atlas-item-title">${esc(it.yanit)}</div>
              <p class="atlas-item-q">${esc(b.soru)}</p>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <span class="badge badge-topic" style="background:${color}">${esc(b.topicShort)}</span>
              <span class="badge badge-domain">${esc(b.alan)}</span>
              <span class="rank-pill rank-${it.rankOrder}">${esc(it.kademe)}</span>
            </div>
          </div>
          <p class="atlas-item-quote">“${esc(it.alinti)}”</p>
          <div class="atlas-item-foot">
            <span>${esc(it.kaynak)} · <code>${esc(it.doiPmid)}</code> (${esc(it.kaynakTuru)})</span>
            <div style="display:flex;gap:10px;align-items:center">
              ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer" class="source-link">Kaynak ↗</a>` : ""}
              <button class="btn btn-secondary btn-sm" data-atlas-srs="${esc(it.id)}">${inSrs ? "✓ Tekrar Kuyruğunda" : "+ Tekrara Ekle"}</button>
              <button class="btn btn-ghost btn-sm" data-open-board="${esc(b.id)}">Panoyu Aç →</button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  $("btn-atlas-more").classList.toggle("hidden", matches.length <= ATLAS_LIMIT);
}

/* ==================== EVIDENCE MODAL ==================== */

function openEvidenceModal(itemId) {
  const it = ITEMS_BY_ID.get(itemId);
  if (!it) return;
  const board = BOARDS_BY_ID.get(it.boardId);
  MODAL_ITEM_ID = itemId;

  const color = TOPIC_COLORS[board.topicSlug] || "#0f766e";
  $("modal-badges").innerHTML = `
    <span class="badge badge-topic" style="background:${color}">${esc(board.topicShort)}</span>
    <span class="badge badge-domain">${esc(board.alan)}</span>
    <span class="rank-pill rank-${it.rankOrder}">${esc(it.kademe)} (+${it.points}p)</span>
  `;
  $("modal-title").textContent = it.yanit;
  $("modal-question").textContent = board.soru;

  const aliasesBlock = $("modal-aliases-block");
  if (it.aliases.length > 0) {
    aliasesBlock.classList.remove("hidden");
    $("modal-aliases").innerHTML = it.aliases.map((a) => `<span class="alias-chip">${esc(a)}</span>`).join("");
  } else {
    aliasesBlock.classList.add("hidden");
  }

  $("modal-quote").textContent = it.alinti;
  $("modal-citation").textContent = it.kaynak;
  $("modal-doi").textContent = it.doiPmid;
  $("modal-source-type").textContent = `${it.kaynakTuru} · ${it.erisim}`;

  const link = safeUrl(it.url);
  const urlEl = $("modal-url");
  if (link) {
    urlEl.href = link;
    urlEl.classList.remove("hidden");
  } else {
    urlEl.classList.add("hidden");
  }

  updateModalSrsButton();
  $("evidence-modal").classList.remove("hidden");
}

function updateModalSrsButton() {
  const inSrs = Boolean(STATE.srs[MODAL_ITEM_ID]);
  $("modal-srs-toggle").textContent = inSrs ? "Tekrar Kuyruğundan Çıkar" : "+ Aralıklı Tekrar Kuyruğuna Ekle";
}

function closeEvidenceModal() {
  $("evidence-modal").classList.add("hidden");
  MODAL_ITEM_ID = null;
}

/* ==================== BOOTSTRAP & EVENTS ==================== */

async function init() {
  applyTheme(STATE.theme || "light");
  applyFontScale(STATE.fontScale || 1);

  try {
    const resp = await fetch("data/questions.json?v=3");
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    DATA = await resp.json();
  } catch (err) {
    $("loading-shell").innerHTML = `
      <div class="empty-state">
        <h3>Soru bankası yüklenemedi</h3>
        <p>Yerel dosya (<code>file://</code>) yerine basit bir HTTP sunucusuyla (ör. <code>python -m http.server</code>) açın.</p>
        <p class="muted">${esc(err.message)}</p>
      </div>
    `;
    return;
  }

  for (const b of DATA.boards) {
    BOARDS_BY_ID.set(b.id, b);
    for (const it of b.items) {
      ITEMS_BY_ID.set(it.id, it);
    }
  }

  $("nav-boards-count").textContent = DATA.meta.boardCount;
  $("nav-items-count").textContent = DATA.meta.itemCount;
  initFiltersUI();
  bindEvents();

  $("loading-shell").classList.add("hidden");
  switchTab("boards");
}

function bindEvents() {
  // Navigation
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
  $("brand-home").addEventListener("click", (e) => {
    e.preventDefault();
    switchTab("boards");
  });
  document.querySelectorAll("[data-set-theme]").forEach((btn) => {
    btn.addEventListener("click", () => applyTheme(btn.dataset.setTheme));
  });
  $("font-toggle").addEventListener("click", () => {
    const idx = FONT_SCALES.indexOf(Number(STATE.fontScale) || 1);
    const next = FONT_SCALES[(idx + 1) % FONT_SCALES.length];
    applyFontScale(next);
    toast(`Yazı boyutu: %${Math.round(next * 100)}`);
  });

  // Hero actions
  $("btn-daily-board").addEventListener("click", () => openBoard(getDailyBoardId()));
  $("btn-random-board").addEventListener("click", () => {
    const pick = DATA.boards[Math.floor(Math.random() * DATA.boards.length)];
    openBoard(pick.id);
  });

  // Boards filters
  $("filter-domain").addEventListener("change", (e) => {
    BOARD_FILTERS.domain = e.target.value;
    renderBoardsGallery();
  });
  $("filter-status").addEventListener("change", (e) => {
    BOARD_FILTERS.status = e.target.value;
    renderBoardsGallery();
  });
  $("filter-board-search").addEventListener("input", (e) => {
    BOARD_FILTERS.q = e.target.value;
    renderBoardsGallery();
  });
  $("boards-grid").addEventListener("click", (e) => {
    const card = e.target.closest("[data-board-id]");
    if (card) openBoard(card.dataset.boardId);
  });

  // Play view events
  $("btn-back-boards").addEventListener("click", () => switchTab("boards"));
  $("recall-form").addEventListener("submit", handleRecallSubmit);
  $("btn-hint").addEventListener("click", handleHint);
  $("btn-reveal-all").addEventListener("click", () => {
    PLAY.revealedAll = true;
    $("recall-input").disabled = true;
    renderPlayState();
  });
  $("btn-reset-board").addEventListener("click", () => {
    if (!PLAY.boardId) return;
    delete STATE.boardProgress[PLAY.boardId];
    saveState(STATE);
    openBoard(PLAY.boardId);
    toast("Pano ilerlemesi sıfırlandı.");
  });
  $("toggle-timer").addEventListener("change", (e) => {
    PLAY.timerEnabled = e.target.checked;
    if (PLAY.timerEnabled && !PLAY.revealedAll) {
      PLAY.timerSeconds = 180;
      startTimer();
    } else {
      stopTimer();
      $("timer-display").classList.add("hidden");
    }
  });
  $("btn-enqueue-missed").addEventListener("click", () => {
    const board = BOARDS_BY_ID.get(PLAY.boardId);
    if (!board) return;
    const missedIds = board.items.filter((it) => !PLAY.foundIds.has(it.id)).map((it) => it.id);
    const added = enqueueItemsForSrs(STATE, missedIds);
    updateGlobalCounters();
    renderPlayState();
    toast(`${added} kaçırılan madde aralıklı tekrar kuyruğuna eklendi.`);
  });
  $("btn-next-board").addEventListener("click", () => {
    const idx = DATA.boards.findIndex((b) => b.id === PLAY.boardId);
    const next = DATA.boards[(idx + 1) % DATA.boards.length];
    openBoard(next.id);
  });

  $("cards-board").addEventListener("click", (e) => {
    const slot = e.target.closest("[data-evidence-id]");
    if (slot) openEvidenceModal(slot.dataset.evidenceId);
  });

  // SRS events
  $("btn-srs-add-batch").addEventListener("click", handleAddSrsBatch);

  // Atlas events
  const onAtlasChange = () => {
    ATLAS_LIMIT = 40;
    renderAtlasList();
  };
  $("atlas-search").addEventListener("input", (e) => {
    ATLAS_FILTERS.q = e.target.value;
    onAtlasChange();
  });
  $("atlas-topic").addEventListener("change", (e) => {
    ATLAS_FILTERS.topic = e.target.value;
    onAtlasChange();
  });
  $("atlas-domain").addEventListener("change", (e) => {
    ATLAS_FILTERS.domain = e.target.value;
    onAtlasChange();
  });
  $("atlas-rank").addEventListener("change", (e) => {
    ATLAS_FILTERS.rank = e.target.value;
    onAtlasChange();
  });
  $("atlas-source-type").addEventListener("change", (e) => {
    ATLAS_FILTERS.sourceType = e.target.value;
    onAtlasChange();
  });
  $("btn-atlas-more").addEventListener("click", () => {
    ATLAS_LIMIT += 60;
    renderAtlasList();
  });
  $("atlas-list").addEventListener("click", (e) => {
    const srsBtn = e.target.closest("[data-atlas-srs]");
    if (srsBtn) {
      const id = srsBtn.dataset.atlasSrs;
      if (STATE.srs[id]) {
        delete STATE.srs[id];
        saveState(STATE);
        toast("Tekrar kuyruğundan çıkarıldı.");
      } else {
        enqueueItemsForSrs(STATE, [id]);
        toast("Tekrar kuyruğuna eklendi.");
      }
      updateGlobalCounters();
      renderAtlasList();
      return;
    }
    const boardBtn = e.target.closest("[data-open-board]");
    if (boardBtn) openBoard(boardBtn.dataset.openBoard);
  });

  // Backup / Import / Clear
  $("btn-export-json").addEventListener("click", () => {
    const blob = new Blob([exportProgressJson(STATE)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `crs-soru-bankasi-yedek-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast("İlerleme yedeği indirildi.");
  });
  $("input-import-json").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      STATE = parseImportedProgress(text);
      saveState(STATE);
      applyTheme(STATE.theme);
      applyFontScale(STATE.fontScale || 1);
      updateGlobalCounters();
      renderAnalytics();
      renderAtlasList();
      toast("Yedek başarıyla geri yüklendi.");
    } catch (err) {
      toast(`Yedek yüklenemedi: ${err.message}`);
    }
    e.target.value = "";
  });
  $("btn-clear-all").addEventListener("click", () => {
    if (!confirm("Tüm pano ilerlemesi ve aralıklı tekrar geçmişiniz silinsin mi?")) return;
    localStorage.removeItem("crs_soru_bankasi_v2");
    STATE = loadState();
    applyTheme(STATE.theme);
    applyFontScale(STATE.fontScale || 1);
    updateGlobalCounters();
    renderAnalytics();
    renderAtlasList();
    toast("Tüm ilerleme sıfırlandı.");
  });

  // Modal events
  $("modal-close").addEventListener("click", closeEvidenceModal);
  $("modal-done-btn").addEventListener("click", closeEvidenceModal);
  $("evidence-modal").addEventListener("click", (e) => {
    if (e.target === $("evidence-modal")) closeEvidenceModal();
  });
  $("modal-srs-toggle").addEventListener("click", () => {
    if (!MODAL_ITEM_ID) return;
    if (STATE.srs[MODAL_ITEM_ID]) {
      delete STATE.srs[MODAL_ITEM_ID];
      saveState(STATE);
      toast("Tekrar kuyruğundan çıkarıldı.");
    } else {
      enqueueItemsForSrs(STATE, [MODAL_ITEM_ID]);
      toast("Aralıklı tekrar kuyruğuna eklendi.");
    }
    updateModalSrsButton();
    updateGlobalCounters();
    if (ACTIVE_TAB === "play") renderPlayState();
  });

  // Global keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && MODAL_ITEM_ID) {
      closeEvidenceModal();
      return;
    }
    const tag = document.activeElement?.tagName;
    const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

    if (e.key === "/" && !isTyping && ACTIVE_TAB === "play") {
      e.preventDefault();
      requestAnimationFrame(() => $("recall-input").focus());
      return;
    }
    if (ACTIVE_TAB === "srs" && !isTyping && SRS_SESSION.currentId) {
      if (e.code === "Space" && !SRS_SESSION.flipped) {
        e.preventDefault();
        SRS_SESSION.flipped = true;
        renderSrsStage();
      } else if (SRS_SESSION.flipped) {
        if (e.key === "1") rateCurrentSrs(0);
        if (e.key === "2") rateCurrentSrs(3);
        if (e.key === "3") rateCurrentSrs(4);
        if (e.key === "4") rateCurrentSrs(5);
      }
    }
  });
}

init();

/* 12 Aralık 2026 lansmanına dek GitHub Pages üzerinde ← Rehberler bağlantısını GitHub giriş vitrinine yönlendir */
(function(){if(typeof location==="undefined"||!location.hostname.endsWith("github.io"))return;if(Date.now()>=Date.parse("2026-12-12T00:00:00+03:00"))return;var fn=function(){document.querySelectorAll('a[href*="miracbarisusta.com/rehberler"]').forEach(function(a){a.href="https://github.com/hypothermia15#rehberler";});};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",fn);else fn();})();
