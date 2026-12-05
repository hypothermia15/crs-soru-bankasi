// Turkish + English clinical active-recall answer matcher

const TURKISH_CHAR_MAP = {
  "İ": "i", "I": "i", "ı": "i",
  "Ğ": "g", "ğ": "g",
  "Ü": "u", "ü": "u",
  "Ş": "s", "ş": "s",
  "Ö": "o", "ö": "o",
  "Ç": "c", "ç": "c",
  "â": "a", "Â": "a", "î": "i", "Î": "i", "û": "u", "Û": "u",
};

const STOPWORDS = new Set([
  "ve", "veya", "ya", "da", "de", "ile", "icin", "bir", "en", "az",
  "olan", "olarak", "gore", "daha", "cok", "her", "bu", "su", "o",
  "the", "of", "in", "and", "or", "to", "with", "for", "a", "an", "on", "at", "by", "as",
]);

// Generic clinical terms that should NOT auto-match a multi-word card on their own
const GENERIC_SINGLE_WORDS = new Set([
  "bozukluk", "bozuklugu", "bozukluklari", "sendrom", "sendromu",
  "belirti", "belirtisi", "belirtileri", "tani", "tanisi", "olcut", "olcutu",
  "tedavi", "tedavisi", "ilac", "ilaci", "ilaclar", "terapi", "terapisi",
  "test", "testi", "olcek", "olcegi", "batarya", "bataryasi", "degerlendirme",
  "cocuk", "ergen", "bebek", "yetiskin", "ebeveyn", "aile", "okul",
  "artis", "artisi", "azalma", "azalması", "yetersizlik", "eksiklik", "gucluk",
  "risk", "riski", "etken", "etkeni", "faktor", "faktoru", "neden", "nedeni",
  "donem", "donemi", "epizod", "epizodu", "ozellik", "ozellikleri", "belirleyici",
  "belirleyicisi", "durum", "durumu", "yan", "etki", "etkisi", "toksisite",
  "izlem", "izlemi", "takip", "kontrol", "tarama", "inceleme", "analiz",
  "genetik", "beyin", "sinir", "sistem", "sistemi", "duygudurum", "davranis",
  "gelisim", "gelisimsel", "psikiyatrik", "klinik", "tibbi", "sosyal", "bilissel",
  "disorder", "syndrome", "symptom", "treatment", "therapy", "scale", "test",
  "score", "child", "children", "adolescent", "pediatric", "clinical", "genetic",
  "bipolar", "otizm", "autism", "disleksi", "zihinsel", "yetersizligi",
  "dil", "konusma", "okuma", "yazma", "matematik", "ogrenme", "uyku", "dikkat",
]);

