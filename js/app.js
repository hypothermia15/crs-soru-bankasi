import {
  normalizeText,
  prepareBoardMatcher,
  matchAnswer,
  buildMaskedHint,
  buildSafeQuoteHint,
  parseBatchInputs,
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
  getLeechSrsIds,
  getAcademicTitle,
  exportProgressJson,
  parseImportedProgress,
} from "./srs.js";

const TOPIC_COLORS = {
  bp: "#0f766e",
  davranim: "#047857",
  dehb: "#0284c7",
  dep: "#be123c",
  kaygi: "#7c3aed",
  kl_uyku: "#0891b2",
  oob: "#1d4ed8",
  osb: "#b45309",
  psikoz: "#4338ca",
  travma: "#dc2626",
  yeme: "#ea580c",
  zy: "#9a3412",
};

const PRE_LAUNCH_DEADLINE = Date.parse("2026-12-12T00:00:00+03:00");

function resolveGuideUrl(ghSlug, sitePath) {
  const isSiteHost =
    typeof location !== "undefined" &&
    /miracbarisusta\.com$/i.test(location.hostname);
  const useSite = isSiteHost || (sitePath && Date.now() >= PRE_LAUNCH_DEADLINE);
  if (useSite && sitePath) {
    return `https://miracbarisusta.com/${sitePath.replace(/^\/+|\/+$/g, "")}/`;
  }
  return `https://hypothermia15.github.io/${ghSlug}/`;
}

function findEcosystemBridges(item, board) {
  const text = normalizeText(
    `${item.yanit} ${(item.aliases || []).join(" ")} ${item.alinti} ${board.soru} ${board.alan}`
  );
  const bridges = [];
  const seen = new Set();
  const add = (key, title, desc, ghSlug, sitePath) => {
    if (seen.has(key) || bridges.length >= 3) return;
    seen.add(key);
    bridges.push({
      title,
      desc,
      url: resolveGuideUrl(ghSlug, sitePath),
    });
  };

  if (
    board.alan === "Tedavi" ||
    /\b(lityum|valpro|lamotrij|risperid|aripipraz|klozapin|olanzapin|ketiapin|haloperidol|paliperidon|metilfenidat|amfetamin|lisdeksamfetamin|atomoksetin|guanfasin|klonidin|fluoksetin|sertralin|essitalopram|fluvoksamin|ssri|snri|antipsikotik|stimulan|uyarici|naltrekson|bupropion|melatonin|desmopressin|imipramin|benzodiazepin|antidepresan|farmak|ilac|doz|titrasyon|cyp)\b/.test(
      text
    )
  ) {
    add(
      "pharma",
      "Psikofarmakoloji Rehberi",
      "71 ilaç · titrasyon, yan etki & CYP450",
      "psikofarmarehber",
      "psikofarmakoloji-rehberi"
    );
  }

  if (
    board.topicSlug === "kl_uyku" ||
    /\b(deliryum|konsultasyon|ameliyat|perioperatif|qtc|serotonin sendrom|noroleptik malign|nms|katatoni|anestezi|pediatrik)\b/.test(
      text
    )
  ) {
    add(
      "ameliyat",
      "Ameliyat Sabahı",
      "Perioperatif psikotrop & K-L yönetimi",
      "ameliyat-sabahi",
      "ameliyat-sabahi"
    );
  }

  if (
    board.alan === "Değerlendirme" ||
    /\b(olcek|puan|tarama|m chat|ados|adi r|cbcl|conners|vanderbilt|cdi|rcads|scared|cy bocs|y bocs|k sads|crafft|audit|eat 26|scoff|capd|wisc|vineland|ygtss|ymrs|panss|ucla|cpds)\b/.test(
      text
    )
  ) {
    add(
      "olcek",
      "Ölçek Puanlama",
      "51 ÇRS ölçeği & canlı kesme grafikleri",
      "olcek-puanlama",
      "olcek-puanlama"
    );
  }

  if (board.topicSlug === "osb") {
    add(
      "osb",
      "OSB Erken Müdahale Atlası",
      "13 model · kanıt ısı haritası & RAM/BEP",
      "osb-erken-mudahale-atlasi",
      null
    );
  } else if (board.topicSlug === "dehb") {
    if (/\b(dopamin|odul|uyarici|metilfenidat|noradrenalin|sinaps)\b/.test(text)) {
      add(
        "dopamin",
        "Dopamin Simülatörü",
        "DEHB sinapsı, uyku ve ilaç dinamikleri",
        "dopamin-simulatoru",
        "dopamin-simulatoru"
      );
    }
    add(
      "dehb-layers",
      "DEHB'nin Katmanları",
      "Genetikten davranışa 4 katman & kanıtlar",
      "dehb-katmanlari",
      "dehb-katmanlari"
    );
    if (/\b(ebeveyn|aile|okul|ram|bep|davranis)\b/.test(text)) {
      add(
        "dehb-next",
        "DEHB'de Bir Sonraki Adım",
        "Aile rehberi & Türkiye okul/RAM yolu",
        "dehb-sonraki-adim",
        "dehb-sonraki-adim"
      );
    }
  } else if (board.topicSlug === "bp") {
    add(
      "bipolar",
      "Bipolar Duygudurum Manzarası",
      "Mani, ötimi ve depresyon enerji dinamikleri",
      "bipolar",
      "bipolar"
    );
  } else if (["travma", "oob", "zy", "kl_uyku"].includes(board.topicSlug)) {
    add(
      "gelisim",
      "Ruhsal Gelişim Atlası",
      "42 gelişim kuramı · bağlanma & beyin",
      "ruhsal-gelisim-atlasi",
      "ruhsal-gelisim-atlasi"
    );
  } else if (
    /\b(norobiyoloji|etiyoloji|devre|reseptor|dopamin|serotonin|glutamat|amigdala|prefrontal|hipokampus|hpa)\b/.test(
      text
    )
  ) {
    add(
      "neurarium",
      "neurarium (3B Beyin & Reseptör)",
      "Devreler, reseptörler ve Türkçe turlar",
      "neurarium",
      null
    );
  }

  if (bridges.length < 2) {
    add(
      "sanat",
      "Çocuk Psikiyatrisinin Sanatı",
      "4P formülasyon & vaka simülasyonları",
      "cocuk-psikiyatrisi-sanati",
      "cocuk-psikiyatrisi-sanati"
    );
  }

  return bridges;
}

let DATA = null;
let ITEMS_BY_ID = new Map();
let BOARDS_BY_ID = new Map();
let STATE = loadState();

let ACTIVE_TAB = "boards";
let BOARD_FILTERS = { topic: "all", domain: "all", status: "all", q: "" };
let ATLAS_FILTERS = { q: "", topic: "all", domain: "all", rank: "all", sourceType: "all" };
let ATLAS_LIMIT = 40;
let SRS_LEECH_ONLY = false;

// Active play session state
let PLAY = {
  boardId: null,
  prepared: [],
  foundIds: new Set(),
  learnedIds: new Set(),
  hintLevels: new Map(), // itemId -> 1 | 2 | 3
  closeHintIds: new Set(),
  revealedAll: false,
  lastFoundId: null,
  seminarMode: false,
  timerEnabled: false,
  timerSeconds: 180,
  timerHandle: null,
};

// Active Karma Specialty Exam state
let EXAM = {
  active: false,
  configLen: 5,
  selectedTopics: new Set(),
  boards: [],
  idx: 0,
  foundByBoard: {}, // boardId -> Set(itemId)
  hintLevelsByBoard: {}, // boardId -> Map(itemId -> level)
  totalSeconds: 900,
  timerSeconds: 900,
  timerHandle: null,
  lastReport: null,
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

function formatClock(sec) {
  const clamped = Math.max(0, Math.floor(sec));
  const m = String(Math.floor(clamped / 60)).padStart(2, "0");
  const s = String(clamped % 60).padStart(2, "0");
  return `${m}:${s}`;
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
  }, 2800);
}

