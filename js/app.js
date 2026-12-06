import {
  normalizeText,
  prepareBoardMatcher,
  matchAnswer,
  buildMaskedHint,
  buildSafeQuoteHint,
  getShortestKeywordHint,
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
  ergen_kimlik: "#db2777",
  etik_adli: "#475569",
  gelisim: "#0d9488",
  kaygi: "#7c3aed",
  kl_uyku: "#0891b2",
  klinik_vaka: "#b91c1c",
  norobiyoloji: "#4f46e5",
  oob: "#1d4ed8",
  osb: "#b45309",
  pediatrik_kl: "#0e7490",
  psikofarma: "#2563eb",
  psikoz: "#4338ca",
  terapi_ebm: "#9333ea",
  travma: "#dc2626",
  yeme: "#ea580c",
  zy: "#9a3412",
  okul_bep: "#0369a1",
  aile_sistem: "#c2410c",
  psikometri: "#6d28d9",
  acil_kriz: "#dc2626",
};

const MODULE_CLUSTERS = {
  neuro: new Set(["gelisim", "norobiyoloji", "osb", "dehb", "oob", "zy"]),
  mood: new Set(["bp", "dep", "kaygi", "psikoz", "ergen_kimlik", "aile_sistem"]),
  clinical: new Set(["travma", "davranim", "yeme", "kl_uyku", "pediatrik_kl", "okul_bep"]),
  practice: new Set(["psikofarma", "acil_kriz", "terapi_ebm", "psikometri", "etik_adli", "klinik_vaka"]),
};