export function normalizeText(str) {
  if (!str) return "";
  let out = "";
  for (const ch of String(str)) {
    out += TURKISH_CHAR_MAP[ch] ?? ch;
  }
  return out
    .toLowerCase()
    .replace(/[’'`´"]/g, "")
    .replace(/[\(\)\[\]\{\},.;:!?–—\-\/\\+]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function compactText(str) {
  return normalizeText(str).replace(/\s+/g, "");
}

function tokenize(normStr) {
  if (!normStr) return [];
  return normStr
    .split(" ")
    .filter((t) => t.length > 0 && !STOPWORDS.has(t));
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (Math.abs(m - n) > 4) return Math.abs(m - n);

  const prev = new Array(n + 1);
  const curr = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

function tokenSimilar(uTok, cTok) {
  if (uTok === cTok) return 1.0;
  const minLen = Math.min(uTok.length, cTok.length);
  const maxLen = Math.max(uTok.length, cTok.length);

  // Turkish suffix/stem match (e.g., "grandiyozite" vs "grandiyozitesi", "lityum" vs "lityumun")
  if (minLen >= 5 && (cTok.startsWith(uTok) || uTok.startsWith(cTok))) {
    if (minLen / maxLen >= 0.62) return 0.94;
  }
  // Common 5+ char stem overlap for agglutinative Turkish endings
  if (minLen >= 6) {
    let common = 0;
    while (common < minLen && uTok[common] === cTok[common]) common++;
    if (common >= 6 && common / maxLen >= 0.65) return 0.9;
  }
  // Small typo tolerance
  if (minLen >= 5) {
    const dist = levenshtein(uTok, cTok);
    const maxAllowed = minLen >= 9 ? 2 : 1;
    if (dist <= maxAllowed) return 0.9 - dist * 0.05;
  }
  return 0;
}

export function extractCandidates(item) {
  const rawSet = new Set();
  const addPhrase = (p) => {
    const t = (p || "").trim();
    if (!t) return;
    rawSet.add(t);
    // Extract parenthetical content & outer text separately
    const parens = [...t.matchAll(/\(([^)]+)\)/g)].map((m) => m[1].trim());
    if (parens.length > 0) {
      const outer = t.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
      if (outer.length >= 2) rawSet.add(outer);
      for (const inner of parens) {
        if (inner.length >= 2) rawSet.add(inner);
      }
    }
    // Split short slash aliases like "BB-BTA / BD-NOS" or "Lityum / Li"
    if (t.includes("/")) {
      for (const part of t.split("/")) {
        const pt = part.trim();
        if (pt.length >= 2 && pt.split(/\s+/).length <= 5) {
          rawSet.add(pt);
        }
      }
    }
  };

  addPhrase(item.yanit);
  for (const a of item.aliases || []) {
    addPhrase(a);
  }

  const compiled = [];
  const seenNorm = new Set();
  for (const raw of rawSet) {
    const norm = normalizeText(raw);
    if (!norm || seenNorm.has(norm)) continue;
    seenNorm.add(norm);
    compiled.push({
      norm,
      compact: norm.replace(/\s+/g, ""),
      tokens: tokenize(norm),
    });
  }
  return compiled;
}

export function prepareBoardMatcher(boardItems) {
  return boardItems.map((item) => ({
    item,
    candidates: extractCandidates(item),
  }));
}

function scoreAgainstCandidate(uNorm, uCompact, uTokens, cand) {
  if (!uNorm || !cand.norm) return 0;

  // 1. Exact normalized or compact match (handles "BP-I" == "bpi", "BD-NOS" == "bdnos")
  if (uNorm === cand.norm || (uCompact.length >= 2 && uCompact === cand.compact)) {
    return 1.0;
  }

  // 2. Full-string typo match for reasonable lengths
  const maxLen = Math.max(uNorm.length, cand.norm.length);
  const minLen = Math.min(uNorm.length, cand.norm.length);
  if (minLen >= 5) {
    const dist = levenshtein(uNorm, cand.norm);
    const allowed = maxLen >= 15 ? 3 : maxLen >= 9 ? 2 : 1;
    if (dist <= allowed && minLen / maxLen >= 0.72) {
      return 0.96 - dist * 0.03;
    }
  }

  if (uTokens.length === 0 || cand.tokens.length === 0) return 0;

  // 3. Single-token input
  if (uTokens.length === 1) {
    const ut = uTokens[0];
    if (cand.tokens.length === 1) {
      return tokenSimilar(ut, cand.tokens[0]);
    }
    // Allow a distinctive single clinical token (e.g. drug/gene/syndrome/author name >= 6 chars)
    // when it clearly identifies a 2-3 token candidate, NOT generic words
    if (ut.length >= 6 && !GENERIC_SINGLE_WORDS.has(ut) && cand.tokens.length <= 4) {
      let best = 0;
      for (const ct of cand.tokens) {
        if (GENERIC_SINGLE_WORDS.has(ct)) continue;
        best = Math.max(best, tokenSimilar(ut, ct));
      }
      // Require strong token match AND penalize slightly so exact/multi-word matches win
      if (best >= 0.9) {
        return cand.tokens.length <= 2 ? 0.84 : 0.79;
      }
      if (best >= 0.8) {
        return 0.65; // near-miss hint
      }
    }
    return 0;
  }

  // 4. Multi-token clinical phrase matching
  let matchedUser = 0;
  let matchedCandIndices = new Set();
  let sumSim = 0;

  for (const ut of uTokens) {
    let bestSim = 0;
    let bestIdx = -1;
    for (let j = 0; j < cand.tokens.length; j++) {
      const sim = tokenSimilar(ut, cand.tokens[j]);
      if (sim > bestSim) {
        bestSim = sim;
        bestIdx = j;
      }
    }
    if (bestSim >= 0.82) {
      matchedUser++;
      sumSim += bestSim;
      if (bestIdx >= 0) matchedCandIndices.add(bestIdx);
    }
  }

  if (matchedUser === 0) return 0;

  const userPrecision = matchedUser / uTokens.length;
  const candRecall = matchedCandIndices.size / cand.tokens.length;
  const avgSim = sumSim / matchedUser;

  // Check if at least one matched token is non-generic
  const hasDistinctiveMatch = [...matchedCandIndices].some(
    (idx) => !GENERIC_SINGLE_WORDS.has(cand.tokens[idx])
  );
  if (!hasDistinctiveMatch && candRecall < 0.95) {
    return Math.min(0.55, userPrecision * candRecall);
  }

  // Strong match: user typed essentially all words of a shorter phrasing, or covers >=60% of candidate
  if (userPrecision >= 0.75 && candRecall >= 0.6) {
    return Math.min(0.95, (0.5 * userPrecision + 0.5 * candRecall) * avgSim + 0.12);
  }
  if (matchedUser >= 2 && userPrecision >= 0.8 && candRecall >= 0.5) {
    return 0.82 * avgSim;
  }
  if (userPrecision >= 0.6 && candRecall >= 0.4) {
    return 0.62 * avgSim; // near-miss nudge
  }
  return 0;
}

export function matchAnswer(rawInput, preparedItems, foundSet) {
  const uNorm = normalizeText(rawInput);
  if (!uNorm || uNorm.length < 2) {
    return { status: "empty" };
  }
  const uCompact = uNorm.replace(/\s+/g, "");
  const uTokens = tokenize(uNorm);

  let bestUnfound = { score: 0, item: null };
  let bestFound = { score: 0, item: null };

  for (const entry of preparedItems) {
    let itemBest = 0;
    for (const cand of entry.candidates) {
      const s = scoreAgainstCandidate(uNorm, uCompact, uTokens, cand);
      if (s > itemBest) itemBest = s;
      if (itemBest === 1.0) break;
    }
    if (itemBest > 0) {
      if (foundSet.has(entry.item.id)) {
        if (itemBest > bestFound.score) {
          bestFound = { score: itemBest, item: entry.item };
        }
      } else {
        if (itemBest > bestUnfound.score) {
          bestUnfound = { score: itemBest, item: entry.item };
        }
      }
    }
  }

  if (bestUnfound.score >= 0.78) {
    return { status: "match", item: bestUnfound.item, score: bestUnfound.score };
  }
  if (bestFound.score >= 0.78) {
    return { status: "already", item: bestFound.item, score: bestFound.score };
  }
  if (bestUnfound.score >= 0.55) {
    return { status: "close", item: bestUnfound.item, score: bestUnfound.score };
  }
  return { status: "miss" };
}

export function buildMaskedHint(yanit) {
  // Show first 2 letters of each meaningful word, mask the rest
  return yanit
    .split(/(\s+)/)
    .map((part) => {
      if (/^\s+$/.test(part) || part.length <= 2) return part;
      const clean = part.replace(/[().,;:/-]/g, "");
      if (clean.length <= 3) return part;
      const reveal = clean.length >= 8 ? 3 : 2;
      let seen = 0;
      let res = "";
      for (const ch of part) {
        if (/[A-Za-zÇĞİÖŞÜçğıöşü0-9]/.test(ch)) {
          seen++;
          res += seen <= reveal ? ch : "•";
        } else {
          res += ch;
        }
      }
      return res;
    })
    .join("");
}

export function buildSafeQuoteHint(alinti, item) {
  if (!alinti) return "";
  // Collect distinctive tokens from canonical answer & aliases to redact spoilers inside the hint quote
  const redactStems = new Set();
  const sources = [item?.yanit || "", ...(item?.aliases || [])];
  for (const s of sources) {
    for (const tok of tokenize(normalizeText(s))) {
      if (tok.length >= 4 && !GENERIC_SINGLE_WORDS.has(tok)) {
        redactStems.add(tok.slice(0, Math.min(tok.length, 6)));
      }
    }
  }
  const masked = alinti.replace(/[A-Za-zÇĞİÖŞÜçğıöşü0-9-]+/g, (word) => {
    const nw = normalizeText(word);
    if (nw.length < 4) return word;
    for (const stem of redactStems) {
      if (nw.startsWith(stem) || (stem.length >= 5 && nw.includes(stem))) {
        return "[••••]";
      }
    }
    return word;
  });
  return masked.length > 170 ? masked.slice(0, 168).trimEnd() + "…" : masked;
}

export function parseBatchInputs(rawInput) {
  const s = (rawInput || "").trim();
  if (!s) return [];
  if (!/[,;\n]/.test(s)) return [s];
  const parts = s
    .split(/[,;\n]+/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 2);
  return parts.length >= 2 ? parts : [s];
}