function syncHash(hash) {
  if (typeof history === "undefined" || !history.replaceState) return;
  if (location.hash !== hash) {
    history.replaceState(null, "", hash);
  }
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
  const leechIds = getLeechSrsIds(STATE, 2);
  const dueBadge = $("nav-due-count");
  if (dueBadge) {
    dueBadge.textContent = dueIds.length;
    dueBadge.classList.toggle("has-due", dueIds.length > 0);
  }

  const todayCount = (STATE.stats.dailyLog && STATE.stats.dailyLog[todayKey()]) || 0;
  const goal = STATE.dailyGoal || 20;
  const streakEl = $("streak-value");
  if (streakEl) streakEl.textContent = `${STATE.stats.streakDays || 0} gün`;
  const streakChip = $("streak-chip");
  if (streakChip) {
    streakChip.title = `Ardışık ${STATE.stats.streakDays || 0} gün · Bugün ${todayCount} / ${goal} madde`;
    streakChip.classList.toggle("goal-met", todayCount >= goal);
  }

  const navExam = $("nav-exam-count");
  if (navExam) navExam.textContent = EXAM.active ? `${EXAM.idx + 1}/${EXAM.boards.length}` : String(EXAM.configLen);

  // Hero metrics
  const allFound = new Set();
  let startedBoards = 0;
  for (const [, bp] of Object.entries(STATE.boardProgress)) {
    if ((bp.foundIds || []).length > 0) startedBoards++;
    for (const id of bp.foundIds || []) allFound.add(id);
  }
  const totalItems = DATA?.meta?.itemCount || 2336;
  const totalBoards = DATA?.meta?.boardCount || 140;
  const pct = totalItems > 0 ? Math.round((allFound.size / totalItems) * 100) : 0;

  if ($("hero-mastered")) $("hero-mastered").textContent = allFound.size;
  if ($("hero-boards-started")) $("hero-boards-started").textContent = `${startedBoards} / ${totalBoards}`;
  if ($("hero-today-goal")) {
    $("hero-today-goal").textContent = `${todayCount} / ${goal}`;
    $("hero-today-goal").classList.toggle("goal-done-text", todayCount >= goal);
  }
  if ($("hero-srs-due")) $("hero-srs-due").textContent = dueIds.length;

  const ringEl = $("hero-mastery-ring");
  if (ringEl) ringEl.innerHTML = renderMasteryRingSvg(pct, 64, 5.5);

  const leechEl = $("srs-kpi-leech");
  if (leechEl) leechEl.textContent = leechIds.length;
  const leechBtn = $("btn-srs-leech-toggle");
  if (leechBtn) {
    leechBtn.classList.toggle("has-leeches", leechIds.length > 0);
    leechBtn.classList.toggle("active", SRS_LEECH_ONLY);
  }

  renderHeroScope(allFound);
}

function renderHeroScope() {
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
    rankStrip.innerHTML = `<div class="rank-ladder-pills">${pills}</div><span class="rank-ladder-note">Birebir alıntı &amp; DOI/PMID · Çevrimdışı PWA · Veriler tarayıcınızda saklanır</span>`;
    rankStrip.dataset.rendered = "1";
  }
}

function switchTab(tab, opts = {}) {
  if (EXAM.active && tab !== "play") {
    if (!opts.forceLeaveExam) {
      const ok = confirm("Aktif uzmanlık denemesinden çıkılsın mı? Deneme sonlandırılacaktır.");
      if (!ok) return;
      stopExamTimer();
      EXAM.active = false;
      $("exam-bar").classList.add("hidden");
      $("play-topbar").classList.remove("hidden");
    }
  }

  stopTimer();
  document.body.classList.remove("seminar-mode");
  ACTIVE_TAB = tab;
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    const mapped = tab === "play" ? (EXAM.active ? "exam" : "boards") : tab;
    btn.classList.toggle("active", btn.dataset.tab === mapped);
  });
  ["boards", "play", "exam", "srs", "atlas"].forEach((v) => {
    const el = $(`view-${v}`);
    if (el) el.classList.toggle("hidden", v !== tab);
  });

  if (!opts.skipHash) {
    if (tab === "boards") syncHash("#panolar");
    else if (tab === "exam") syncHash("#deneme");
    else if (tab === "srs") syncHash("#tekrar");
    else if (tab === "atlas") syncHash("#atlas");
  }

  if (tab === "boards") renderBoardsGallery();
  if (tab === "exam") renderExamSetup();
  if (tab === "srs") renderSrsView();
  if (tab === "atlas") {
    renderAnalytics();
    renderActivityHeatmap();
    renderAtlasList();
  }
  updateGlobalCounters();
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
    EXAM.selectedTopics.add(t.slug);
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
      const hay = normalizeText(`${b.id} ${b.konu} ${b.topicShort} ${b.alan} ${b.soru}`);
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

function setSeminarMode(active) {
  PLAY.seminarMode = Boolean(active) && !EXAM.active;
  const chk = $("toggle-seminar");
  if (chk) chk.checked = PLAY.seminarMode;
  document.body.classList.toggle("seminar-mode", PLAY.seminarMode && ACTIVE_TAB === "play");
  const banner = $("seminar-banner");
  if (banner) banner.classList.toggle("hidden", !PLAY.seminarMode || EXAM.active);
  if (ACTIVE_TAB === "play" && PLAY.boardId) renderPlayState();
}

function openBoard(boardId, opts = {}) {
  const board = BOARDS_BY_ID.get(boardId);
  if (!board) return;

  const isExam = Boolean(opts.examMode && EXAM.active);
  if (!isExam && EXAM.active) {
    stopExamTimer();
    EXAM.active = false;
  }

  stopTimer();
  const saved = STATE.boardProgress[boardId] || { foundIds: [], learnedIds: [], bestScore: 0 };
  const initialFound = isExam
    ? new Set(EXAM.foundByBoard[boardId] || [])
    : new Set(saved.foundIds || []);
  const initialLearned = isExam ? new Set() : new Set(saved.learnedIds || []);
  const initialHints = isExam
    ? new Map(EXAM.hintLevelsByBoard[boardId] || [])
    : new Map();

  PLAY = {
    boardId,
    prepared: prepareBoardMatcher(board.items),
    foundIds: initialFound,
    learnedIds: initialLearned,
    hintLevels: initialHints,
    closeHintIds: new Set(),
    revealedAll: false,
    lastFoundId: null,
    seminarMode: isExam ? false : $("toggle-seminar").checked,
    timerEnabled: isExam ? false : $("toggle-timer").checked,
    timerSeconds: 180,
    timerHandle: null,
  };

  ACTIVE_TAB = "play";
  ["boards", "play", "exam", "srs", "atlas"].forEach((v) => {
    const el = $(`view-${v}`);
    if (el) el.classList.toggle("hidden", v !== "play");
  });
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === (isExam ? "exam" : "boards"));
  });

  $("exam-bar").classList.toggle("hidden", !isExam);
  $("play-topbar").classList.toggle("hidden", isExam);
  $("btn-reveal-all").classList.toggle("hidden", isExam);

  document.body.classList.toggle("seminar-mode", PLAY.seminarMode && !isExam);
  $("seminar-banner").classList.toggle("hidden", !PLAY.seminarMode || isExam);

  if (!isExam && !opts.skipHash) {
    syncHash(`#pano/${board.id}`);
  } else if (isExam) {
    updateExamBarUI();
  }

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
  setFeedback(
    "Kısa klinik kökler, kısaltmalar (BDT, SSRI, 7 gün), Türkçe/İngilizce eş anlamlılar ve virgülle çoklu giriş kabul edilir. Odaklanmak için / tuşuna basın.",
    ""
  );

  renderRankLegend(board);
  renderPlayState();

  if (!isExam && PLAY.timerEnabled) startTimer();
  else $("timer-display").classList.add("hidden");

  $("recall-input").focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderRankLegend(board) {
  const legend = $("rank-legend");
  const rankCap = EXAM.active ? 5 : Number(STATE.targetRankMax) || 5;
  const coreCount = board.items.filter((it) => it.rankOrder <= 2).length;
  const specCount = board.items.filter((it) => it.rankOrder <= 3).length;

  const focusHtml = EXAM.active
    ? ""
    : `
      <div class="rank-focus-bar" role="group" aria-label="Öğrenme kademesi odağı">
        <span class="rank-focus-lbl">Kademe Odağı:</span>
        <button type="button" class="rank-focus-btn${rankCap === 5 ? " active" : ""}" data-rank-cap="5">Tümü (${board.itemCount})</button>
        <button type="button" class="rank-focus-btn${rankCap === 2 ? " active" : ""}" data-rank-cap="2">Temel: İntörn+Asistan (${coreCount})</button>
        <button type="button" class="rank-focus-btn${rankCap === 3 ? " active" : ""}" data-rank-cap="3">Uzmanlık: İntörn–Uzman (${specCount})</button>
      </div>
    `;

  const pillsHtml = DATA.meta.ranks
    .map((r) => {
      const cnt = board.rankCounts[r.name] || 0;
      if (!cnt) return "";
      const dimmed = r.order > rankCap ? " rank-pill-dim" : "";
      return `<span class="rank-pill rank-${r.order}${dimmed}">${esc(r.name)} · ${cnt} madde (+${r.points}p)</span>`;
    })
    .join("");

  legend.innerHTML = `${focusHtml}<div class="rank-pills-row">${pillsHtml}</div>`;
}

function computeBoardScore(board, foundSet) {
  let score = 0;
  for (const it of board.items) {
    if (foundSet.has(it.id)) score += it.points;
  }
  return score;
}

function persistBoardProgress(mergeOnly = false) {
  const board = BOARDS_BY_ID.get(PLAY.boardId);
  if (!board) return;
  const prev = STATE.boardProgress[board.id] || { bestScore: 0, foundIds: [], learnedIds: [] };
  const mergedSet = mergeOnly
    ? new Set([...(prev.foundIds || []), ...PLAY.foundIds])
    : new Set(PLAY.foundIds);
  const mergedLearned = mergeOnly
    ? new Set([...(prev.learnedIds || []), ...PLAY.learnedIds])
    : new Set([...PLAY.learnedIds].filter((id) => !mergedSet.has(id)));
  const score = computeBoardScore(board, mergedSet);
  STATE.boardProgress[board.id] = {
    foundIds: [...mergedSet],
    learnedIds: [...mergedLearned],
    bestScore: Math.max(prev.bestScore || 0, score),
    lastPlayed: new Date().toISOString(),
  };
  saveState(STATE);
  updateGlobalCounters();
}