const CLUSTER_NAMES = {
  neuro: "Nörogelişim, Bebeklik & Nörobilim",
  mood: "Duygudurum, Kaygı, Ergen & Aile",
  clinical: "Travma, Davranım, Yeme, K-L & Okul",
  practice: "Farmakoloji, Acil, Terapi, Psikometri & Vinyet",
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
    board.topicSlug === "psikofarma" ||
    board.topicSlug === "acil_kriz" ||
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
    board.topicSlug === "pediatrik_kl" ||
    board.topicSlug === "acil_kriz" ||
    /\b(deliryum|konsultasyon|ameliyat|perioperatif|qtc|serotonin sendrom|noroleptik malign|nms|katatoni|anestezi|pediatrik|toksikoloji|antidot)\b/.test(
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

  if (board.topicSlug === "norobiyoloji") {
    add(
      "neurarium",
      "neurarium (3B Beyin & Reseptör)",
      "Devreler, reseptörler ve Türkçe turlar",
      "neurarium",
      null
    );
    add(
      "sapolsky",
      "Davranışın Biyolojisi",
      "Sapolsky dersleri · HPA ekseni, genetik & stres",
      "davranisin-biyolojisi",
      "davranisin-biyolojisi"
    );
  }

  if (board.topicSlug === "ergen_kimlik" && /\b(oyun|dijital|ekran|sosyal medya|algoritma|loot box|fomo|siber)\b/.test(text)) {
    add(
      "brainrot",
      "Brain Rot mu? Dijital Gençlik",
      "Oyun, kısa video, Aile Medya Planı & mevzuat",
      "brain-rot-mu",
      "brain-rot-mu"
    );
  }

  if (board.topicSlug === "klinik_vaka") {
    add(
      "kendinitest",
      "Kendini Test Et (1.500 Soru)",
      "Konu aramalı pratik & klinik ayırıcı testler",
      "kendini-test-et",
      "kendini-test-et"
    );
  }

  if (
    board.topicSlug === "psikometri" ||
    board.alan === "Değerlendirme" ||
    /\b(olcek|puan|tarama|m chat|ados|adi r|cbcl|conners|vanderbilt|cdi|rcads|scared|cy bocs|y bocs|k sads|crafft|audit|eat 26|scoff|capd|wisc|vineland|ygtss|ymrs|panss|ucla|cpds|sdq|c ssrs)\b/.test(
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

  if (board.topicSlug === "etik_adli" && /\b(yapay zeka|kvkk|anonim|telepsikiyatri|rapor|adli|etik)\b/.test(text)) {
    add(
      "ai-prompt",
      "ÇRS Klinik AI Prompt Rehberi",
      "KVKK güvenli şablonlar & klinik belgeler",
      "crs-ai-prompt-rehberi",
      null
    );
  }

  if (
    board.topicSlug === "terapi_ebm" &&
    /\b(savunma|aktarim|karsi aktarim|oyun|winnicott|psikodinamik|mentalizasyon|yansitici)\b/.test(text)
  ) {
    add(
      "psikodinamik",
      "Psikodinamik Okuma Rehberi",
      "Savunmalar, aktarım & gelişimsel kuram",
      "psikodinamik-okuma-rehberi",
      "psikodinamik-okuma-rehberi"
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
  } else if (["gelisim", "travma", "oob", "zy", "kl_uyku"].includes(board.topicSlug)) {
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
let BOARD_SEARCH_INDEX = new Map();
let STATE = loadState();

let ACTIVE_TAB = "boards";
let BOARD_FILTERS = {
  cluster: "all",
  topic: "all",
  domain: "all",
  status: "all",
  q: "",
  sort: STATE.boardSort || "curriculum",
};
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
  studyPreviewMode: false,
  focusRemaining: false,
  cheatSheetOpen: false,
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

function applyHeroCollapsed(collapsed, persist = true) {
  STATE.heroCollapsed = Boolean(collapsed);
  const hero = $("boards-hero");
  const btn = $("btn-toggle-hero");
  if (hero) hero.classList.toggle("is-collapsed", STATE.heroCollapsed);
  if (btn) {
    btn.setAttribute("aria-expanded", STATE.heroCollapsed ? "false" : "true");
    btn.textContent = STATE.heroCollapsed ? "Özeti Aç ▼" : "Özeti Daralt ▲";
  }
  if (persist) saveState(STATE);
}

function getBoardStats(b) {
  const prog = STATE.boardProgress[b.id];
  const foundSet = new Set(prog?.foundIds || []);
  const learnedList = (prog?.learnedIds || []).filter((id) => !foundSet.has(id));
  const found = foundSet.size;
  const learned = learnedList.length;
  const done = Math.min(b.itemCount, found + learned);
  const bestScore = prog?.bestScore || 0;
  const pct = b.itemCount > 0 ? Math.round((done / b.itemCount) * 100) : 0;
  const foundPct = b.itemCount > 0 ? Math.min(100, Math.round((found / b.itemCount) * 100)) : 0;
  const learnedPct = Math.max(0, Math.min(100 - foundPct, pct - foundPct));
  const coreCount = b._coreCount ?? b.items.filter((it) => it.rankOrder <= 2).length;
  const advCount = Math.max(0, b.itemCount - coreCount);
  const rankInfo = done > 0 ? getAcademicTitle(bestScore, b.maxPoints, done, b.itemCount) : null;
  return {
    found,
    learned,
    done,
    pct,
    foundPct,
    learnedPct,
    bestScore,
    lastPlayed: prog?.lastPlayed || "",
    coreCount,
    advCount,
    rankInfo,
  };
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

  // Hero metrics (counting both recalled foundIds and studied learnedIds)
  const allOpened = new Set();
  const allRecalled = new Set();
  let startedBoards = 0;
  for (const [, bp] of Object.entries(STATE.boardProgress)) {
    const fList = bp.foundIds || [];
    const lList = bp.learnedIds || [];
    if (fList.length > 0 || lList.length > 0) startedBoards++;
    for (const id of fList) {
      allOpened.add(id);
      allRecalled.add(id);
    }
    for (const id of lList) allOpened.add(id);
  }
  const totalItems = DATA?.meta?.itemCount || 3296;
  const totalBoards = DATA?.meta?.boardCount || 220;
  const pct = totalItems > 0 ? Math.round((allOpened.size / totalItems) * 100) : 0;

  if ($("hero-mastered")) {
    $("hero-mastered").textContent = allOpened.size;
    const learnedOnly = allOpened.size - allRecalled.size;
    if ($("metric-open-atlas")) {
      $("metric-open-atlas").title =
        learnedOnly > 0
          ? `${allRecalled.size} hatırlandı · ${learnedOnly} öğrenildi — Atlası aç`
          : `Kaynaklı Atlas ve analiz görünümünü aç`;
    }
  }
  if ($("hero-boards-started")) $("hero-boards-started").textContent = `${startedBoards} / ${totalBoards}`;
  if ($("hero-today-goal")) {
    $("hero-today-goal").textContent = `${todayCount} / ${goal}`;
    $("hero-today-goal").classList.toggle("goal-done-text", todayCount >= goal);
  }
  if ($("hero-srs-due")) {
    $("hero-srs-due").textContent = dueIds.length;
    $("hero-srs-due").classList.toggle("has-due-text", dueIds.length > 0);
  }

  const ringEl = $("hero-mastery-ring");
  if (ringEl) ringEl.innerHTML = renderMasteryRingSvg(pct, 60, 5.5);

  const leechEl = $("srs-kpi-leech");
  if (leechEl) leechEl.textContent = leechIds.length;
  const leechBtn = $("btn-srs-leech-toggle");
  if (leechBtn) {
    leechBtn.classList.toggle("has-leeches", leechIds.length > 0);
    leechBtn.classList.toggle("active", SRS_LEECH_ONLY);
  }

  renderQuickResumeStrip(dueIds.length);
  renderHeroScope();
}

function truncateText(str, maxLen = 78) {
  const s = String(str || "").trim();
  return s.length <= maxLen ? s : s.slice(0, maxLen - 1).trimEnd() + "…";
}

function renderQuickResumeStrip(dueCount = 0) {
  const host = $("quick-resume-strip");
  if (!host || !DATA?.boards?.length) return;

  let recentUnfinished = null;
  let recentAny = null;
  for (const b of DATA.boards) {
    const st = getBoardStats(b);
    if (!st.lastPlayed || st.done === 0) continue;
    if (!recentAny || st.lastPlayed > recentAny.st.lastPlayed) {
      recentAny = { b, st };
    }
    if (st.done < b.itemCount && (!recentUnfinished || st.lastPlayed > recentUnfinished.st.lastPlayed)) {
      recentUnfinished = { b, st };
    }
  }
  const resumeTarget = recentUnfinished || recentAny;
  const dailyBoard = BOARDS_BY_ID.get(getDailyBoardId()) || DATA.boards[0];
  const dailyStats = getBoardStats(dailyBoard);
  const dailyColor = TOPIC_COLORS[dailyBoard.topicSlug] || "#0f766e";

  const cards = [];
  if (resumeTarget) {
    const { b, st } = resumeTarget;
    const c = TOPIC_COLORS[b.topicSlug] || "#0f766e";
    const actionLbl = st.done < b.itemCount ? "Devam Et →" : "Tekrar Aç →";
    cards.push(`
      <button type="button" class="spotlight-card spotlight-resume" data-spotlight-board="${esc(b.id)}" style="--spot-color:${c}">
        <span class="spot-kicker"><i class="spot-dot" style="background:${c}"></i>Kaldığınız Pano · %${st.pct}</span>
        <strong class="spot-title">${esc(b.topicShort)} · ${esc(b.alan)}</strong>
        <span class="spot-desc">${esc(truncateText(b.soru, 74))}</span>
        <span class="spot-foot"><span>${st.done}/${b.itemCount} madde</span><b>${actionLbl}</b></span>
      </button>
    `);
  } else {
    const starter = BOARDS_BY_ID.get("dehb-1") || DATA.boards[0];
    const c = TOPIC_COLORS[starter.topicSlug] || "#0f766e";
    cards.push(`
      <button type="button" class="spotlight-card spotlight-resume" data-spotlight-board="${esc(starter.id)}" style="--spot-color:${c}">
        <span class="spot-kicker"><i class="spot-dot" style="background:${c}"></i>Başlangıç Önerisi</span>
        <strong class="spot-title">${esc(starter.topicShort)} · ${esc(starter.alan)}</strong>
        <span class="spot-desc">${esc(truncateText(starter.soru, 74))}</span>
        <span class="spot-foot"><span>${starter.itemCount} madde · Temel kademe</span><b>İlk Panoyu Aç →</b></span>
      </button>
    `);
  }

  cards.push(`
    <button type="button" class="spotlight-card" data-spotlight-board="${esc(dailyBoard.id)}" style="--spot-color:${dailyColor}">
      <span class="spot-kicker"><i class="spot-dot" style="background:${dailyColor}"></i>☀ Günün Panosu</span>
      <strong class="spot-title">${esc(dailyBoard.topicShort)} · ${esc(dailyBoard.alan)}</strong>
      <span class="spot-desc">${esc(truncateText(dailyBoard.soru, 74))}</span>
      <span class="spot-foot"><span>${dailyStats.done}/${dailyBoard.itemCount} madde</span><b>Panoyu Aç →</b></span>
    </button>
  `);

  if (dueCount > 0) {
    cards.push(`
      <button type="button" class="spotlight-card spotlight-due" data-spotlight-srs="1" style="--spot-color:var(--warning)">
        <span class="spot-kicker">🔁 SM-2 Aralıklı Tekrar</span>
        <strong class="spot-title">${dueCount} Kart Bugün Bekliyor</strong>
        <span class="spot-desc">Unutma eğrisi vadesi gelen maddeleri 2–3 dakikada gözden geçirin.</span>
        <span class="spot-foot"><span>Aktif hatırlama kuyruğu</span><b>Tekrara Geç →</b></span>
      </button>
    `);
  }

  host.innerHTML = cards.join("");
}

function renderHeroScope() {
  const allBtn = $("btn-all-topics");
  if (allBtn && DATA?.meta) {
    allBtn.textContent = `Tümü · ${DATA.meta.boardCount} pano`;
    allBtn.classList.toggle("active", BOARD_FILTERS.topic === "all" && BOARD_FILTERS.cluster === "all");
  }

  document.querySelectorAll("[data-cluster]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.cluster === (BOARD_FILTERS.cluster || "all"));
  });

  const grid = $("hero-topics-grid");
  if (grid && DATA?.meta?.topics) {
    const doneByTopic = new Map();
    const foundOnlyByTopic = new Map();
    for (const b of DATA.boards) {
      const st = getBoardStats(b);
      if (st.done > 0) {
        doneByTopic.set(b.topicSlug, (doneByTopic.get(b.topicSlug) || 0) + st.done);
        foundOnlyByTopic.set(b.topicSlug, (foundOnlyByTopic.get(b.topicSlug) || 0) + st.found);
      }
    }
    const activeClusterSet =
      BOARD_FILTERS.cluster && BOARD_FILTERS.cluster !== "all"
        ? MODULE_CLUSTERS[BOARD_FILTERS.cluster] || null
        : null;
    const visibleTopics = activeClusterSet
      ? DATA.meta.topics.filter((t) => activeClusterSet.has(t.slug))
      : DATA.meta.topics;

    grid.innerHTML = visibleTopics
      .map((t) => {
        const color = TOPIC_COLORS[t.slug] || t.accent || "#0f766e";
        const done = doneByTopic.get(t.slug) || 0;
        const foundOnly = foundOnlyByTopic.get(t.slug) || 0;
        const pct = t.itemCount > 0 ? Math.round((done / t.itemCount) * 100) : 0;
        const fPct = t.itemCount > 0 ? Math.min(100, Math.round((foundOnly / t.itemCount) * 100)) : 0;
        const lPct = Math.max(0, Math.min(100 - fPct, pct - fPct));
        const isActive = BOARD_FILTERS.topic === t.slug;
        return `
          <button type="button" class="hero-topic-card${isActive ? " active" : ""}" data-hero-topic="${esc(t.slug)}" style="--mod-color:${color}" title="${esc(t.title)} — ${done}/${t.itemCount} madde">
            <span class="hero-topic-top">
              <span class="hero-topic-dot" style="background:${color}"></span>
              <span class="hero-topic-name">${esc(t.short)}</span>
              <span class="hero-topic-pct${pct > 0 ? " started" : ""}">%${pct}</span>
            </span>
            <span class="hero-topic-meta">
              <span>${t.boardCount} pano</span>
              <span>${done}/${t.itemCount} md</span>
            </span>
            <span class="hero-topic-bar">
              <span class="bar-seg-found" style="width:${fPct}%;background:${color}"></span>
              <span class="bar-seg-learned" style="width:${lPct}%;background:${color}"></span>
            </span>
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
          `<span class="rank-ladder-pill r${r.order}" title="${r.count} madde">${esc(r.name)} <b>+${r.points}p</b></span>`
      )
      .join("");
    rankStrip.innerHTML = `<div class="rank-ladder-pills">${pills}</div>`;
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
      const fBar = $("boards-filter-bar");
      if (fBar && BOARD_FILTERS.topic !== "all") {
        const r = fBar.getBoundingClientRect();
        if (r.top > window.innerHeight * 0.52) {
          fBar.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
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

function renderDomainPills() {
  const host = $("domain-pills");
  if (!host || !DATA?.meta?.domains) return;

  const counts = new Map();
  let totalInTopic = 0;
  const clusterSet =
    BOARD_FILTERS.cluster && BOARD_FILTERS.cluster !== "all"
      ? MODULE_CLUSTERS[BOARD_FILTERS.cluster] || null
      : null;
  for (const b of DATA.boards) {
    if (clusterSet && !clusterSet.has(b.topicSlug)) continue;
    if (BOARD_FILTERS.topic !== "all" && b.topicSlug !== BOARD_FILTERS.topic) continue;
    totalInTopic++;
    counts.set(b.alan, (counts.get(b.alan) || 0) + 1);
  }

  const allActive = BOARD_FILTERS.domain === "all";
  let html = `<button type="button" class="domain-chip${allActive ? " active" : ""}" data-domain-val="all">Tüm Alanlar <span>${totalInTopic}</span></button>`;
  for (const d of DATA.meta.domains) {
    const cnt = counts.get(d.name) || 0;
    const active = BOARD_FILTERS.domain === d.name;
    const emptyCls = cnt === 0 && !active ? " is-empty" : "";
    html += `<button type="button" class="domain-chip${active ? " active" : ""}${emptyCls}" data-domain-val="${esc(d.name)}" ${cnt === 0 && !active ? "disabled" : ""}>${esc(d.name)} <span>${cnt}</span></button>`;
  }
  host.innerHTML = html;
}

function isFavoriteBoard(boardId) {
  return Array.isArray(STATE.favoriteBoards) && STATE.favoriteBoards.includes(boardId);
}

function toggleFavoriteBoard(boardId) {
  if (!boardId) return false;
  if (!Array.isArray(STATE.favoriteBoards)) STATE.favoriteBoards = [];
  const idx = STATE.favoriteBoards.indexOf(boardId);
  let added = false;
  if (idx >= 0) {
    STATE.favoriteBoards.splice(idx, 1);
  } else {
    STATE.favoriteBoards.push(boardId);
    added = true;
  }
  saveState(STATE);
  return added;
}

function syncFavPlayBtn() {
  const btn = $("btn-fav-board");
  if (!btn || !PLAY.boardId) return;
  const fav = isFavoriteBoard(PLAY.boardId);
  btn.classList.toggle("is-fav", fav);
  btn.textContent = fav ? "★ Favoride" : "☆ Favori";
}

function syncBoardControlsUI() {
  const qVal = BOARD_FILTERS.q || "";
  if ($("filter-board-search") && $("filter-board-search").value !== qVal) {
    $("filter-board-search").value = qVal;
  }
  if ($("btn-clear-board-search")) {
    $("btn-clear-board-search").classList.toggle("hidden", !qVal.trim());
  }
  if ($("search-kbd-hint")) {
    $("search-kbd-hint").classList.toggle("hidden", Boolean(qVal.trim()));
  }
  if ($("filter-domain")) $("filter-domain").value = BOARD_FILTERS.domain;
  if ($("filter-status")) $("filter-status").value = BOARD_FILTERS.status;
  if ($("filter-sort")) $("filter-sort").value = BOARD_FILTERS.sort || "curriculum";

  const favCount = Array.isArray(STATE.favoriteBoards) ? STATE.favoriteBoards.length : 0;
  const favSeg = $("status-seg-fav");
  if (favSeg) {
    favSeg.textContent = favCount > 0 ? `★ Favori (${favCount})` : "★ Favori";
  }

  document.querySelectorAll("[data-status-val]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.statusVal === BOARD_FILTERS.status);
  });
  const vm = STATE.boardViewMode || "grouped";
  document.querySelectorAll("[data-view-mode]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.viewMode === vm);
  });
  renderDomainPills();
}

function getFilteredSortedBoards() {
  const qNorm = normalizeText(BOARD_FILTERS.q);
  const qTokens = qNorm ? qNorm.split(/\s+/).filter(Boolean) : [];
  const itemHitsMap = new Map();
  const statsMap = new Map();

  const clusterSet =
    BOARD_FILTERS.cluster && BOARD_FILTERS.cluster !== "all"
      ? MODULE_CLUSTERS[BOARD_FILTERS.cluster] || null
      : null;

  const filtered = DATA.boards.filter((b) => {
    if (clusterSet && !clusterSet.has(b.topicSlug)) return false;
    if (BOARD_FILTERS.topic !== "all" && b.topicSlug !== BOARD_FILTERS.topic) return false;
    if (BOARD_FILTERS.domain !== "all" && b.alan !== BOARD_FILTERS.domain) return false;

    const st = getBoardStats(b);
    statsMap.set(b.id, st);
    const ratio = b.itemCount > 0 ? st.done / b.itemCount : 0;

    if (BOARD_FILTERS.status === "unstarted" && st.done > 0) return false;
    if (BOARD_FILTERS.status === "inprogress" && (st.done === 0 || ratio >= 0.8)) return false;
    if (BOARD_FILTERS.status === "completed" && ratio < 0.8) return false;
    if (BOARD_FILTERS.status === "favorites" && !isFavoriteBoard(b.id)) return false;

    if (qTokens.length > 0) {
      const idx = BOARD_SEARCH_INDEX.get(b.id);
      const headerHit = idx ? qTokens.every((tk) => idx.headerNorm.includes(tk)) : false;
      let itemHits = 0;
      if (idx) {
        for (const inorm of idx.itemsNorm) {
          if (qTokens.every((tk) => inorm.includes(tk))) itemHits++;
        }
      }
      if (!headerHit && itemHits === 0) return false;
      if (itemHits > 0) itemHitsMap.set(b.id, itemHits);
    }
    return true;
  });

  const sortMode = BOARD_FILTERS.sort || "curriculum";
  const compareFn = (a, b) => {
    const sa = statsMap.get(a.id) || getBoardStats(a);
    const sb = statsMap.get(b.id) || getBoardStats(b);
    if (sortMode === "recent") {
      if (sa.lastPlayed && sb.lastPlayed) return sb.lastPlayed.localeCompare(sa.lastPlayed);
      if (sa.lastPlayed) return -1;
      if (sb.lastPlayed) return 1;
      return a._order - b._order;
    }
    if (sortMode === "pct-asc") {
      if (sa.pct !== sb.pct) return sa.pct - sb.pct;
      return a._order - b._order;
    }
    if (sortMode === "pct-desc") {
      if (sa.pct !== sb.pct) return sb.pct - sa.pct;
      return a._order - b._order;
    }
    if (sortMode === "short") {
      if (a.itemCount !== b.itemCount) return a.itemCount - b.itemCount;
      return a._order - b._order;
    }
    return a._order - b._order;
  };

  const list = [...filtered].sort(compareFn);
  return { list, itemHitsMap, statsMap };
}

function renderBoardCardHtml(b, st, itemHits = 0) {
  const color = TOPIC_COLORS[b.topicSlug] || "#0f766e";
  const isCompleted = b.itemCount > 0 && st.done / b.itemCount >= 0.8;
  const isFav = isFavoriteBoard(b.id);
  const favSpan = `<span class="board-fav-toggle${isFav ? " is-fav" : ""}" data-fav-board="${esc(b.id)}" role="button" tabindex="0" title="${isFav ? "Favorilerden çıkar" : "Favori çalışma listeme ekle"}">${isFav ? "★" : "☆"}</span>`;
  const statusPill = isCompleted
    ? `<span class="board-state-pill done">✓ %${st.pct}</span>`
    : st.done > 0
    ? `<span class="board-state-pill active">◐ %${st.pct}</span>`
    : `<span class="board-state-pill idle">${esc(b.id.toUpperCase())}</span>`;

  const searchBadge =
    itemHits > 0
      ? `<div class="board-match-note">🔎 İçerikte <strong>${itemHits}</strong> eşleşen madde</div>`
      : "";

  const breakdownTitle =
    st.learned > 0
      ? `${st.found} hatırlandı · ${st.learned} öğrenildi`
      : `${st.found} / ${b.itemCount} madde`;

  const actionText = st.done === 0 ? "Başla →" : st.done >= b.itemCount ? "Gözden Geçir →" : "Devam Et →";

  return `
    <button type="button" class="board-card${isCompleted ? " is-completed" : st.done > 0 ? " is-started" : ""}" data-board-id="${esc(b.id)}" style="--card-accent:${color}">
      <div class="board-card-body">
        <div class="board-card-top">
          <div class="board-card-badges">
            <span class="badge badge-topic" style="background:${color}">${esc(b.topicShort)}</span>
            <span class="badge badge-domain">${esc(b.alan)}</span>
          </div>
          <span class="board-top-right">${favSpan}${statusPill}</span>
        </div>
        <p class="board-card-q">${esc(b.soru)}</p>
        ${searchBadge}
      </div>
      <div class="board-card-foot">
        <div class="board-meta-row">
          <span title="${esc(breakdownTitle)}"><strong>${st.done}</strong> / ${b.itemCount} madde${st.learned > 0 ? ` <small class="learned-sub">(${st.found}✓·${st.learned}📖)</small>` : ""}</span>
          <span class="diff-mix" title="Temel (İntörn+Asistan): ${st.coreCount} · Uzmanlık ve üzeri: ${st.advCount}">Temel ${st.coreCount} · İleri ${st.advCount}</span>
        </div>
        <div class="mini-bar mini-bar-dual">
          <span class="bar-seg-found" style="width:${st.foundPct}%;background:${color}"></span>
          <span class="bar-seg-learned" style="width:${st.learnedPct}%;background:${color}"></span>
        </div>
        <div class="board-cta-row">
          ${
            st.rankInfo
              ? `<span class="rank-pill rank-${st.rankInfo.level}">${esc(st.rankInfo.title)}</span>`
              : `<span class="board-pts-lbl">${b.maxPoints} maks. puan</span>`
          }
          <span class="board-open-cta">${actionText}</span>
        </div>
      </div>
    </button>
  `;
}

function renderBoardCompactRowHtml(b, st, itemHits = 0) {
  const color = TOPIC_COLORS[b.topicSlug] || "#0f766e";
  const matchTag = itemHits > 0 ? `<span class="compact-match">🔎 ${itemHits}</span>` : "";
  return `
    <button type="button" class="board-compact-row" data-board-id="${esc(b.id)}" style="--card-accent:${color}">
      <span class="compact-left">
        <span class="badge badge-topic" style="background:${color}">${esc(b.topicShort)}</span>
        <span class="badge badge-domain">${esc(b.alan)}</span>
        <span class="compact-q">${esc(b.soru)}</span>
        ${matchTag}
      </span>
      <span class="compact-right">
        <span class="compact-stat">${st.done}/${b.itemCount} <small>(%${st.pct})</small></span>
        <span class="compact-bar"><i style="width:${st.pct}%;background:${color}"></i></span>
        <span class="compact-arrow">Aç →</span>
      </span>
    </button>
  `;
}

function renderBoardsResultsBar(list) {
  const bar = $("boards-results-bar");
  if (!bar) return;
  const totalItemsShown = list.reduce((sum, b) => sum + b.itemCount, 0);
  const chips = [];

  if (BOARD_FILTERS.cluster && BOARD_FILTERS.cluster !== "all") {
    chips.push(
      `<button type="button" class="active-filter-chip" data-clear-filter="cluster">${esc(
        CLUSTER_NAMES[BOARD_FILTERS.cluster] || BOARD_FILTERS.cluster
      )} ✕</button>`
    );
  }
  if (BOARD_FILTERS.topic !== "all") {
    const tObj = DATA.meta.topics.find((t) => t.slug === BOARD_FILTERS.topic);
    chips.push(`<button type="button" class="active-filter-chip" data-clear-filter="topic">${esc(tObj ? tObj.short : BOARD_FILTERS.topic)} ✕</button>`);
  }
  if (BOARD_FILTERS.domain !== "all") {
    chips.push(`<button type="button" class="active-filter-chip" data-clear-filter="domain">${esc(BOARD_FILTERS.domain)} ✕</button>`);
  }
  if (BOARD_FILTERS.status !== "all") {
    const stNames = { unstarted: "Yeni", inprogress: "Devam eden", completed: "Tamamlanan", favorites: "★ Favoriler" };
    chips.push(`<button type="button" class="active-filter-chip" data-clear-filter="status">${esc(stNames[BOARD_FILTERS.status] || BOARD_FILTERS.status)} ✕</button>`);
  }
  if ((BOARD_FILTERS.q || "").trim()) {
    chips.push(`<button type="button" class="active-filter-chip" data-clear-filter="q">“${esc(BOARD_FILTERS.q.trim())}” ✕</button>`);
  }

  const resetBtn =
    chips.length > 0
      ? `<button type="button" class="filter-reset-link" data-clear-filter="all">Tümünü Temizle</button>`
      : "";

  const randomFilteredBtn =
    list.length > 1
      ? `<button type="button" class="btn btn-secondary btn-sm" id="btn-random-filtered">🎲 Bu Seçimden Rastgele (${list.length})</button>`
      : "";

  bar.innerHTML = `
    <div class="results-left">
      <span class="results-count"><strong>${list.length}</strong> / ${DATA.meta.boardCount} pano <small>(${totalItemsShown} madde)</small></span>
      ${chips.join("")}
      ${resetBtn}
    </div>
    <div class="results-right">${randomFilteredBtn}</div>
  `;
}

function renderBoardsGallery() {
  updateGlobalCounters();
  syncBoardControlsUI();
  const grid = $("boards-grid");
  const { list, itemHitsMap, statsMap } = getFilteredSortedBoards();
  renderBoardsResultsBar(list);

  const viewMode = STATE.boardViewMode || "grouped";
  grid.className =
    viewMode === "grouped"
      ? "boards-grouped-stack"
      : viewMode === "compact"
      ? "boards-compact-list"
      : "boards-grid";

  if (list.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <h3>Eşleşen pano bulunamadı</h3>
        <p>Arama terimini veya seçili alan/durum filtrelerini temizleyerek tüm ${DATA.meta.boardCount} panoya dönebilirsiniz.</p>
        <button type="button" class="btn btn-secondary btn-sm" data-clear-empty-filters="1" style="margin-top:10px">Filtreleri Sıfırla</button>
      </div>
    `;
    return;
  }

  if (viewMode === "compact") {
    grid.innerHTML = list
      .map((b) => renderBoardCompactRowHtml(b, statsMap.get(b.id) || getBoardStats(b), itemHitsMap.get(b.id) || 0))
      .join("");
    return;
  }

  if (viewMode === "grid" || BOARD_FILTERS.topic !== "all") {
    // When a single module is already selected, show a clean module banner + direct 3-col grid
    let singleHeader = "";
    if (BOARD_FILTERS.cluster && BOARD_FILTERS.cluster !== "all") {
    chips.push(
      `<button type="button" class="active-filter-chip" data-clear-filter="cluster">${esc(
        CLUSTER_NAMES[BOARD_FILTERS.cluster] || BOARD_FILTERS.cluster
      )} ✕</button>`
    );
  }
  if (BOARD_FILTERS.topic !== "all") {
      const t = DATA.meta.topics.find((x) => x.slug === BOARD_FILTERS.topic);
      if (t) {
        const color = TOPIC_COLORS[t.slug] || "#0f766e";
        const modDone = list.reduce((s, b) => s + (statsMap.get(b.id) || getBoardStats(b)).done, 0);
        const modTotal = list.reduce((s, b) => s + b.itemCount, 0);
        const modPct = modTotal > 0 ? Math.round((modDone / modTotal) * 100) : 0;
        singleHeader = `
          <div class="single-module-banner" style="--mod-color:${color};grid-column:1/-1">
            <div>
              <span class="mod-banner-kicker" style="color:${color}">Seçili Modül</span>
              <h3>${esc(t.title)}</h3>
              <span class="muted">${list.length} pano · ${modDone} / ${modTotal} madde tamamlandı (%${modPct})</span>
            </div>
            <div class="mod-banner-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-random-mod="${esc(t.slug)}">🎲 Modülden Rastgele</button>
              <button type="button" class="btn btn-ghost btn-sm" data-reset-topic="1">Tüm Modüllere Dön</button>
            </div>
          </div>
        `;
      }
      grid.className = "boards-grid";
    }
    grid.innerHTML =
      singleHeader +
      list
        .map((b) => renderBoardCardHtml(b, statsMap.get(b.id) || getBoardStats(b), itemHitsMap.get(b.id) || 0))
        .join("");
    return;
  }

  // Grouped by 12 clinical modules ("grouped" mode with topic === "all")
  const byTopic = new Map();
  for (const b of list) {
    if (!byTopic.has(b.topicSlug)) byTopic.set(b.topicSlug, []);
    byTopic.get(b.topicSlug).push(b);
  }

  const orderedTopics =
    BOARD_FILTERS.sort === "curriculum"
      ? DATA.meta.topics.filter((t) => byTopic.has(t.slug))
      : [...byTopic.keys()].map((slug) => DATA.meta.topics.find((t) => t.slug === slug)).filter(Boolean);

  const isFiltering =
    BOARD_FILTERS.domain !== "all" ||
    BOARD_FILTERS.status !== "all" ||
    Boolean((BOARD_FILTERS.q || "").trim());

  grid.innerHTML = orderedTopics
    .map((t) => {
      const boards = byTopic.get(t.slug) || [];
      const color = TOPIC_COLORS[t.slug] || "#0f766e";
      const modDone = boards.reduce((s, b) => s + (statsMap.get(b.id) || getBoardStats(b)).done, 0);
      const modTotal = boards.reduce((s, b) => s + b.itemCount, 0);
      const modPct = modTotal > 0 ? Math.round((modDone / modTotal) * 100) : 0;
      const collapsed = !isFiltering && Boolean(STATE.collapsedModules && STATE.collapsedModules[t.slug]);

      const cardsHtml = collapsed
        ? ""
        : `<div class="boards-subgrid">${boards
            .map((b) => renderBoardCardHtml(b, statsMap.get(b.id) || getBoardStats(b), itemHitsMap.get(b.id) || 0))
            .join("")}</div>`;

      return `
        <section class="module-group-section${collapsed ? " is-collapsed" : ""}" style="--mod-color:${color}">
          <header class="module-group-head">
            <button type="button" class="module-group-toggle" data-toggle-mod="${esc(t.slug)}" aria-expanded="${collapsed ? "false" : "true"}">
              <span class="mod-chevron" aria-hidden="true">${collapsed ? "▸" : "▾"}</span>
              <span class="mod-color-pill" style="background:${color}">${esc(t.short)}</span>
              <span class="mod-full-title">${esc(t.title)}</span>
              <span class="mod-count-pill">${boards.length} pano · ${modDone}/${modTotal} madde (%${modPct})</span>
            </button>
            <div class="module-group-right">
              <div class="mod-head-bar"><span style="width:${modPct}%;background:${color}"></span></div>
              <button type="button" class="mod-rand-btn" data-random-mod="${esc(t.slug)}" title="${esc(t.short)} modülünden rastgele pano aç">🎲 Rastgele</button>
            </div>
          </header>
          ${cardsHtml}
        </section>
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

function getBoardShortHints(board) {
  if (!board._shortHints) {
    const prep = PLAY.boardId === board.id && PLAY.prepared.length ? PLAY.prepared : prepareBoardMatcher(board.items);
    const map = new Map();
    for (const it of board.items) {
      map.set(it.id, getShortestKeywordHint(it, prep));
    }
    board._shortHints = map;
  }
  return board._shortHints;
}

function syncStudyPreviewUI() {
  const active = Boolean(PLAY.studyPreviewMode && !EXAM.active && !PLAY.revealedAll);
  const banner = $("study-preview-banner");
  if (banner) banner.classList.toggle("hidden", !active);
  const btn = $("btn-study-preview");
  if (btn) {
    btn.classList.toggle("hidden", EXAM.active);
    btn.classList.toggle("active", active);
    btn.textContent = active ? "🎯 Gizle & Sına" : "📖 Önce Çalış";
  }
}

function setStudyPreviewMode(active) {
  PLAY.studyPreviewMode = Boolean(active) && !EXAM.active && !PLAY.revealedAll;
  syncStudyPreviewUI();
  if (ACTIVE_TAB === "play" && PLAY.boardId) renderPlayState();
}

function setSeminarMode(active) {
  PLAY.seminarMode = Boolean(active) && !EXAM.active;
  if (PLAY.seminarMode) PLAY.studyPreviewMode = false;
  const chk = $("toggle-seminar");
  if (chk) chk.checked = PLAY.seminarMode;
  document.body.classList.toggle("seminar-mode", PLAY.seminarMode && ACTIVE_TAB === "play");
  const banner = $("seminar-banner");
  if (banner) banner.classList.toggle("hidden", !PLAY.seminarMode || EXAM.active);
  syncStudyPreviewUI();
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
    studyPreviewMode: false,
    focusRemaining: false,
    cheatSheetOpen: false,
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
  if ($("btn-cheat-sheet")) $("btn-cheat-sheet").classList.toggle("hidden", isExam);

  document.body.classList.toggle("seminar-mode", PLAY.seminarMode && !isExam);
  $("seminar-banner").classList.toggle("hidden", !PLAY.seminarMode || isExam);
  syncStudyPreviewUI();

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
    "Cevaba yaklaşmanız yeterlidir: kısa kökler, kısaltmalar, yazım hataları, günlük klinik ifadeler ve virgülle çoklu giriş kabul edilir (/ ile odaklanın).",
    ""
  );

  renderRankLegend(board);
  updatePlayStepper(board);
  syncFavPlayBtn();
  renderPlayState();

  if (!isExam && PLAY.timerEnabled) startTimer();
  else $("timer-display").classList.add("hidden");

  $("recall-input").focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function getActiveNavigationList(currentBoardId) {
  const { list } = getFilteredSortedBoards();
  if (list.length > 0 && list.some((b) => b.id === currentBoardId)) {
    return { list, scoped: list.length < DATA.boards.length };
  }
  return { list: DATA.boards, scoped: false };
}

function updatePlayStepper(board) {
  const posEl = $("play-nav-pos");
  const prevBtn = $("btn-prev-board");
  const nextBtn = $("btn-top-next-board");
  if (!posEl || !board || !DATA?.boards?.length) return;
  const { list, scoped } = getActiveNavigationList(board.id);
  const idx = Math.max(0, list.findIndex((b) => b.id === board.id));
  const prefix =
    scoped && BOARD_FILTERS.topic !== "all"
      ? `${board.topicShort} · `
      : scoped
      ? "Filtre · "
      : "";
  posEl.textContent = `${prefix}${idx + 1} / ${list.length}`;
  if (prevBtn) prevBtn.disabled = list.length <= 1;
  if (nextBtn) nextBtn.disabled = list.length <= 1;
}

function stepAdjacentBoard(delta) {
  if (!PLAY.boardId || EXAM.active) return;
  const { list } = getActiveNavigationList(PLAY.boardId);
  if (!list.length) return;
  const idx = Math.max(0, list.findIndex((b) => b.id === PLAY.boardId));
  const nextIdx = (idx + delta + list.length) % list.length;
  openBoard(list[nextIdx].id);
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

  syncStudyPreviewUI();
  renderBoardCheatSheet(board);
  const shortHints = getBoardShortHints(board);
  const allTargetFinished = targetDoneCount >= targetTotal || PLAY.revealedAll;
  const activeFocusRemaining = Boolean(PLAY.focusRemaining && !allTargetFinished && !PLAY.studyPreviewMode);
  const openedHiddenCount = activeFocusRemaining
    ? board.items.filter((it) => PLAY.foundIds.has(it.id) || PLAY.learnedIds.has(it.id)).length
    : 0;
  const focusBtn = $("btn-focus-remaining");
  if (focusBtn) {
    focusBtn.classList.toggle("active", Boolean(PLAY.focusRemaining && !allTargetFinished));
    focusBtn.textContent = PLAY.focusRemaining && !allTargetFinished ? "👁 Tümünü Göster" : "🎯 Kalanlara Odaklan";
  }
  const focusBanner = $("focus-remaining-banner");
  if (focusBanner) {
    if (openedHiddenCount > 0) {
      focusBanner.classList.remove("hidden");
      focusBanner.innerHTML = `<span>🎯 <strong>Kalanlara Odaklan Kipi:</strong> Açılmış <strong>${openedHiddenCount}</strong> madde gizlendi; yalnızca kalan kartları görüyorsunuz.</span><button type="button" class="btn btn-secondary btn-sm" id="btn-exit-focus-remaining">Tüm Kartları Göster</button>`;
    } else {
      focusBanner.classList.add("hidden");
      focusBanner.innerHTML = "";
    }
  }
  const container = $("cards-board");
  container.innerHTML = board.items
    .map((it, idx) => {
      const isFound = PLAY.foundIds.has(it.id);
      const isLearned = !isFound && PLAY.learnedIds.has(it.id);
      const isMissed = !isFound && !isLearned && PLAY.revealedAll;
      const isOpened = isFound || isLearned || isMissed;
      if (activeFocusRemaining && isOpened) return "";
      const isStudyPreview = !isOpened && PLAY.studyPreviewMode && !EXAM.active && it.rankOrder <= rankCap;
      const isOptionalRank = !EXAM.active && it.rankOrder > rankCap && !isOpened;
      const hintLevel = !isOpened ? PLAY.hintLevels.get(it.id) || 0 : 0;
      const isClose = !isOpened && PLAY.closeHintIds.has(it.id);
      const justFound = PLAY.lastFoundId === it.id;
      const isSeminarHidden = PLAY.seminarMode && !EXAM.active && !isOpened;
      const shortKey = shortHints.get(it.id) || "";
      const shortKeyHtml = shortKey
        ? `<div class="slot-short-key" title="Bir sonraki çalışmada bu kısa ifadeyi yazmanız yeterlidir">⌨ Kısa yazım: <code>${esc(shortKey)}</code></div>`
        : "";

      let cls = "answer-slot ";
      if (isFound) cls += "found-slot" + (justFound ? " just-found" : "");
      else if (isLearned) cls += "learned-slot" + (justFound ? " just-found" : "");
      else if (isMissed) cls += "missed-slot";
      else if (isStudyPreview) cls += "study-preview-slot";
      else {
        cls += "hidden-slot";
        if (isOptionalRank) cls += " optional-rank-slot";
        if (isClose) cls += " close-hint-slot";
        if (isSeminarHidden) cls += " seminar-clickable";
      }

      let interactiveAttrs = `id="slot-${esc(it.id)}"`;
      if (isOpened || isStudyPreview) {
        interactiveAttrs += ` data-evidence-id="${esc(it.id)}" role="button" tabindex="0"`;
      } else if (isSeminarHidden) {
        interactiveAttrs += ` data-seminar-reveal="${esc(it.id)}" role="button" tabindex="0" title="Seminerde açmak için tıklayın"`;
      }

      const inSrs = Boolean(STATE.srs[it.id]);
      const srsBtnHtml = `<button type="button" class="slot-srs-btn${inSrs ? " active" : ""}" data-card-srs="${esc(it.id)}" title="SM-2 aralıklı tekrar kuyruğuna ekle / çıkar">${inSrs ? "🔁 Tekrarda" : "+ Tekrar"}</button>`;

      let bodyHtml = "";
      if (isOpened) {
        bodyHtml = `<div class="slot-body">${esc(it.yanit)}</div>${shortKeyHtml}`;
      } else if (isStudyPreview) {
        bodyHtml = `
          <div class="slot-body">${esc(it.yanit)}</div>
          ${shortKeyHtml}
          <div class="slot-study-quote">“${esc(truncateText(it.alinti, 118))}”</div>
        `;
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
      } else if (isStudyPreview) {
        const quickLearnHtml = `<button type="button" class="slot-learn-btn" data-learn-card="${esc(it.id)}" title="Bu maddeyi öğrendiğinizi işaretleyin">✓ Öğrendim</button>`;
        footHtml = `<div class="slot-foot"><span>Kaynak ↗</span><span class="slot-actions">${quickLearnHtml}${srsBtnHtml}</span></div>`;
      } else if (isSeminarHidden) {
        footHtml = `<div class="slot-foot"><span>${esc(it.kaynakTuru)}</span><span class="seminar-tap-hint">Tıkla &amp; Aç</span></div>`;
      } else {
        const closeTag = isClose ? `<span class="close-pill">Yaklaştınız!</span>` : `<span>${esc(it.kaynakTuru)}</span>`;
        const pickBtnHtml =
          isClose && !EXAM.active
            ? `<button type="button" class="slot-pick-btn" data-pick-candidate="${esc(it.id)}" title="Kastettiğiniz madde buysa yeniden yazmadan tek tıkla açın">✓ Bunu Kastettim</button>`
            : "";
        const hintBtnHtml =
          !isClose && hintLevel < 3
            ? `<button type="button" class="slot-hint-btn" data-card-hint="${esc(it.id)}" title="Aşamalı güvenli ipucu aç">İpucu (${hintLevel}/3)</button>`
            : !isClose
            ? `<span class="slot-hint-max">3/3</span>`
            : "";
        const learnBtnHtml =
          !EXAM.active && !isClose
            ? `<button type="button" class="slot-learn-btn" data-learn-card="${esc(it.id)}" title="Diğer kartları bozmadan yalnızca bu kartı aç ve öğren">Öğren</button>`
            : "";
        footHtml = `<div class="slot-foot">${closeTag}<span class="slot-actions">${pickBtnHtml}${hintBtnHtml}${learnBtnHtml}</span></div>`;
      }

      return `
        <div class="${cls} slot-rank-${it.rankOrder}" ${interactiveAttrs}>
          <div class="slot-head">
            <span class="slot-head-left">
              <span class="slot-idx">#${idx + 1}</span>
              <span class="rank-pill rank-${it.rankOrder}">${esc(it.kademe)}</span>
            </span>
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

function renderBoardCheatSheet(board) {
  const host = $("board-cheatsheet-card");
  const btn = $("btn-cheat-sheet");
  if (!host) return;
  const open = Boolean(PLAY.cheatSheetOpen && !EXAM.active && board);
  if (btn) {
    btn.classList.toggle("active", open);
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  }
  if (!open) {
    host.classList.add("hidden");
    host.innerHTML = "";
    return;
  }
  const shortHints = getBoardShortHints(board);
  const rowsHtml = board.items
    .map((it, i) => {
      const sk = shortHints.get(it.id) || "";
      return `
        <tr>
          <td><span class="rank-pill rank-${it.rankOrder}">${esc(it.kademe)}</span></td>
          <td><strong>#${i + 1} · ${esc(it.yanit)}</strong></td>
          <td>${sk ? `<code>${esc(sk)}</code>` : "—"}</td>
          <td class="muted">${esc(truncateText(it.alinti, 115))}</td>
        </tr>
      `;
    })
    .join("");
  host.classList.remove("hidden");
  host.innerHTML = `
    <div class="cheatsheet-head">
      <h3>📋 Hızlı Klinik Özet Tablosu — ${esc(board.id.toUpperCase())} (${board.itemCount} Madde)</h3>
      <button type="button" class="btn btn-primary btn-sm" id="btn-close-cheatsheet">Özeti Kapat &amp; Kendini Sına</button>
    </div>
    <div class="cheatsheet-table-wrap">
      <table class="cheatsheet-table">
        <thead>
          <tr><th>Kademe</th><th>Klinik Madde</th><th>Kısa Yazım</th><th>Özet İpucu</th></tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
  `;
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

function getActiveMatchOpts() {
  const mode = STATE.matchMode || (STATE.flexibleMatch === false ? "strict" : "generous");
  return { mode, flexible: mode !== "strict" };
}

function confirmCandidatePick(itemId) {
  if (PLAY.revealedAll) return;
  const item = ITEMS_BY_ID.get(itemId);
  if (!item || PLAY.foundIds.has(itemId)) return;
  PLAY.closeHintIds.clear();
  recordFoundItem(item);
  touchActivity(STATE, 1);
  persistBoardProgress(EXAM.active);
  const input = $("recall-input");
  if (input) {
    input.value = "";
    input.focus();
  }
  setFeedback(`✓ Yakın yanıt kabul edildi! "${item.yanit}" (${item.kademe}, +${item.points} puan)`, "ok");
  renderPlayState();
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

  if (PLAY.studyPreviewMode) {
    PLAY.studyPreviewMode = false;
    syncStudyPreviewUI();
  }

  const matchOpts = getActiveMatchOpts();

  // 1. Try whole phrase first (protects answers that naturally include punctuation)
  const fullRes = matchAnswer(raw, PLAY.prepared, getAlreadyOpenedSet(), matchOpts);
  if (fullRes.status === "match") {
    PLAY.closeHintIds.clear();
    recordFoundItem(fullRes.item);
    touchActivity(STATE, 1);
    persistBoardProgress(EXAM.active);
    input.value = "";
    const prefix =
      fullRes.matchedVia === "close"
        ? `✓ Yakın yanıt kabul edildi! "${fullRes.item.yanit}"`
        : fullRes.matchedVia === "concept"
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
    const cands = (fullRes.items || []).slice(0, 4);
    PLAY.closeHintIds = new Set((fullRes.items || []).map((x) => x.id));
    if (!EXAM.active && cands.length > 0) {
      const board = BOARDS_BY_ID.get(PLAY.boardId);
      const chipsHtml = cands
        .map((c) => {
          const idx = board ? board.items.findIndex((x) => x.id === c.id) + 1 : "";
          const shortPreview = truncateText(buildMaskedHint(c.yanit), 30);
          return `<button type="button" class="inline-fb-btn inline-pick-chip" data-pick-candidate="${esc(c.id)}">#${idx} ${esc(shortPreview)}</button>`;
        })
        .join(" ");
      setFeedbackHtml(
        `"${esc(raw)}" ${fullRes.count} kartla ilişkili — yeniden yazmadan kastettiğinizi seçin: ${chipsHtml}`,
        "warn"
      );
    } else {
      setFeedback(
        `"${raw}" bu panoda ${fullRes.count} gizli kartta geçiyor (vurgulandı) — ayırt etmek için bir kelime daha ekleyin.`,
        "warn"
      );
    }
    renderPlayState();
  } else if (fullRes.status === "close") {
    const item = fullRes.item;
    PLAY.closeHintIds = new Set([item.id]);
    const masked = esc(buildMaskedHint(item.yanit));
    const pickBtn = !EXAM.active
      ? ` <button type="button" class="inline-fb-btn inline-pick-chip" data-pick-candidate="${esc(item.id)}">✓ Bunu Kastettim (Aç)</button>`
      : "";
    setFeedbackHtml(
      `Çok yaklaştınız (${esc(item.kademe)})! Baş harfler: <code>${masked}</code>${pickBtn} <button type="button" class="inline-fb-btn" data-fb-hint="${esc(item.id)}">Alıntı İpucu</button>`,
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
      ? `Tüm ${DATA.meta.topics.length} Modül`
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
      <button type="button" class="btn btn-secondary btn-sm" data-srs-preset="vinyet">+ 10 Klinik Vinyet &amp; Ayırıcı</button>
      <button type="button" class="btn btn-secondary btn-sm" data-srs-preset="farmako">+ 10 Psikofarmakoloji &amp; K-L</button>
      <button type="button" class="btn btn-secondary btn-sm" data-srs-preset="yeni">+ 10 Nörobilim &amp; Ergen</button>
    </div>
  `;
  host.querySelectorAll("[data-srs-preset]").forEach((btn) => {
    btn.addEventListener("click", () => handleSrsPreset(btn.dataset.srsPreset));
  });
}

function handleSrsPreset(kind) {
  const newModules = new Set(["norobiyoloji", "ergen_kimlik", "gelisim"]);
  const pool = [];
  for (const b of DATA.boards) {
    for (const it of b.items) {
      if (STATE.srs[it.id]) continue;
      if (kind === "asistan" && (it.kademe === "İntörn" || it.kademe === "Asistan")) pool.push(it.id);
      else if (kind === "vinyet" && (b.topicSlug === "klinik_vaka" || b.alan === "Ayırıcı tanı")) pool.push(it.id);
      else if (kind === "farmako" && (b.topicSlug === "psikofarma" || b.topicSlug === "pediatrik_kl" || /tedavi|farmak|ilaç/i.test(`${b.alan} ${b.soru}`))) pool.push(it.id);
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
  const shortKey = getBoardShortHints(board).get(item.id) || "";
  const isLeech = (cardState.lapses || 0) >= 2;
  const typedOk = SRS_SESSION.typedStatus?.kind === "ok";

  stage.innerHTML = `
    <div class="srs-card">
      <div class="srs-card-meta">
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          <span class="badge badge-topic" style="background:${color}">${esc(board.topicShort)}</span>
          <span class="badge badge-domain">${esc(board.alan)}</span>
          <span class="rank-pill rank-${item.rankOrder}">${esc(item.kademe)}</span>
          ${isLeech ? `<span class="badge badge-leech">Zorlanılan (${cardState.lapses} hata)</span>` : ""}
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
          <span class="badge badge-mono">Kalan: ${SRS_SESSION.queue.length} · Tekrar #${(cardState.reps || 0) + 1}</span>
          <button type="button" class="btn btn-ghost btn-sm" id="btn-srs-open-board" title="Bu maddenin ait olduğu klinik panoyu aç">Panoya Git ↗</button>
        </div>
      </div>

      <p class="srs-card-q">${esc(board.soru)}</p>

      <div class="srs-hint-box">
        <div class="srs-context-head">
          <strong>Sorulan Madde Bağlamı (${esc(item.kademe)} · ${esc(item.kaynakTuru)}):</strong>
          ${SRS_SESSION.showHint && !SRS_SESSION.flipped ? `<code class="srs-masked-pill">${esc(buildMaskedHint(item.yanit))}</code>` : ""}
        </div>
        ${
          SRS_SESSION.flipped
            ? `<em class="srs-context-quote">“${esc(item.alinti)}”</em>`
            : `<em class="srs-context-quote">“${esc(safeQuote || "Bu kademedeki hedef klinik kavramı hatırlayın.")}”</em>`
        }
      </div>

      ${
        !SRS_SESSION.flipped
          ? `
            <form class="srs-recall-row" id="srs-check-form" autocomplete="off">
              <input type="text" id="srs-recall-input" class="text-input" placeholder="Boşluktaki klinik kavramı veya kısa yazımını girin…" autocomplete="off" />
              <button type="submit" class="btn btn-secondary">Kontrol Et</button>
            </form>
            ${
              SRS_SESSION.typedStatus
                ? `<p class="feedback-line ${SRS_SESSION.typedStatus.kind}" style="margin:0 0 12px">${esc(SRS_SESSION.typedStatus.msg)}</p>`
                : ""
            }
            <div style="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap">
              <button type="button" class="btn btn-secondary" id="btn-srs-hint">${SRS_SESSION.showHint ? "✓ Baş Harfler Açık" : "Baş Harf İpucu"} <kbd>H</kbd></button>
              <button type="button" class="btn btn-primary btn-lg" id="btn-srs-flip">Yanıtı Göster <kbd>Space</kbd></button>
            </div>
          `
          : `
            <div class="srs-answer-box">
              ${
                SRS_SESSION.typedStatus
                  ? `<p class="feedback-line ${SRS_SESSION.typedStatus.kind}" style="margin:0 0 10px">${esc(SRS_SESSION.typedStatus.msg)}</p>`
                  : ""
              }
              <span class="block-label">Kanonik Yanıt</span>
              <p class="srs-canonical">${esc(item.yanit)}</p>
              ${
                shortKey
                  ? `<div class="slot-short-key" style="margin-bottom:10px">⌨ Kısa yazım: <code>${esc(shortKey)}</code></div>`
                  : ""
              }
              ${
                item.aliases.length
                  ? `<div class="alias-chips" style="margin-bottom:14px">${item.aliases
                      .map((a) => `<span class="alias-chip">${esc(a)}</span>`)
                      .join("")}</div>`
                  : ""
              }
              <p class="citation-text">${esc(item.kaynak)}</p>
              <div class="citation-meta">
                <span class="badge badge-mono">${esc(item.doiPmid)}</span>
                <span class="badge">${esc(item.kaynakTuru)}</span>
                ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer" class="source-link">Kaynağı Aç ↗</a>` : ""}
              </div>

              <div class="srs-rate-grid">
                <button class="rate-btn rate-0" data-quality="0"><strong>1 · Tekrar</strong><span>${esc(previews[0])}</span></button>
                <button class="rate-btn rate-3" data-quality="3"><strong>2 · Zor</strong><span>${esc(previews[3])}</span></button>
                <button class="rate-btn rate-4${typedOk ? " rate-recommended" : ""}" data-quality="4"><strong>3 · İyi${typedOk ? " ✓" : ""}</strong><span>${esc(previews[4])}</span></button>
                <button class="rate-btn rate-5" data-quality="5"><strong>4 · Kolay</strong><span>${esc(previews[5])}</span></button>
              </div>
            </div>
          `
      }
    </div>
  `;

  const openBoardBtn = $("btn-srs-open-board");
  if (openBoardBtn) {
    openBoardBtn.addEventListener("click", () => openBoard(board.id));
  }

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
      const mOpts = getActiveMatchOpts();
      const res = matchAnswer(val, singlePrepared, new Set(), mOpts);
      if (res.status === "match" || (mOpts.mode !== "strict" && res.status === "close")) {
        SRS_SESSION.flipped = true;
        SRS_SESSION.typedStatus = {
          kind: "ok",
          msg: res.matchedVia === "close" || res.status === "close" ? "✓ Yakın yanıt kabul edildi!" : "✓ Tam isabet!",
        };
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
    const safeQ = buildSafeQuoteHint(item.alinti, item);
    const front = `<b>[${esc(board.topicShort)} · ${esc(board.alan)} · ${esc(item.kademe)}]</b><br>${esc(board.soru)}<br><br><blockquote><i>“${esc(safeQ)}”</i></blockquote><small><i>Baş harfler: ${esc(buildMaskedHint(item.yanit))}</i></small>`;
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
    const st = getBoardStats(b);
    if (b.itemCount > 0 && st.done / b.itemCount >= 0.8) completedBoards++;
    const bp = STATE.boardProgress[b.id];
    for (const id of bp?.foundIds || []) allFound.add(id);
    for (const id of bp?.learnedIds || []) allFound.add(id);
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
      <h3>Konulara Göre Hakimiyet (${DATA.meta.topics.length} Modül)</h3>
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
  if (!STATE.matchMode) {
    STATE.matchMode = STATE.flexibleMatch === false ? "strict" : "generous";
  }
  if ($("select-match-mode")) {
    $("select-match-mode").value = STATE.matchMode;
  }
  if ($("toggle-flexible")) {
    $("toggle-flexible").checked = STATE.matchMode !== "strict";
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
    const resp = await fetch("data/questions.json?v=7");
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

  DATA.boards.forEach((b, index) => {
    b._order = index;
    b._coreCount = b.items.filter((it) => it.rankOrder <= 2).length;
    BOARDS_BY_ID.set(b.id, b);
    const itemsNorm = [];
    for (const it of b.items) {
      ITEMS_BY_ID.set(it.id, it);
      itemsNorm.push(normalizeText(`${it.yanit} ${(it.aliases || []).join(" ")}`));
    }
    BOARD_SEARCH_INDEX.set(b.id, {
      headerNorm: normalizeText(`${b.id} ${b.konu} ${b.topicShort} ${b.alan} ${b.soru}`),
      itemsNorm,
    });
  });

  applyHeroCollapsed(Boolean(STATE.heroCollapsed), false);
  BOARD_FILTERS.sort = STATE.boardSort || "curriculum";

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

  // Hero & Spotlight actions
  $("btn-daily-board").addEventListener("click", () => openBoard(getDailyBoardId()));
  $("btn-start-exam-cta").addEventListener("click", () => switchTab("exam"));
  $("btn-random-board").addEventListener("click", () => {
    const pick = DATA.boards[Math.floor(Math.random() * DATA.boards.length)];
    openBoard(pick.id);
  });
  if ($("btn-compact-daily")) {
    $("btn-compact-daily").addEventListener("click", () => openBoard(getDailyBoardId()));
  }
  if ($("btn-compact-random")) {
    $("btn-compact-random").addEventListener("click", () => {
      const pick = DATA.boards[Math.floor(Math.random() * DATA.boards.length)];
      openBoard(pick.id);
    });
  }
  if ($("btn-toggle-hero")) {
    $("btn-toggle-hero").addEventListener("click", () => applyHeroCollapsed(!STATE.heroCollapsed));
  }
  if ($("quick-resume-strip")) {
    $("quick-resume-strip").addEventListener("click", (e) => {
      const bBtn = e.target.closest("[data-spotlight-board]");
      if (bBtn) {
        openBoard(bBtn.dataset.spotlightBoard);
        return;
      }
      if (e.target.closest("[data-spotlight-srs]")) {
        switchTab("srs");
      }
    });
  }
  if ($("metric-open-atlas")) $("metric-open-atlas").addEventListener("click", () => switchTab("atlas"));
  if ($("metric-open-srs")) $("metric-open-srs").addEventListener("click", () => switchTab("srs"));
  if ($("metric-filter-started")) {
    $("metric-filter-started").addEventListener("click", () => {
      BOARD_FILTERS.status = BOARD_FILTERS.status === "inprogress" ? "all" : "inprogress";
      renderBoardsGallery();
      $("boards-filter-bar")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }
  if ($("metric-cycle-goal")) {
    $("metric-cycle-goal").addEventListener("click", () => {
      const goals = [10, 20, 30, 50];
      const cur = Number(STATE.dailyGoal) || 20;
      const next = goals[(goals.indexOf(cur) + 1) % goals.length];
      STATE.dailyGoal = next;
      saveState(STATE);
      updateGlobalCounters();
      toast(`Günlük çalışma hedefi: ${next} madde`);
    });
  }

  const resetAllBoardFilters = () => {
    BOARD_FILTERS.cluster = "all";
    BOARD_FILTERS.topic = "all";
    BOARD_FILTERS.domain = "all";
    BOARD_FILTERS.status = "all";
    BOARD_FILTERS.q = "";
    $("topic-pills")
      ?.querySelectorAll(".topic-pill")
      .forEach((p) => p.classList.toggle("active", p.dataset.topic === "all"));
    renderBoardsGallery();
  };

  if ($("btn-all-topics")) {
    $("btn-all-topics").addEventListener("click", () => {
      BOARD_FILTERS.cluster = "all";
      BOARD_FILTERS.topic = "all";
      renderBoardsGallery();
    });
  }
  if ($("module-cluster-pills")) {
    $("module-cluster-pills").addEventListener("click", (e) => {
      const pill = e.target.closest("[data-cluster]");
      if (!pill) return;
      const cl = pill.dataset.cluster;
      BOARD_FILTERS.cluster = BOARD_FILTERS.cluster === cl && cl !== "all" ? "all" : cl;
      if (
        BOARD_FILTERS.cluster !== "all" &&
        BOARD_FILTERS.topic !== "all" &&
        !MODULE_CLUSTERS[BOARD_FILTERS.cluster]?.has(BOARD_FILTERS.topic)
      ) {
        BOARD_FILTERS.topic = "all";
      }
      renderBoardsGallery();
    });
  }

  // Boards filters, domain chips, sort & view modes
  $("filter-domain").addEventListener("change", (e) => {
    BOARD_FILTERS.domain = e.target.value;
    renderBoardsGallery();
  });
  if ($("domain-pills")) {
    $("domain-pills").addEventListener("click", (e) => {
      const chip = e.target.closest("[data-domain-val]");
      if (!chip || chip.disabled) return;
      const val = chip.dataset.domainVal;
      BOARD_FILTERS.domain = BOARD_FILTERS.domain === val && val !== "all" ? "all" : val;
      renderBoardsGallery();
    });
  }
  $("filter-status").addEventListener("change", (e) => {
    BOARD_FILTERS.status = e.target.value;
    renderBoardsGallery();
  });
  if ($("status-pills")) {
    $("status-pills").addEventListener("click", (e) => {
      const seg = e.target.closest("[data-status-val]");
      if (!seg) return;
      BOARD_FILTERS.status = seg.dataset.statusVal;
      renderBoardsGallery();
    });
  }
  if ($("filter-sort")) {
    $("filter-sort").addEventListener("change", (e) => {
      BOARD_FILTERS.sort = e.target.value;
      STATE.boardSort = BOARD_FILTERS.sort;
      saveState(STATE);
      renderBoardsGallery();
    });
  }
  if ($("view-mode-group")) {
    $("view-mode-group").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-view-mode]");
      if (!btn) return;
      STATE.boardViewMode = btn.dataset.viewMode;
      saveState(STATE);
      renderBoardsGallery();
    });
  }
  $("filter-board-search").addEventListener("input", (e) => {
    BOARD_FILTERS.q = e.target.value;
    renderBoardsGallery();
  });
  if ($("btn-clear-board-search")) {
    $("btn-clear-board-search").addEventListener("click", () => {
      BOARD_FILTERS.q = "";
      renderBoardsGallery();
      $("filter-board-search").focus();
    });
  }
  if ($("boards-results-bar")) {
    $("boards-results-bar").addEventListener("click", (e) => {
      const clr = e.target.closest("[data-clear-filter]");
      if (clr) {
        const key = clr.dataset.clearFilter;
        if (key === "all") {
          resetAllBoardFilters();
        } else if (key === "q") {
          BOARD_FILTERS.q = "";
          renderBoardsGallery();
        } else {
          BOARD_FILTERS[key] = "all";
          renderBoardsGallery();
        }
        return;
      }
      if (e.target.closest("#btn-random-filtered")) {
        const { list } = getFilteredSortedBoards();
        if (list.length > 0) {
          const pick = list[Math.floor(Math.random() * list.length)];
          openBoard(pick.id);
        }
      }
    });
  }
  $("boards-grid").addEventListener("click", (e) => {
    const favToggle = e.target.closest("[data-fav-board]");
    if (favToggle) {
      e.preventDefault();
      e.stopPropagation();
      const added = toggleFavoriteBoard(favToggle.dataset.favBoard);
      toast(added ? "★ Pano favori çalışma listenize eklendi." : "Pano favorilerden çıkarıldı.");
      renderBoardsGallery();
      return;
    }
    const toggleMod = e.target.closest("[data-toggle-mod]");
    if (toggleMod) {
      const slug = toggleMod.dataset.toggleMod;
      if (!STATE.collapsedModules) STATE.collapsedModules = {};
      STATE.collapsedModules[slug] = !STATE.collapsedModules[slug];
      saveState(STATE);
      renderBoardsGallery();
      return;
    }
    const randMod = e.target.closest("[data-random-mod]");
    if (randMod) {
      const slug = randMod.dataset.randomMod;
      const pool = DATA.boards.filter((b) => b.topicSlug === slug);
      if (pool.length > 0) {
        openBoard(pool[Math.floor(Math.random() * pool.length)].id);
      }
      return;
    }
    if (e.target.closest("[data-reset-topic]")) {
      BOARD_FILTERS.topic = "all";
      renderBoardsGallery();
      return;
    }
    if (e.target.closest("[data-clear-empty-filters]")) {
      resetAllBoardFilters();
      return;
    }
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
    EXAM.selectedTopics = new Set(["gelisim", "norobiyoloji", "dehb", "osb", "oob", "zy"]);
    renderExamSetup();
  });
  $("btn-exam-topics-mood").addEventListener("click", () => {
    EXAM.selectedTopics = new Set(["bp", "dep", "kaygi", "psikoz", "ergen_kimlik"]);
    renderExamSetup();
  });
  if ($("btn-exam-topics-practice")) {
    $("btn-exam-topics-practice").addEventListener("click", () => {
      EXAM.selectedTopics = new Set(["psikofarma", "terapi_ebm", "etik_adli", "klinik_vaka"]);
      renderExamSetup();
    });
  }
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
  if ($("btn-study-preview")) {
    $("btn-study-preview").addEventListener("click", () => {
      const next = !PLAY.studyPreviewMode;
      setStudyPreviewMode(next);
      if (next) {
        toast("📖 Önce Çalış Kipi açıldı — inceledikten sonra gizleyip kendinizi sınayabilirsiniz.");
      } else {
        $("recall-input")?.focus();
      }
    });
  }
  if ($("btn-exit-study-preview")) {
    $("btn-exit-study-preview").addEventListener("click", () => {
      setStudyPreviewMode(false);
      $("recall-input")?.focus();
      toast("🎯 Kartlar gizlendi — şimdi belleğinizden çağırın!");
    });
  }
  if ($("btn-focus-remaining")) {
    $("btn-focus-remaining").addEventListener("click", () => {
      PLAY.focusRemaining = !PLAY.focusRemaining;
      if (PLAY.focusRemaining && PLAY.studyPreviewMode) {
        PLAY.studyPreviewMode = false;
      }
      renderPlayState();
      $("recall-input")?.focus();
      toast(
        PLAY.focusRemaining
          ? "🎯 Kalanlara Odaklan açık: açılmış kartlar gizlendi."
          : "Tüm kartlar yeniden gösteriliyor."
      );
    });
  }
  if ($("focus-remaining-banner")) {
    $("focus-remaining-banner").addEventListener("click", (e) => {
      if (e.target.closest("#btn-exit-focus-remaining")) {
        PLAY.focusRemaining = false;
        renderPlayState();
        $("recall-input")?.focus();
      }
    });
  }
  if ($("btn-cheat-sheet")) {
    $("btn-cheat-sheet").addEventListener("click", () => {
      if (EXAM.active) return;
      PLAY.cheatSheetOpen = !PLAY.cheatSheetOpen;
      const board = BOARDS_BY_ID.get(PLAY.boardId);
      renderBoardCheatSheet(board);
      if (!PLAY.cheatSheetOpen) $("recall-input")?.focus();
    });
  }
  if ($("board-cheatsheet-card")) {
    $("board-cheatsheet-card").addEventListener("click", (e) => {
      if (e.target.closest("#btn-close-cheatsheet")) {
        PLAY.cheatSheetOpen = false;
        const board = BOARDS_BY_ID.get(PLAY.boardId);
        renderBoardCheatSheet(board);
        $("recall-input")?.focus();
      }
    });
  }
  $("btn-reveal-all").addEventListener("click", () => {
    PLAY.studyPreviewMode = false;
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
  if ($("select-match-mode")) {
    $("select-match-mode").addEventListener("change", (e) => {
      const val = e.target.value;
      STATE.matchMode = val === "strict" || val === "balanced" ? val : "generous";
      STATE.flexibleMatch = STATE.matchMode !== "strict";
      saveState(STATE);
      const msg =
        STATE.matchMode === "generous"
          ? "Hoşgörülü kabul açık: cevaba yaklaşmanız, kök veya kendi cümlenizle yazmanız yeterlidir."
          : STATE.matchMode === "balanced"
          ? "Dengeli kabul açık: kısa klinik kökler ve kısaltmalar kabul edilir."
          : "Tam terim kipi açık: sınav pratiği için daha tam klinik ifade gerekir.";
      toast(msg);
    });
  }
  $("toggle-flexible").addEventListener("change", (e) => {
    STATE.flexibleMatch = e.target.checked;
    STATE.matchMode = e.target.checked ? "generous" : "strict";
    if ($("select-match-mode")) $("select-match-mode").value = STATE.matchMode;
    saveState(STATE);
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
  $("btn-next-board").addEventListener("click", () => stepAdjacentBoard(1));
  if ($("btn-prev-board")) $("btn-prev-board").addEventListener("click", () => stepAdjacentBoard(-1));
  if ($("btn-top-next-board")) $("btn-top-next-board").addEventListener("click", () => stepAdjacentBoard(1));
  if ($("btn-fav-board")) {
    $("btn-fav-board").addEventListener("click", () => {
      if (!PLAY.boardId) return;
      const added = toggleFavoriteBoard(PLAY.boardId);
      syncFavPlayBtn();
      toast(added ? "★ Pano favori çalışma listenize eklendi." : "Pano favorilerden çıkarıldı.");
    });
  }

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
    const pickBtn = e.target.closest("[data-pick-candidate]");
    if (pickBtn) {
      confirmCandidatePick(pickBtn.dataset.pickCandidate);
      return;
    }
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
    const pickBtn = e.target.closest("[data-pick-candidate]");
    if (pickBtn) {
      e.stopPropagation();
      confirmCandidatePick(pickBtn.dataset.pickCandidate);
      return;
    }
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

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      if (ACTIVE_TAB === "boards") {
        e.preventDefault();
        const sb = $("filter-board-search");
        if (sb) {
          sb.focus();
          sb.select();
        }
        return;
      }
      if (ACTIVE_TAB === "atlas") {
        e.preventDefault();
        $("atlas-search")?.focus();
        return;
      }
    }

    if (e.key === "/" && !isTyping) {
      if (ACTIVE_TAB === "boards") {
        e.preventDefault();
        requestAnimationFrame(() => $("filter-board-search")?.focus());
        return;
      }
      if (ACTIVE_TAB === "play") {
        e.preventDefault();
        requestAnimationFrame(() => $("recall-input").focus());
        return;
      }
      if (ACTIVE_TAB === "atlas") {
        e.preventDefault();
        requestAnimationFrame(() => $("atlas-search")?.focus());
        return;
      }
    }

    if (ACTIVE_TAB === "play" && !EXAM.active && e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      stepAdjacentBoard(e.key === "ArrowRight" ? 1 : -1);
      return;
    }
    if (ACTIVE_TAB === "srs" && !isTyping && SRS_SESSION.currentId) {
      if (e.code === "Space" && !SRS_SESSION.flipped) {
        e.preventDefault();
        SRS_SESSION.flipped = true;
        renderSrsStage();
      } else if (e.key.toLowerCase() === "h" && !SRS_SESSION.flipped) {
        e.preventDefault();
        SRS_SESSION.showHint = !SRS_SESSION.showHint;
        renderSrsStage();
      } else if (SRS_SESSION.flipped) {
        if (e.key === "1") rateCurrentSrs(0);
        if (e.key === "2") rateCurrentSrs(3);
        if (e.key === "3") rateCurrentSrs(4);
        if (e.key === "4") rateCurrentSrs(5);
      }
    }
  });

  // Back-to-top floating button
  const scrollBtn = $("btn-scroll-top");
  if (scrollBtn) {
    window.addEventListener(
      "scroll",
      () => {
        scrollBtn.classList.toggle("hidden", (window.scrollY || 0) < 480);
      },
      { passive: true }
    );
    scrollBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  }
}

init();

/* 12 Aralık 2026 lansmanına dek GitHub Pages üzerinde ← Rehberler bağlantısını GitHub giriş vitrinine yönlendir */
(function(){if(typeof location==="undefined"||!location.hostname.endsWith("github.io"))return;if(Date.now()>=Date.parse("2026-12-12T00:00:00+03:00"))return;var fn=function(){document.querySelectorAll('a[href*="miracbarisusta.com/rehberler"]').forEach(function(a){a.href="https://github.com/hypothermia15#rehberler";});};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",fn);else fn();})();
