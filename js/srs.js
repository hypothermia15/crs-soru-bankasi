// SM-2 spaced repetition engine & localStorage persistence

const STORAGE_KEY = "crs_soru_bankasi_v2";

export function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysKey(days, fromDate = new Date()) {
  const dt = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  dt.setDate(dt.getDate() + days);
  return todayKey(dt);
}

function defaultState() {
  return {
    version: 3,
    theme: "light",
    fontScale: 1,
    flexibleMatch: true,
    matchMode: "generous",
    targetRankMax: 5,
    dailyGoal: 20,
    heroCollapsed: false,
    boardViewMode: "grouped",
    boardSort: "curriculum",
    collapsedModules: {},
    favoriteBoards: [],
    boardProgress: {}, // { [boardId]: { foundIds: [], bestScore: 0, bestFound: 0, completed: false, lastPlayed: ISO } }
    srs: {},           // { [itemId]: { ease: 2.5, interval: 0, reps: 0, lapses: 0, due: 'YYYY-MM-DD', lastReviewed: ISO } }
    examHistory: [],   // [{ date, boardCount, totalFound, totalItems, score, maxPoints, rankTitle, topicLabel }]
    stats: {
      totalRevealedCorrect: 0,
      totalReviews: 0,
      streakDays: 0,
      lastActiveDate: null,
      dailyLog: {},    // { 'YYYY-MM-DD': count }
    },
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const def = defaultState();
    return {
      ...def,
      ...parsed,
      stats: {
        ...def.stats,
        ...(parsed.stats || {}),
        dailyLog: (parsed.stats && parsed.stats.dailyLog) || {},
      },
      boardProgress: parsed.boardProgress || {},
      favoriteBoards: Array.isArray(parsed.favoriteBoards) ? parsed.favoriteBoards : [],
      srs: parsed.srs || {},
      examHistory: Array.isArray(parsed.examHistory) ? parsed.examHistory : [],
    };
  } catch {
    return defaultState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn("localStorage save failed:", err);
  }
}

export function touchActivity(state, delta = 1) {
  const today = todayKey();
  if (!state.stats.dailyLog) state.stats.dailyLog = {};
  state.stats.dailyLog[today] = (state.stats.dailyLog[today] || 0) + Math.max(0, delta);
  const last = state.stats.lastActiveDate;
  if (last === today) return;
  const yesterday = addDaysKey(-1);
  if (last === yesterday) {
    state.stats.streakDays = (state.stats.streakDays || 0) + 1;
  } else {
    state.stats.streakDays = 1;
  }
  state.stats.lastActiveDate = today;
}

export function getLeechSrsIds(state, minLapses = 2) {
  return Object.entries(state.srs || {})
    .filter(([, card]) => (card.lapses || 0) >= minLapses)
    .sort((a, b) => (b[1].lapses || 0) - (a[1].lapses || 0))
    .map(([id]) => id);
}

export function computeNextSm2(card, quality) {
  // quality: 0 (Tekrar), 3 (Zor), 4 (İyi), 5 (Kolay)
  const prevEase = card?.ease ?? 2.5;
  const prevInterval = card?.interval ?? 0;
  const prevReps = card?.reps ?? 0;
  const prevLapses = card?.lapses ?? 0;

  let ease = prevEase;
  let interval = prevInterval;
  let reps = prevReps;
  let lapses = prevLapses;

  if (quality === 0) {
    reps = 0;
    interval = 0;
    lapses = prevLapses + 1;
    ease = Math.max(1.3, +(prevEase - 0.2).toFixed(2));
  } else if (quality === 3) {
    reps = prevReps + 1;
    interval = prevReps === 0 ? 1 : Math.max(1, Math.round(prevInterval * 1.2));
    ease = Math.max(1.3, +(prevEase - 0.15).toFixed(2));
  } else if (quality === 4) {
    reps = prevReps + 1;
    if (prevReps === 0) interval = 1;
    else if (prevReps === 1) interval = 6;
    else interval = Math.max(prevInterval + 1, Math.round(prevInterval * prevEase));
    ease = prevEase;
  } else {
    // quality === 5 (Kolay)
    reps = prevReps + 1;
    if (prevReps === 0) interval = 4;
    else if (prevReps === 1) interval = 10;
    else interval = Math.max(prevInterval + 2, Math.round(prevInterval * prevEase * 1.3));
    ease = Math.min(3.2, +(prevEase + 0.15).toFixed(2));
  }

  return {
    ease,
    interval,
    reps,
    lapses,
    due: addDaysKey(interval),
    lastReviewed: new Date().toISOString(),
  };
}