function renderPlayState() {
  const board = BOARDS_BY_ID.get(PLAY.boardId);
  if (!board) return;

  const rankCap = EXAM.active ? 5 : Number(STATE.targetRankMax) || 5;
  const targetItems = board.items.filter((it) => it.rankOrder <= rankCap);
  const targetTotal = targetItems.length || board.itemCount;
  const targetDoneCount = targetItems.filter(
    (it) => PLAY.foundIds.has(it.id) || PLAY.learnedIds.has(it.id)
  ).length;

  const foundCount = PLAY.foundIds.size;
  const total = board.itemCount;
  const score = computeBoardScore(board, PLAY.foundIds);
  const pct = Math.round((targetDoneCount / targetTotal) * 100);
  const rank = getAcademicTitle(score, board.maxPoints, foundCount, total);

  $("play-found-count").textContent = rankCap < 5 ? targetDoneCount : foundCount + PLAY.learnedIds.size;
  $("play-total-count").textContent = rankCap < 5 ? `${targetTotal} hedef` : total;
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
      const isLearned = !isFound && PLAY.learnedIds.has(it.id);
      const isMissed = !isFound && !isLearned && PLAY.revealedAll;
      const isOpened = isFound || isLearned || isMissed;
      const isOptionalRank = !EXAM.active && it.rankOrder > rankCap && !isOpened;
      const hintLevel = !isOpened ? PLAY.hintLevels.get(it.id) || 0 : 0;
      const isClose = !isOpened && PLAY.closeHintIds.has(it.id);
      const justFound = PLAY.lastFoundId === it.id;
      const isSeminarHidden = PLAY.seminarMode && !EXAM.active && !isOpened;

      let cls = "answer-slot ";
      if (isFound) cls += "found-slot" + (justFound ? " just-found" : "");
      else if (isLearned) cls += "learned-slot" + (justFound ? " just-found" : "");
      else if (isMissed) cls += "missed-slot";
      else {
        cls += "hidden-slot";
        if (isOptionalRank) cls += " optional-rank-slot";
        if (isClose) cls += " close-hint-slot";
        if (isSeminarHidden) cls += " seminar-clickable";
      }

      let interactiveAttrs = `id="slot-${esc(it.id)}"`;
      if (isOpened) {
        interactiveAttrs += ` data-evidence-id="${esc(it.id)}" role="button" tabindex="0"`;
      } else if (isSeminarHidden) {
        interactiveAttrs += ` data-seminar-reveal="${esc(it.id)}" role="button" tabindex="0" title="Seminerde açmak için tıklayın"`;
      }

      const inSrs = Boolean(STATE.srs[it.id]);
      const srsBtnHtml = `<button type="button" class="slot-srs-btn${inSrs ? " active" : ""}" data-card-srs="${esc(it.id)}" title="SM-2 aralıklı tekrar kuyruğuna ekle / çıkar">${inSrs ? "🔁 Tekrarda" : "+ Tekrar"}</button>`;

      let bodyHtml = "";
      if (isOpened) {
        bodyHtml = `<div class="slot-body">${esc(it.yanit)}</div>`;
      } else if (hintLevel >= 3) {
        const safeQuote = buildSafeQuoteHint(it.alinti, it);
        bodyHtml = `
          <div class="slot-hint-text">${esc(buildMaskedHint(it.yanit))}</div>
          <div class="slot-hint-quote">“${esc(safeQuote)}”</div>
        `;
      } else if (hintLevel === 2) {
        bodyHtml = `<div class="slot-hint-text">${esc(buildMaskedHint(it.yanit))}</div>`;
      } else if (hintLevel === 1) {
        const aliasNote = it.aliases.length > 0 ? `${it.aliases.length} eş anlamlı` : "tekil klinik terim";
        bodyHtml = `<div class="slot-hint-stage1">İpucu 1/3 · ${esc(it.kaynakTuru)} · ${aliasNote}</div>`;
      } else {
        const hiddenLbl = isSeminarHidden
          ? "Açmak için tıklayın"
          : isOptionalRank
          ? "İleri kademe (isteğe bağlı)"
          : "Gizli madde";
        bodyHtml = `<div class="slot-hidden-placeholder">#${idx + 1} · ${hiddenLbl}</div>`;
      }

      let footHtml = "";
      if (isFound) {
        footHtml = `<div class="slot-foot"><span>✓ Hatırlandı · Kaynak ↗</span>${srsBtnHtml}</div>`;
      } else if (isLearned) {
        footHtml = `<div class="slot-foot"><span>📖 Öğrenildi · Kaynak ↗</span>${srsBtnHtml}</div>`;
      } else if (isMissed) {
        footHtml = `<div class="slot-foot"><span>Kaçırıldı · Kaynak ↗</span>${srsBtnHtml}</div>`;
      } else if (isSeminarHidden) {
        footHtml = `<div class="slot-foot"><span>${esc(it.kaynakTuru)}</span><span class="seminar-tap-hint">Tıkla &amp; Aç</span></div>`;
      } else {
        const closeTag = isClose ? `<span class="close-pill">Yaklaştınız!</span>` : `<span>${esc(it.kaynakTuru)}</span>`;
        const hintBtnHtml =
          hintLevel < 3
            ? `<button type="button" class="slot-hint-btn" data-card-hint="${esc(it.id)}" title="Aşamalı güvenli ipucu aç">İpucu (${hintLevel}/3)</button>`
            : `<span class="slot-hint-max">3/3</span>`;
        const learnBtnHtml = !EXAM.active
          ? `<button type="button" class="slot-learn-btn" data-learn-card="${esc(it.id)}" title="Diğer kartları bozmadan yalnızca bu kartı aç ve öğren">Öğren</button>`
          : "";
        footHtml = `<div class="slot-foot">${closeTag}<span class="slot-actions">${hintBtnHtml}${learnBtnHtml}</span></div>`;
      }

      return `
        <div class="${cls}" ${interactiveAttrs}>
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

  if (EXAM.active) {
    updateExamBarUI();
    if (foundCount === total) {
      setFeedback(`Bu panonun tamamını (%100) açtınız! Sonraki panoya geçebilirsiniz.`, "ok");
    }
  } else if (targetDoneCount === targetTotal || PLAY.revealedAll) {
    showFinishBanner(board, foundCount, score, rank, rankCap, targetTotal);
  }
}

function showFinishBanner(board, foundCount, score, rank, rankCap = 5, targetTotal = board.itemCount) {
  stopTimer();
  const reviewCandidateIds = board.items
    .filter((it) => !PLAY.foundIds.has(it.id) && (PLAY.revealedAll || PLAY.learnedIds.has(it.id)))
    .map((it) => it.id);
  const banner = $("finish-banner");
  banner.classList.remove("hidden");

  if (rankCap < 5 && !PLAY.revealedAll) {
    $("finish-summary").innerHTML = `Hedef kademe tamamlandı! <strong>${targetTotal}</strong> hedef maddenin tamamını çalıştınız (<strong>${foundCount} hatırlandı · ${PLAY.learnedIds.size} öğrenildi · ${score} puan</strong>). İsterseniz üst kademe kartlarını da açarak inceleyebilirsiniz.`;
  } else if (reviewCandidateIds.length === 0) {
    $("finish-summary").innerHTML = `Tebrikler! <strong>${board.itemCount}/${board.itemCount}</strong> maddenin tamamını kendiniz hatırladınız (<strong>${score} puan · ${esc(rank.title)}</strong>).`;
  } else {
    $("finish-summary").innerHTML = `Pano tamamlandı: <strong>${foundCount}/${board.itemCount}</strong> madde hatırlandı (<strong>${score} puan · ${esc(rank.title)}</strong>). Öğrenilen/kaçırılan <strong>${reviewCandidateIds.length}</strong> maddeyi tek tıkla SM-2 tekrarına veya Anki'ye aktarabilirsiniz.`;
  }
  $("btn-enqueue-missed").classList.toggle("hidden", reviewCandidateIds.length === 0);
  $("btn-finish-anki").classList.toggle("hidden", reviewCandidateIds.length === 0);
}

function setFeedback(text, kind) {
  const el = $("recall-feedback");
  el.textContent = text;
  el.className = "feedback-line" + (kind ? ` ${kind}` : "");
}

function setFeedbackHtml(html, kind) {
  const el = $("recall-feedback");
  el.innerHTML = html;
  el.className = "feedback-line" + (kind ? ` ${kind}` : "");
}

function learnSingleCard(itemId) {
  if (EXAM.active || PLAY.revealedAll) return;
  const item = ITEMS_BY_ID.get(itemId);
  if (!item || PLAY.foundIds.has(itemId) || PLAY.learnedIds.has(itemId)) return;
  PLAY.learnedIds.add(itemId);
  PLAY.lastFoundId = itemId;
  PLAY.closeHintIds.delete(itemId);
  persistBoardProgress(false);
  setFeedback(
    `📖 Öğrenildi: "${item.yanit}" (${item.kademe}) — Alıntı ve kaynak için karta tıklayın veya +Tekrar'a ekleyin.`,
    "ok"
  );
  renderPlayState();
}

function recordFoundItem(item) {
  PLAY.foundIds.add(item.id);
  PLAY.learnedIds.delete(item.id);
  PLAY.lastFoundId = item.id;
  PLAY.closeHintIds.delete(item.id);
  STATE.stats.totalRevealedCorrect = (STATE.stats.totalRevealedCorrect || 0) + 1;
  if (EXAM.active) {
    if (!EXAM.foundByBoard[PLAY.boardId]) EXAM.foundByBoard[PLAY.boardId] = new Set();
    EXAM.foundByBoard[PLAY.boardId].add(item.id);
  }
}

function getAlreadyOpenedSet() {
  return new Set([...PLAY.foundIds, ...PLAY.learnedIds]);
}

function handleRecallSubmit(e) {
  e.preventDefault();
  if (PLAY.revealedAll) return;
  const input = $("recall-input");
  const raw = input.value.trim();
  if (!raw) return;

  const matchOpts = { flexible: STATE.flexibleMatch !== false };

  // 1. Try whole phrase first (protects answers that naturally include punctuation)
  const fullRes = matchAnswer(raw, PLAY.prepared, getAlreadyOpenedSet(), matchOpts);
  if (fullRes.status === "match") {
    PLAY.closeHintIds.clear();
    recordFoundItem(fullRes.item);
    touchActivity(STATE, 1);
    persistBoardProgress(EXAM.active);
    input.value = "";
    const prefix =
      fullRes.matchedVia === "concept"
        ? `✓ Doğru klinik kavram! Ana başlık: "${fullRes.item.yanit}"`
        : `✓ Doğru! "${fullRes.item.yanit}"`;
    setFeedback(`${prefix} (${fullRes.item.kademe}, +${fullRes.item.points} puan)`, "ok");
    renderPlayState();
    return;
  }

  // 2. Comma / semicolon multi-term batch entry
  const parts = parseBatchInputs(raw);
  if (parts.length >= 2) {
    const matched = [];
    const already = [];
    const missed = [];
    const closeIds = new Set();
    let closeCandidate = null;

    for (const part of parts) {
      const r = matchAnswer(part, PLAY.prepared, getAlreadyOpenedSet(), matchOpts);
      if (r.status === "match") {
        recordFoundItem(r.item);
        matched.push(r.item);
      } else if (r.status === "already") {
        already.push(r.item.yanit);
      } else if (r.status === "close" || r.status === "ambiguous") {
        closeCandidate = r.item;
        if (r.items) r.items.forEach((x) => closeIds.add(x.id));
        else if (r.item) closeIds.add(r.item.id);
        missed.push(part);
      } else {
        missed.push(part);
      }
    }

    if (matched.length > 0) {
      PLAY.closeHintIds = closeIds;
      touchActivity(STATE, matched.length);
      persistBoardProgress(EXAM.active);
      input.value = "";
      const pts = matched.reduce((s, it) => s + it.points, 0);
      const names = matched
        .slice(0, 3)
        .map((it) => `"${it.yanit}"`)
        .join(", ");
      const extra = matched.length > 3 ? ` +${matched.length - 3} madde` : "";
      const missNote = missed.length > 0 ? ` · Eşleşmeyen: ${missed.join(", ")}` : "";
      setFeedback(`✓ ${matched.length} madde açıldı (+${pts}p): ${names}${extra}${missNote}`, "ok");
      renderPlayState();
      return;
    }

    if (closeCandidate) {
      PLAY.closeHintIds = closeIds;
      setFeedback(
        `Çoklu girişte eşleşen olmadı; ilgili kart(lar) vurgulandı — biraz daha özgül terim deneyin.`,
        "warn"
      );
      renderPlayState();
      return;
    }

    if (already.length > 0) {
      setFeedback(`Yazılan terimler zaten açılmış: ${already.slice(0, 3).join(", ")}.`, "warn");
      input.select();
      return;
    }
  }

  // 3. Single-entry non-match outcomes
  if (fullRes.status === "already") {
    PLAY.closeHintIds.clear();
    setFeedback(`Bu madde zaten açıldı: "${fullRes.item.yanit}". Farklı bir madde deneyin.`, "warn");
    input.select();
  } else if (fullRes.status === "ambiguous") {
    PLAY.closeHintIds = new Set((fullRes.items || []).map((x) => x.id));
    setFeedback(
      `"${raw}" bu panoda ${fullRes.count} gizli kartta geçiyor (vurgulandı) — ayırt etmek için bir kelime daha ekleyin.`,
      "warn"
    );
    renderPlayState();
  } else if (fullRes.status === "close") {
    const item = fullRes.item;
    PLAY.closeHintIds = new Set([item.id]);
    const masked = esc(buildMaskedHint(item.yanit));
    const learnBtn = !EXAM.active
      ? ` <button type="button" class="inline-fb-btn" data-fb-learn="${esc(item.id)}">Öğren (Aç)</button>`
      : "";
    setFeedbackHtml(
      `Çok yaklaştınız (${esc(item.kademe)})! Baş harfler: <code>${masked}</code> <button type="button" class="inline-fb-btn" data-fb-hint="${esc(item.id)}">Alıntı İpucu</button>${learnBtn}`,
      "warn"
    );
    renderPlayState();
    const slotEl = document.getElementById(`slot-${item.id}`);
    if (slotEl) slotEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } else {
    PLAY.closeHintIds.clear();
    setFeedback(`"${raw}" bu panodaki kalan maddelerle eşleşmedi.`, "err");
    input.classList.remove("shake");
    void input.offsetWidth;
    input.classList.add("shake");
    input.select();
  }
}

function advanceCardHint(itemId) {
  const board = BOARDS_BY_ID.get(PLAY.boardId);
  if (!board || PLAY.revealedAll || PLAY.foundIds.has(itemId) || PLAY.learnedIds.has(itemId)) return;
  const item = board.items.find((x) => x.id === itemId);
  if (!item) return;

  const current = PLAY.hintLevels.get(itemId) || 0;
  const next = Math.min(3, current + 1);
  PLAY.hintLevels.set(itemId, next);
  if (EXAM.active) {
    if (!EXAM.hintLevelsByBoard[PLAY.boardId]) EXAM.hintLevelsByBoard[PLAY.boardId] = new Map();
    EXAM.hintLevelsByBoard[PLAY.boardId].set(itemId, next);
  }

  if (next === 1) {
    setFeedback(
      `İpucu 1/3 (${item.kademe}): Kaynak türü "${item.kaynakTuru}" · ${item.aliases.length} eş anlamlı kabul edilir.`,
      "warn"
    );
  } else if (next === 2) {
    setFeedback(`İpucu 2/3 (${item.kademe}): ${buildMaskedHint(item.yanit)}`, "warn");
  } else {
    const safeQ = buildSafeQuoteHint(item.alinti, item);
    setFeedback(`İpucu 3/3 (${item.kademe}): “${safeQ}”`, "warn");
  }
  renderPlayState();
  $("recall-input").focus();
}

function handleGlobalHint() {
  const board = BOARDS_BY_ID.get(PLAY.boardId);
  if (!board || PLAY.revealedAll) return;

  const rankCap = EXAM.active ? 5 : Number(STATE.targetRankMax) || 5;
  // Prefer unfound target-rank card with lowest hint level (0 -> 1 -> 2)
  let candidate = null;
  for (let targetLvl = 0; targetLvl < 3; targetLvl++) {
    candidate = board.items.find(
      (it) =>
        it.rankOrder <= rankCap &&
        !PLAY.foundIds.has(it.id) &&
        !PLAY.learnedIds.has(it.id) &&
        (PLAY.hintLevels.get(it.id) || 0) === targetLvl
    );
    if (candidate) break;
  }
  if (!candidate) {
    for (let targetLvl = 0; targetLvl < 3; targetLvl++) {
      candidate = board.items.find(
        (it) =>
          !PLAY.foundIds.has(it.id) &&
          !PLAY.learnedIds.has(it.id) &&
          (PLAY.hintLevels.get(it.id) || 0) === targetLvl
      );
      if (candidate) break;
    }
  }
  if (!candidate) {
    setFeedback("Tüm kalan maddeler için 3/3 ipuçları zaten açıldı.", "warn");
    return;
  }
  advanceCardHint(candidate.id);
}