export function formatIntervalTr(days) {
  if (days <= 0) return "Bu oturum";
  if (days === 1) return "1 gün";
  if (days < 14) return `${days} gün`;
  if (days < 45) return `${Math.round(days / 7)} hafta`;
  if (days < 365) return `${Math.round(days / 30)} ay`;
  return `${(days / 365).toFixed(1)} yıl`;
}

export function previewSm2Intervals(card) {
  return {
    0: formatIntervalTr(computeNextSm2(card, 0).interval),
    3: formatIntervalTr(computeNextSm2(card, 3).interval),
    4: formatIntervalTr(computeNextSm2(card, 4).interval),
    5: formatIntervalTr(computeNextSm2(card, 5).interval),
  };
}

export function enqueueItemsForSrs(state, itemIds) {
  const today = todayKey();
  let added = 0;
  for (const id of itemIds) {
    if (!state.srs[id]) {
      state.srs[id] = {
        ease: 2.5,
        interval: 0,
        reps: 0,
        lapses: 0,
        due: today,
        lastReviewed: null,
      };
      added++;
    } else if (state.srs[id].due > today) {
      // Missed again on a board: pull due date to today for timely review
      state.srs[id].due = today;
      added++;
    }
  }
  saveState(state);
  return added;
}

export function getDueSrsIds(state) {
  const today = todayKey();
  return Object.entries(state.srs)
    .filter(([, card]) => card.due <= today)
    .sort((a, b) => (a[1].due < b[1].due ? -1 : a[1].due > b[1].due ? 1 : 0))
    .map(([id]) => id);
}

export function getAcademicTitle(score, maxPoints, foundCount, totalCount) {
  const pct = maxPoints > 0 ? score / maxPoints : 0;
  const countPct = totalCount > 0 ? foundCount / totalCount : 0;
  if (pct >= 0.85 || countPct >= 0.9) return { title: "Profesör", level: 5 };
  if (pct >= 0.62 || countPct >= 0.72) return { title: "Doçent", level: 4 };
  if (pct >= 0.38 || countPct >= 0.5) return { title: "Uzman", level: 3 };
  if (pct >= 0.18 || countPct >= 0.25) return { title: "Asistan", level: 2 };
  return { title: "İntörn", level: 1 };
}

export function exportProgressJson(state) {
  return JSON.stringify(
    {
      app: "crs-soru-bankasi",
      exportedAt: new Date().toISOString(),
      state,
    },
    null,
    2
  );
}

export function parseImportedProgress(text) {
  const data = JSON.parse(text);
  const candidate = data.state || data;
  if (!candidate || typeof candidate !== "object") {
    throw new Error("Geçersiz yedek dosyası.");
  }
  const def = defaultState();
  return {
    ...def,
    ...candidate,
    stats: {
      ...def.stats,
      ...(candidate.stats || {}),
      dailyLog: (candidate.stats && candidate.stats.dailyLog) || {},
    },
    boardProgress: candidate.boardProgress || {},
    favoriteBoards: Array.isArray(candidate.favoriteBoards) ? candidate.favoriteBoards : [],
    srs: candidate.srs || {},
    examHistory: Array.isArray(candidate.examHistory) ? candidate.examHistory : [],
  };
}