function startTimer() {
  stopTimer();
  const disp = $("timer-display");
  disp.classList.remove("hidden", "urgent");
  const renderTick = () => {
    disp.textContent = formatClock(PLAY.timerSeconds);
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

/* ==================== KARMA SPECIALTY EXAM SIMULATOR ==================== */

function renderExamSetup() {
  const picker = $("exam-topics-picker");
  if (picker && DATA?.meta?.topics) {
    picker.innerHTML = DATA.meta.topics
      .map((t) => {
        const checked = EXAM.selectedTopics.has(t.slug);
        const color = TOPIC_COLORS[t.slug] || "#0f766e";
        return `
          <button type="button" class="exam-topic-chip${checked ? " active" : ""}" data-exam-topic="${esc(t.slug)}" aria-pressed="${checked ? "true" : "false"}">
            <span class="hero-topic-dot" style="background:${color}"></span>
            <span>${esc(t.short)}</span>
            <span class="badge-mono">${t.boardCount}</span>
          </button>
        `;
      })
      .join("");
  }

  const countEl = $("exam-selected-count");
  if (countEl && DATA?.meta?.topics) {
    countEl.textContent = `${EXAM.selectedTopics.size} / ${DATA.meta.topics.length} modül`;
  }

  document.querySelectorAll("[data-exam-len]").forEach((btn) => {
    btn.classList.toggle("active", Number(btn.dataset.examLen) === EXAM.configLen);
  });

  renderExamHistory();
}

function renderExamHistory() {
  const host = $("exam-history-list");
  if (!host) return;
  const list = STATE.examHistory || [];
  if (list.length === 0) {
    host.innerHTML = `<p class="muted" style="margin:6px 0 0">Henüz tamamlanmış uzmanlık denemeniz yok. Sol taraftan modül kapsamını seçip ilk karma denemenizi başlatabilirsiniz.</p>`;
    return;
  }
  host.innerHTML = list
    .map((h) => {
      const pct = h.totalItems > 0 ? Math.round((h.totalFound / h.totalItems) * 100) : 0;
      const dt = (h.date || "").slice(0, 10);
      return `
        <div class="exam-history-row">
          <div>
            <strong>${esc(h.boardCount)} Pano · ${esc(h.topicLabel || "Karma")}</strong>
            <div class="muted" style="font-size:12px">${esc(dt)} · Süre: ${esc(h.elapsedText || "-")}</div>
          </div>
          <div class="exam-history-right">
            <span class="badge badge-mono">${h.totalFound}/${h.totalItems} (%${pct})</span>
            <span class="rank-pill rank-${h.rankLevel || 1}">${esc(h.rankTitle || "İntörn")}</span>
          </div>
        </div>
      `;
    })
    .join("");
}

function launchExam() {
  if (EXAM.selectedTopics.size === 0) {
    toast("Lütfen en az 1 klinik modül seçin.");
    return;
  }

  // Group eligible boards by topic so multi-module exams sample evenly across modules
  const byTopic = new Map();
  for (const b of DATA.boards) {
    if (!EXAM.selectedTopics.has(b.topicSlug)) continue;
    if (!byTopic.has(b.topicSlug)) byTopic.set(b.topicSlug, []);
    byTopic.get(b.topicSlug).push(b);
  }
  const shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  const topicKeys = shuffle([...byTopic.keys()]);
  for (const k of topicKeys) shuffle(byTopic.get(k));

  const picked = [];
  let round = 0;
  while (picked.length < EXAM.configLen) {
    let addedInRound = false;
    for (const k of topicKeys) {
      const list = byTopic.get(k);
      if (round < list.length) {
        picked.push(list[round]);
        addedInRound = true;
        if (picked.length >= EXAM.configLen) break;
      }
    }
    if (!addedInRound) break;
    round++;
  }

  if (picked.length === 0) {
    toast("Seçili modüllerde pano bulunamadı.");
    return;
  }

  EXAM.active = true;
  EXAM.boards = picked;
  EXAM.idx = 0;
  EXAM.foundByBoard = {};
  EXAM.hintLevelsByBoard = {};
  for (const b of picked) {
    EXAM.foundByBoard[b.id] = new Set();
    EXAM.hintLevelsByBoard[b.id] = new Map();
  }
  EXAM.totalSeconds = picked.length * 180;
  EXAM.timerSeconds = EXAM.totalSeconds;
  EXAM.lastReport = null;

  $("exam-report").classList.add("hidden");
  startExamTimer();
  openBoard(picked[0].id, { examMode: true, skipHash: true });
  updateGlobalCounters();
  toast(`${picked.length} panoluk uzmanlık denemesi başladı (${picked.length * 3} dk).`);
}

function updateExamBarUI() {
  if (!EXAM.active) return;
  $("exam-bar-step").textContent = `Pano ${EXAM.idx + 1} / ${EXAM.boards.length}`;
  let totalScore = 0;
  for (const b of EXAM.boards) {
    totalScore += computeBoardScore(b, EXAM.foundByBoard[b.id] || new Set());
  }
  $("exam-bar-score").textContent = totalScore;
  const nextBtn = $("btn-exam-next");
  if (nextBtn) {
    nextBtn.textContent = EXAM.idx + 1 < EXAM.boards.length ? "Sonraki Pano →" : "1. Panoya Dön ↺";
  }
  const timerEl = $("exam-timer-display");
  if (timerEl) {
    timerEl.textContent = formatClock(EXAM.timerSeconds);
    timerEl.classList.toggle("urgent", EXAM.timerSeconds <= 60);
  }
  const navExam = $("nav-exam-count");
  if (navExam) navExam.textContent = `${EXAM.idx + 1}/${EXAM.boards.length}`;
}

function startExamTimer() {
  stopExamTimer();
  updateExamBarUI();
  EXAM.timerHandle = setInterval(() => {
    EXAM.timerSeconds--;
    updateExamBarUI();
    if (EXAM.timerSeconds <= 0) {
      finishExam("Süre doldu");
    }
  }, 1000);
}

function stopExamTimer() {
  if (EXAM.timerHandle) {
    clearInterval(EXAM.timerHandle);
    EXAM.timerHandle = null;
  }
}

function finishExam(reason = "Tamamlandı") {
  if (!EXAM.active) return;
  stopExamTimer();
  EXAM.active = false;
  $("exam-bar").classList.add("hidden");
  $("play-topbar").classList.remove("hidden");

  let totalFound = 0;
  let totalItems = 0;
  let totalScore = 0;
  let maxPoints = 0;
  const allMissedIds = [];
  const rows = [];

  for (const b of EXAM.boards) {
    const fSet = EXAM.foundByBoard[b.id] || new Set();
    const score = computeBoardScore(b, fSet);
    const missedIds = b.items.filter((it) => !fSet.has(it.id)).map((it) => it.id);
    totalFound += fSet.size;
    totalItems += b.itemCount;
    totalScore += score;
    maxPoints += b.maxPoints;
    allMissedIds.push(...missedIds);
    rows.push({
      board: b,
      found: fSet.size,
      total: b.itemCount,
      score,
      maxPoints: b.maxPoints,
      pct: b.itemCount ? Math.round((fSet.size / b.itemCount) * 100) : 0,
      missedIds,
    });
  }

  const rank = getAcademicTitle(totalScore, maxPoints, totalFound, totalItems);
  const elapsedSec = Math.max(1, EXAM.totalSeconds - Math.max(0, EXAM.timerSeconds));
  const elapsedText = formatClock(elapsedSec);
  const topicLabel =
    EXAM.selectedTopics.size === DATA.meta.topics.length
      ? "Tüm 12 Modül"
      : `${EXAM.selectedTopics.size} Modül`;

  STATE.examHistory = STATE.examHistory || [];
  STATE.examHistory.unshift({
    date: new Date().toISOString(),
    boardCount: EXAM.boards.length,
    totalFound,
    totalItems,
    score: totalScore,
    maxPoints,
    rankTitle: rank.title,
    rankLevel: rank.level,
    elapsedText,
    topicLabel,
  });
  if (STATE.examHistory.length > 15) STATE.examHistory.length = 15;
  saveState(STATE);

  EXAM.lastReport = {
    reason,
    totalFound,
    totalItems,
    totalScore,
    maxPoints,
    rank,
    elapsedText,
    topicLabel,
    rows,
    allMissedIds,
  };

  switchTab("exam", { forceLeaveExam: true });
  renderExamReport();
}

function renderExamReport() {
  const host = $("exam-report");
  const r = EXAM.lastReport;
  if (!host || !r) return;

  const pct = r.totalItems > 0 ? Math.round((r.totalFound / r.totalItems) * 100) : 0;
  const weakest = [...r.rows].sort((a, b) => a.pct - b.pct)[0];

  host.innerHTML = `
    <div class="exam-report-head">
      <div class="exam-report-ring">${renderMasteryRingSvg(pct, 92, 8)}</div>
      <div class="exam-report-summary">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px">
          <span class="exam-pill">DENEME KARNESİ · ${esc(r.reason.toUpperCase())}</span>
          <span class="rank-pill rank-${r.rank.level}">${esc(r.rank.title)}</span>
        </div>
        <h3>${r.totalFound} / ${r.totalItems} madde açıldı · ${r.totalScore} / ${r.maxPoints} puan</h3>
        <p class="muted" style="margin:4px 0 0">
          Kapsam: ${esc(r.topicLabel)} (${r.rows.length} pano) · Geçen süre: ${esc(r.elapsedText)}
          ${weakest && weakest.pct < 100 ? ` · En çok geliştirilecek alan: <strong>${esc(weakest.board.topicShort)} — ${esc(weakest.board.alan)} (%${weakest.pct})</strong>` : ""}
        </p>
      </div>
    </div>

    <div class="exam-report-rows">
      ${r.rows
        .map((row) => {
          const color = TOPIC_COLORS[row.board.topicSlug] || "#0f766e";
          return `
            <div class="exam-report-row">
              <div class="exam-report-row-top">
                <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
                  <span class="badge badge-topic" style="background:${color}">${esc(row.board.topicShort)}</span>
                  <span class="badge badge-domain">${esc(row.board.alan)}</span>
                  <span class="badge badge-mono">${esc(row.board.id.toUpperCase())}</span>
                </div>
                <div style="display:flex;gap:8px;align-items:center">
                  <span class="badge badge-mono">${row.found}/${row.total} (%${row.pct}) · ${row.score}p</span>
                  <button type="button" class="btn btn-ghost btn-sm" data-report-board="${esc(row.board.id)}">Panoyu İncele →</button>
                </div>
              </div>
              <p class="exam-report-q">${esc(row.board.soru)}</p>
              <div class="mini-bar"><div class="mini-bar-fill" style="width:${row.pct}%;background:${color}"></div></div>
            </div>
          `;
        })
        .join("")}
    </div>

    <div class="exam-report-actions">
      ${
        r.allMissedIds.length > 0
          ? `<button type="button" class="btn btn-primary btn-sm" id="btn-report-enqueue">Kaçırılan ${r.allMissedIds.length} Maddeyi Tekrara Ekle</button>
             <button type="button" class="btn btn-secondary btn-sm" id="btn-report-anki">Kaçırılanları Anki (.tsv)</button>`
          : ""
      }
      <button type="button" class="btn btn-secondary btn-sm" id="btn-report-print">Karneyi Yazdır / PDF</button>
      <button type="button" class="btn btn-ghost btn-sm" id="btn-report-close">Karneyi Kapat</button>
    </div>
  `;

  host.classList.remove("hidden");

  host.querySelectorAll("[data-report-board]").forEach((btn) => {
    btn.addEventListener("click", () => openBoard(btn.dataset.reportBoard));
  });
  const enqBtn = $("btn-report-enqueue");
  if (enqBtn) {
    enqBtn.addEventListener("click", () => {
      const added = enqueueItemsForSrs(STATE, r.allMissedIds);
      updateGlobalCounters();
      toast(`${added} kaçırılan madde SM-2 tekrar kuyruğuna eklendi.`);
    });
  }
  const ankiBtn = $("btn-report-anki");
  if (ankiBtn) {
    ankiBtn.addEventListener("click", () => {
      const pairs = r.allMissedIds
        .map((id) => {
          const item = ITEMS_BY_ID.get(id);
          return item ? { item, board: BOARDS_BY_ID.get(item.boardId) } : null;
        })
        .filter(Boolean);
      exportAnkiTsv(pairs, `crs-deneme-kacirilan-${todayKey()}.tsv`);
    });
  }
  const printBtn = $("btn-report-print");
  if (printBtn) printBtn.addEventListener("click", () => window.print());
  const closeBtn = $("btn-report-close");
  if (closeBtn) closeBtn.addEventListener("click", () => host.classList.add("hidden"));
}

/* ==================== SM-2 SPACED REPETITION ==================== */

function refreshSrsKpis() {
  const due = getDueSrsIds(STATE);
  const leeches = getLeechSrsIds(STATE, 2);
  const total = Object.keys(STATE.srs).length;
  const mature = Object.values(STATE.srs).filter((c) => (c.interval || 0) >= 14).length;
  $("srs-kpi-due").textContent = due.length;
  $("srs-kpi-total").textContent = total;
  $("srs-kpi-mature").textContent = mature;
  $("srs-kpi-leech").textContent = leeches.length;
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
  const W = 640,
    H = 126,
    padL = 24,
    padR = 24,
    baseY = 96,
    maxBarH = 66;
  const step = (W - padL - padR) / buckets.length;
  const barW = Math.min(46, step * 0.56);

  const barsSvg = buckets
    .map((b, idx) => {
      const cx = padL + idx * step + step / 2;
      const x = cx - barW / 2;
      const bh = b.count > 0 ? Math.max(8, Math.round((b.count / maxVal) * maxBarH)) : 4;
      const y = baseY - bh;
      const fill = b.isToday
        ? b.count > 0
          ? "var(--warning)"
          : "var(--border-strong)"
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
      <button type="button" class="btn btn-secondary btn-sm" data-srs-preset="asistan">+ 10 Asistan Temel</button>
      <button type="button" class="btn btn-secondary btn-sm" data-srs-preset="farmako">+ 10 Tedavi &amp; Farmakoloji</button>
      <button type="button" class="btn btn-secondary btn-sm" data-srs-preset="uzman">+ 10 Uzman / Doçent</button>
      <button type="button" class="btn btn-secondary btn-sm" data-srs-preset="yeni">+ 10 Yeni Modül Kartı</button>
    </div>
  `;
  host.querySelectorAll("[data-srs-preset]").forEach((btn) => {
    btn.addEventListener("click", () => handleSrsPreset(btn.dataset.srsPreset));
  });
}

function handleSrsPreset(kind) {
  const newModules = new Set(["psikoz", "travma", "yeme", "davranim", "kl_uyku"]);
  const pool = [];
  for (const b of DATA.boards) {
    for (const it of b.items) {
      if (STATE.srs[it.id]) continue;
      if (kind === "asistan" && (it.kademe === "İntörn" || it.kademe === "Asistan")) pool.push(it.id);
      else if (kind === "farmako" && /tedavi|farmak|ilaç/i.test(`${b.alan} ${b.soru}`)) pool.push(it.id);
      else if (kind === "uzman" && (it.kademe === "Uzman" || it.kademe === "Doçent")) pool.push(it.id);
      else if (kind === "yeni" && newModules.has(b.topicSlug)) pool.push(it.id);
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
  const leeches = getLeechSrsIds(STATE, 2);
  if (SRS_LEECH_ONLY && leeches.length === 0) {
    SRS_LEECH_ONLY = false;
  }
  $("srs-leech-banner").classList.toggle("hidden", !SRS_LEECH_ONLY);
  $("btn-srs-leech-toggle").classList.toggle("active", SRS_LEECH_ONLY);

  const activeQueue = SRS_LEECH_ONLY ? leeches : getDueSrsIds(STATE);
  SRS_SESSION.queue = activeQueue;
  if (!SRS_SESSION.currentId || !activeQueue.includes(SRS_SESSION.currentId)) {
    SRS_SESSION.currentId = activeQueue[0] || null;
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
            ? "Yukarıdan konu/alan/kademe seçerek hemen 10–20 kartlık bir deste oluşturabilir veya panolarda/denemelerde kaçırdığınız maddeleri buraya aktarabilirsiniz."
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
  const safeQuote = buildSafeQuoteHint(item.alinti, item);
  const isLeech = (cardState.lapses || 0) >= 2;

  stage.innerHTML = `
    <div class="srs-card">
      <div class="srs-card-meta">
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <span class="badge badge-topic" style="background:${color}">${esc(board.topicShort)}</span>
          <span class="badge badge-domain">${esc(board.alan)}</span>
          <span class="rank-pill rank-${item.rankOrder}">${esc(item.kademe)}</span>
          ${isLeech ? `<span class="badge badge-leech">Zorlanılan (${cardState.lapses} hata)</span>` : ""}
        </div>
        <span class="badge badge-mono">Kalan: ${SRS_SESSION.queue.length} · Tekrar #${(cardState.reps || 0) + 1}</span>
      </div>

      <p class="srs-card-q">${esc(board.soru)}</p>

      <div class="srs-hint-box">
        <strong>Hedef madde ipucu (${esc(item.kademe)}):</strong>
        ${
          SRS_SESSION.flipped
            ? `<span>${esc(buildMaskedHint(item.yanit))}</span><br><em style="font-size:12.5px">“${esc(item.alinti)}”</em>`
            : SRS_SESSION.showHint
            ? `<span>${esc(buildMaskedHint(item.yanit))}</span><br><em style="font-size:12.5px">“${esc(safeQuote)}”</em>`
            : `<span>Spoiler-güvenli literatür ipucu için "İpucu Göster"e tıklayın veya aklınızdaki terimi aşağıya yazın.</span>`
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
              <button type="button" class="btn btn-secondary" id="btn-srs-hint">Güvenli İpucu Göster</button>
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
      const res = matchAnswer(val, singlePrepared, new Set(), { flexible: STATE.flexibleMatch !== false });
      if (res.status === "match") {
        SRS_SESSION.flipped = true;
        SRS_SESSION.typedStatus = { kind: "ok", msg: "✓ Tam isabet!" };
        toast("✓ Doğru hatırladınız!");
        renderSrsStage();
      } else if (res.status === "close") {
        SRS_SESSION.typedStatus = { kind: "warn", msg: "Çok yaklaştınız — yanıtı açıp karşılaştırabilirsiniz." };
        renderSrsStage();
      } else {
        SRS_SESSION.typedStatus = { kind: "err", msg: "Eşleşmedi — güvenli ipucu alabilir veya yanıtı açabilirsiniz." };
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
  touchActivity(STATE, 1);
  saveState(STATE);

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

/* ==================== ANKI TSV EXPORT & HEATMAP ==================== */

function cleanAnkiCell(str) {
  return String(str ?? "")
    .replace(/\t/g, " ")
    .replace(/\r?\n/g, "<br>");
}

function exportAnkiTsv(pairs, filename) {
  if (!pairs || pairs.length === 0) {
    toast("Dışa aktarılacak madde bulunamadı.");
    return;
  }
  const lines = [
    "#separator:tab",
    "#html:true",
    "#tags column:3",
  ];
  for (const { item, board } of pairs) {
    const front = `<b>[${esc(board.topicShort)} · ${esc(board.alan)} · ${esc(item.kademe)}]</b><br>${esc(board.soru)}<br><br><small><i>İpucu: ${esc(buildMaskedHint(item.yanit))}</i></small>`;
    const aliasesHtml =
      item.aliases && item.aliases.length
        ? `<br><small>Eş anlamlılar: ${esc(item.aliases.join(", "))}</small>`
        : "";
    const back = `<b>${esc(item.yanit)}</b>${aliasesHtml}<br><br><blockquote>${esc(item.alinti)}</blockquote><small>${esc(item.kaynak)} (${esc(item.doiPmid)})</small>`;
    const tags = `CRS ${board.topicSlug} ${item.kademe.replace(/\s+/g, "_")}`;
    lines.push(`${cleanAnkiCell(front)}\t${cleanAnkiCell(back)}\t${cleanAnkiCell(tags)}`);
  }

  const blob = new Blob(["\uFEFF" + lines.join("\n")], {
    type: "text/tab-separated-values;charset=utf-8",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
  toast(`${pairs.length} kart Anki (.tsv) formatında indirildi.`);
}

function renderActivityHeatmap() {
  const host = $("activity-heatmap-card");
  if (!host) return;
  const log = STATE.stats.dailyLog || {};
  const today = todayKey();
  const todayCount = log[today] || 0;
  const goal = STATE.dailyGoal || 20;
  const goalPct = Math.min(100, Math.round((todayCount / goal) * 100));

  // Build 12 weeks (84 days) ending today
  const cells = [];
  let total84 = 0;
  let activeDays = 0;
  const now = new Date();
  const todayDow = (now.getDay() + 6) % 7; // Mon=0..Sun=6
  const totalCols = 12;
  const totalSlots = (totalCols - 1) * 7 + (todayDow + 1);

  for (let offset = -(totalSlots - 1); offset <= 0; offset++) {
    const key = addDaysKey(offset, now);
    const cnt = log[key] || 0;
    total84 += cnt;
    if (cnt > 0) activeDays++;
    const idx = offset + (totalSlots - 1);
    const col = Math.floor(idx / 7);
    const row = idx % 7;
    const lvl = cnt === 0 ? 0 : cnt <= 4 ? 1 : cnt <= 14 ? 2 : 3;
    cells.push({ key, cnt, col, row, lvl });
  }

  const cellSize = 14;
  const gap = 4;
  const padL = 34;
  const padT = 10;
  const svgW = padL + totalCols * (cellSize + gap) + 8;
  const svgH = padT + 7 * (cellSize + gap) + 6;
  const dayLabels = [
    { row: 0, text: "Pzt" },
    { row: 2, text: "Çar" },
    { row: 4, text: "Cum" },
    { row: 6, text: "Paz" },
  ];

  const rectsSvg = cells
    .map((c) => {
      const x = padL + c.col * (cellSize + gap);
      const y = padT + c.row * (cellSize + gap);
      return `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="3" class="hm-cell hm-lvl-${c.lvl}"><title>${esc(c.key)}: ${c.cnt} madde</title></rect>`;
    })
    .join("");

  const labelsSvg = dayLabels
    .map((d) => {
      const y = padT + d.row * (cellSize + gap) + 11;
      return `<text x="0" y="${y}" fill="var(--muted)" font-family="var(--font-sans)" font-size="10">${d.text}</text>`;
    })
    .join("");

  host.innerHTML = `
    <div class="heatmap-head">
      <div>
        <h3>Son 12 Haftalık Çalışma Isı Haritası</h3>
        <span class="muted">${activeDays} aktif gün · toplam ${total84} açılan/tekrarlanan madde</span>
      </div>
      <div class="daily-goal-box">
        <div class="daily-goal-top">
          <span>Günlük Hedef</span>
          <strong>${todayCount} / ${goal} madde ${todayCount >= goal ? "✓" : ""}</strong>
        </div>
        <div class="mini-bar"><div class="mini-bar-fill" style="width:${goalPct}%"></div></div>
      </div>
    </div>
    <div class="heatmap-body">
      <svg class="heatmap-svg" viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}" role="img" aria-label="12 haftalık çalışma ısı haritası">
        ${labelsSvg}
        ${rectsSvg}
      </svg>
      <div class="heatmap-legend">
        <span>Az</span>
        <span class="hm-swatch hm-lvl-0"></span>
        <span class="hm-swatch hm-lvl-1"></span>
        <span class="hm-swatch hm-lvl-2"></span>
        <span class="hm-swatch hm-lvl-3"></span>
        <span>Çok</span>
      </div>
    </div>
  `;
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
          <div class="analytics-mini-stat"><span>Deneme sayısı</span><b>${(STATE.examHistory || []).length}</b></div>
        </div>
      </div>
    </div>
    <div class="analytics-card">
      <h3>Konulara Göre Hakimiyet (12 Modül)</h3>
      <div class="analytics-scroll-bars">
        ${renderClickableBars(byTopic, "topic")}
      </div>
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

function getFilteredAtlasPairs() {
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
          `${it.yanit} ${it.aliases.join(" ")} ${it.alinti} ${it.kaynak} ${it.doiPmid} ${b.soru} ${b.topicShort}`
        );
        if (!hay.includes(qNorm)) continue;
      }
      matches.push({ item: it, board: b });
    }
  }
  return matches;
}

function renderAtlasList() {
  const matches = getFilteredAtlasPairs();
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
            <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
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

  // Ecosystem Bridges
  const bridges = findEcosystemBridges(it, board);
  const bBlock = $("modal-bridges-block");
  const bHost = $("modal-bridges");
  if (bBlock && bHost && bridges.length > 0) {
    bHost.innerHTML = bridges
      .map(
        (br) => `
          <a href="${esc(br.url)}" target="_blank" rel="noopener noreferrer" class="bridge-pill">
            <strong>${esc(br.title)} ↗</strong>
            <span>${esc(br.desc)}</span>
          </a>
        `
      )
      .join("");
    bBlock.classList.remove("hidden");
  } else if (bBlock) {
    bBlock.classList.add("hidden");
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

/* ==================== DEEP LINKING & ROUTING ==================== */

function handleHashRoute() {
  const raw = (location.hash || "").replace(/^#/, "").trim();
  if (!raw || raw === "panolar") {
    switchTab("boards", { skipHash: true });
    return;
  }
  if (raw.startsWith("pano/")) {
    const id = decodeURIComponent(raw.slice(5));
    if (BOARDS_BY_ID.has(id)) {
      openBoard(id, { skipHash: true });
      return;
    }
  }
  if (raw === "deneme") {
    switchTab("exam", { skipHash: true });
    return;
  }
  if (raw === "tekrar") {
    switchTab("srs", { skipHash: true });
    return;
  }
  if (raw === "atlas") {
    switchTab("atlas", { skipHash: true });
    return;
  }
  switchTab("boards", { skipHash: true });
}

/* ==================== BOOTSTRAP & EVENTS ==================== */

async function init() {
  applyTheme(STATE.theme || "light");
  applyFontScale(STATE.fontScale || 1);
  if ($("toggle-flexible")) {
    $("toggle-flexible").checked = STATE.flexibleMatch !== false;
  }

  if (
    "serviceWorker" in navigator &&
    (location.protocol === "https:" ||
      location.hostname === "localhost" ||
      location.hostname === "127.0.0.1")
  ) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  try {
    const resp = await fetch("data/questions.json?v=4");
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
  handleHashRoute();
}

function bindEvents() {
  window.addEventListener("hashchange", handleHashRoute);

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
  $("btn-start-exam-cta").addEventListener("click", () => switchTab("exam"));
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

  // Exam controls
  $("exam-len-group").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-exam-len]");
    if (!btn) return;
    EXAM.configLen = Number(btn.dataset.examLen) || 5;
    renderExamSetup();
    updateGlobalCounters();
  });
  $("exam-topics-picker").addEventListener("click", (e) => {
    const chip = e.target.closest("[data-exam-topic]");
    if (!chip) return;
    const slug = chip.dataset.examTopic;
    if (EXAM.selectedTopics.has(slug)) EXAM.selectedTopics.delete(slug);
    else EXAM.selectedTopics.add(slug);
    renderExamSetup();
  });
  $("btn-exam-topics-all").addEventListener("click", () => {
    for (const t of DATA.meta.topics) EXAM.selectedTopics.add(t.slug);
    renderExamSetup();
  });
  $("btn-exam-topics-neuro").addEventListener("click", () => {
    EXAM.selectedTopics = new Set(["dehb", "osb", "oob", "zy"]);
    renderExamSetup();
  });
  $("btn-exam-topics-mood").addEventListener("click", () => {
    EXAM.selectedTopics = new Set(["bp", "dep", "psikoz"]);
    renderExamSetup();
  });
  $("btn-exam-topics-clear").addEventListener("click", () => {
    EXAM.selectedTopics.clear();
    renderExamSetup();
  });
  $("btn-launch-exam").addEventListener("click", launchExam);
  $("btn-exam-next").addEventListener("click", () => {
    if (!EXAM.active || EXAM.boards.length === 0) return;
    EXAM.idx = (EXAM.idx + 1) % EXAM.boards.length;
    openBoard(EXAM.boards[EXAM.idx].id, { examMode: true, skipHash: true });
  });
  $("btn-exam-finish").addEventListener("click", () => {
    if (!EXAM.active) return;
    finishExam("Tamamlandı");
  });

  // Play view events
  $("btn-back-boards").addEventListener("click", () => switchTab("boards"));
  $("recall-form").addEventListener("submit", handleRecallSubmit);
  $("btn-hint").addEventListener("click", handleGlobalHint);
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
  $("toggle-flexible").addEventListener("change", (e) => {
    STATE.flexibleMatch = e.target.checked;
    saveState(STATE);
    toast(
      STATE.flexibleMatch
        ? "Esnek kabul açık: kısa kökler, kısaltmalar ve tekil terimler kabul edilir."
        : "Sıkı eşleşme açık: daha tam klinik ifade gerekir."
    );
  });
  $("toggle-seminar").addEventListener("change", (e) => {
    setSeminarMode(e.target.checked);
    toast(e.target.checked ? "Seminer / Eğitmen Modu açıldı." : "Seminer Modu kapatıldı.");
  });
  $("btn-seminar-hide-all").addEventListener("click", () => {
    PLAY.foundIds.clear();
    PLAY.learnedIds.clear();
    PLAY.hintLevels.clear();
    PLAY.closeHintIds.clear();
    PLAY.revealedAll = false;
    $("recall-input").disabled = false;
    $("finish-banner").classList.add("hidden");
    renderPlayState();
    toast("Tüm kartlar seminer sunumu için yeniden gizlendi.");
  });
  $("btn-copy-board-link").addEventListener("click", async () => {
    if (!PLAY.boardId) return;
    const url = `${location.origin}${location.pathname}#pano/${PLAY.boardId}`;
    try {
      await navigator.clipboard.writeText(url);
      toast("Pano bağlantısı panoya kopyalandı.");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      toast("Pano bağlantısı kopyalandı.");
    }
  });
  $("toggle-timer").addEventListener("change", (e) => {
    PLAY.timerEnabled = e.target.checked;
    if (PLAY.timerEnabled && !PLAY.revealedAll && !EXAM.active) {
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
  $("btn-finish-anki").addEventListener("click", () => {
    const board = BOARDS_BY_ID.get(PLAY.boardId);
    if (!board) return;
    const pairs = board.items
      .filter((it) => !PLAY.foundIds.has(it.id))
      .map((item) => ({ item, board }));
    exportAnkiTsv(pairs, `crs-${board.id}-kacirilan-${todayKey()}.tsv`);
  });
  $("btn-next-board").addEventListener("click", () => {
    const idx = DATA.boards.findIndex((b) => b.id === PLAY.boardId);
    const next = DATA.boards[(idx + 1) % DATA.boards.length];
    openBoard(next.id);
  });

  $("rank-legend").addEventListener("click", (e) => {
    const capBtn = e.target.closest("[data-rank-cap]");
    if (!capBtn || EXAM.active) return;
    STATE.targetRankMax = Number(capBtn.dataset.rankCap) || 5;
    saveState(STATE);
    const board = BOARDS_BY_ID.get(PLAY.boardId);
    if (board) {
      renderRankLegend(board);
      renderPlayState();
      const lbl =
        STATE.targetRankMax === 2
          ? "Temel (İntörn + Asistan)"
          : STATE.targetRankMax === 3
          ? "Uzmanlık (İntörn – Uzman)"
          : "Tüm Kademeler";
      toast(`Kademe odağı: ${lbl}`);
    }
  });

  $("recall-feedback").addEventListener("click", (e) => {
    const hBtn = e.target.closest("[data-fb-hint]");
    if (hBtn) {
      const id = hBtn.dataset.fbHint;
      PLAY.hintLevels.set(id, 2); // Jump straight to stage 3 quote hint on next advance
      advanceCardHint(id);
      return;
    }
    const lBtn = e.target.closest("[data-fb-learn]");
    if (lBtn) {
      learnSingleCard(lBtn.dataset.fbLearn);
    }
  });

  $("cards-board").addEventListener("click", (e) => {
    const srsBtn = e.target.closest("[data-card-srs]");
    if (srsBtn) {
      e.stopPropagation();
      const id = srsBtn.dataset.cardSrs;
      if (STATE.srs[id]) {
        delete STATE.srs[id];
        saveState(STATE);
        toast("Tekrar kuyruğundan çıkarıldı.");
      } else {
        enqueueItemsForSrs(STATE, [id]);
        toast("SM-2 tekrar kuyruğuna eklendi.");
      }
      updateGlobalCounters();
      renderPlayState();
      return;
    }
    const learnBtn = e.target.closest("[data-learn-card]");
    if (learnBtn) {
      e.stopPropagation();
      learnSingleCard(learnBtn.dataset.learnCard);
      return;
    }
    const hintBtn = e.target.closest("[data-card-hint]");
    if (hintBtn) {
      e.stopPropagation();
      advanceCardHint(hintBtn.dataset.cardHint);
      return;
    }
    const semSlot = e.target.closest("[data-seminar-reveal]");
    if (semSlot && PLAY.seminarMode && !EXAM.active) {
      const id = semSlot.dataset.seminarReveal;
      const item = ITEMS_BY_ID.get(id);
      if (item && !PLAY.foundIds.has(id)) {
        PLAY.foundIds.add(id);
        PLAY.lastFoundId = id;
        setFeedback(`Seminer açılışı: "${item.yanit}" (${item.kademe})`, "ok");
        renderPlayState();
      }
      return;
    }
    const slot = e.target.closest("[data-evidence-id]");
    if (slot) openEvidenceModal(slot.dataset.evidenceId);
  });

  // SRS events
  $("btn-srs-add-batch").addEventListener("click", handleAddSrsBatch);
  $("btn-srs-leech-toggle").addEventListener("click", () => {
    const leeches = getLeechSrsIds(STATE, 2);
    if (!SRS_LEECH_ONLY && leeches.length === 0) {
      toast("Henüz ≥2 kez 'Tekrar' işaretlenmiş zorlanılan kart yok.");
      return;
    }
    SRS_LEECH_ONLY = !SRS_LEECH_ONLY;
    renderSrsView();
  });
  $("btn-srs-leech-exit").addEventListener("click", () => {
    SRS_LEECH_ONLY = false;
    renderSrsView();
  });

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

  // Anki / Print / Backup / Import / Clear
  $("btn-export-anki").addEventListener("click", () => {
    const pairs = getFilteredAtlasPairs();
    const suffix = ATLAS_FILTERS.topic !== "all" ? ATLAS_FILTERS.topic : "tum-atlas";
    exportAnkiTsv(pairs, `crs-anki-${suffix}-${todayKey()}.tsv`);
  });
  $("btn-print-atlas").addEventListener("click", () => {
    window.print();
  });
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
      renderActivityHeatmap();
      renderAtlasList();
      toast("Yedek başarıyla geri yüklendi.");
    } catch (err) {
      toast(`Yedek yüklenemedi: ${err.message}`);
    }
    e.target.value = "";
  });
  $("btn-clear-all").addEventListener("click", () => {
    if (!confirm("Tüm pano ilerlemesi, deneme geçmişi ve aralıklı tekrar verileriniz silinsin mi?")) return;
    localStorage.removeItem("crs_soru_bankasi_v2");
    STATE = loadState();
    SRS_LEECH_ONLY = false;
    applyTheme(STATE.theme);
    applyFontScale(STATE.fontScale || 1);
    updateGlobalCounters();
    renderAnalytics();
    renderActivityHeatmap();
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
