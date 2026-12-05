// Turkish + English clinical active-recall answer matcher (v4.1 — flexible clinical shorthand)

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
  "ve", "veya", "ya", "da", "de", "ile", "icin", "en", "az",
  "olan", "olarak", "gore", "daha", "cok", "her", "bu", "su", "o",
  "kadar", "uzeri", "uzerinde", "alti", "altinda", "arasi", "arasinda",
  "the", "of", "in", "and", "or", "to", "with", "for", "a", "an", "on", "at", "by", "as",
]);

// Structural / non-clinical filler words that should NOT unlock a multi-word card alone
const STRUCTURAL_WORDS = new Set([
  "bozukluk", "bozuklugu", "bozukluklari", "bozuklugunda",
  "sendrom", "sendromu", "sendromunda",
  "belirti", "belirtisi", "belirtileri", "belirtiler",
  "tani", "tanisi", "tanisal", "olcut", "olcutu", "olcutleri",
  "tedavi", "tedavisi", "tedavide", "ilac", "ilaci", "ilaclar", "terapi", "terapisi",
  "test", "testi", "olcek", "olcegi", "batarya", "bataryasi", "degerlendirme",
  "cocuk", "cocuklar", "cocuklarda", "cocukluk", "ergen", "ergenler", "ergenlerde", "ergenlik",
  "bebek", "yetiskin", "birey", "hasta", "hastalarda",
  "artis", "artisi", "artmis", "azalma", "azalmasi", "azalmis",
  "yetersizlik", "eksiklik", "eksikligi", "gucluk", "guclugu", "sorun", "sorunu",
  "risk", "riski", "etken", "etkeni", "faktor", "faktoru", "neden", "nedeni",
  "donem", "donemi", "epizod", "epizodu", "ozellik", "ozellikler", "ozellikleri",
  "belirleyici", "belirleyicisi", "durum", "durumu", "yan", "etki", "etkisi",
  "izlem", "izlemi", "takip", "kontrol", "tarama", "inceleme", "analiz",
  "psikiyatrik", "klinik", "tibbi", "tip", "tur", "turu", "sekil", "sekli",
  "sure", "suresi", "baslangic", "baslangicli", "yonetim", "yonetimi", "mudahale",
  "yaklasim", "ilke", "ilkesi", "bulgu", "bulgusu", "kume", "kumesi",
  "varligi", "yoklugu", "once", "oncesi", "sonra", "sonrasi", "fazla", "uzun", "kisa",
  "yuksek", "dusuk", "agir", "hafif", "orta", "temel", "birinci", "ikinci", "basamak",
  "calisma", "calismasi", "calismalar", "arastirma", "arastirmasi", "deneme", "denemesi",
  "model", "modeli", "modelleri", "program", "programi", "egitim", "egitimi", "kuram", "kurami",
  "hipotez", "hipotezi", "etkili", "etkin", "etkinlik", "etkinligi", "ustun", "ustunlugu",
  "onay", "onayli", "standart", "altin", "secenek", "secenegi", "kullanimi", "kullanim",
  "muayene", "muayenesi", "olcum", "olcumu", "tetkik", "tetkiki", "yontem", "yontemi",
  "surec", "sureci", "derece", "derecesi", "duzey", "duzeyi", "oran", "orani", "kayip", "kaybi",
  "disorder", "syndrome", "symptom", "symptoms", "treatment", "therapy", "scale",
  "score", "child", "children", "adolescent", "pediatric", "clinical", "criteria",
]);

// Curated 3-letter Turkish clinical roots allowed to match their inflected forms (e.g. yas -> yasindan)
const SHORT_TURKISH_ROOTS = new Set([
  "yas", "gun", "tik", "dil", "goz", "kan", "kas", "ses", "doz", "gen", "kod", "cyp", "tsh", "ekg", "eeg", "mrg", "ekt", "bdt", "dbt", "fbt", "okb", "osb", "yab", "nms", "dup", "cos", "chr", "lai", "vki", "bmi", "odd", "ocd", "asd", "gad", "sld", "cbt", "ect", "rem",
  "nac", "cim", "bep", "ram", "tck", "tmk", "pdi", "cdi", "nnt", "nnh", "ppv", "npv", "wmi", "psi", "vci", "aai", "abc", "cpp", "ipt", "pmt", "mbc",
  "dmn", "cen", "acc", "ofc", "ltp", "ltd", "pnn", "prs", "cnv", "cma", "wes", "otc", "pku", "jme", "tle", "rls", "bdd", "hrt", "pgd", "ied", "igd", "dcd", "rad", "cfi", "piy", "pfa",
]);

const UNIT_WORDS = new Set([
  "yas", "yasinda", "yasindan", "yasina", "yasi", "yaslari",
  "gun", "gundur", "gunluk", "hafta", "haftalik", "ay", "aylik", "aydan",
  "yil", "yillik", "yilda", "saat", "saatten", "dakika",
  "belirti", "olcut", "kume", "ortam", "donem", "kez", "gece", "puan", "kat",
  "age", "day", "days", "week", "weeks", "month", "months", "year", "years", "hour", "hours",
]);

const NUMBER_WORD_MAP = {
  sifir: "0",
  bir: "1",
  tek: "1",
  iki: "2",
  uc: "3",
  dort: "4",
  bes: "5",
  alti: "6",
  yedi: "7",
  sekiz: "8",
  dokuz: "9",
  on: "10",
  onbir: "11",
  oniki: "12",
  onuc: "13",
  ondort: "14",
  onbes: "15",
  onalti: "16",
  onyedi: "17",
  onsekiz: "18",
  yirmi: "20",
  otuz: "30",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  ten: "10",
  twelve: "12",
  eighteen: "18",
};

// Bidirectional clinical Turkish/English synonym groups
const CLINICAL_SYNONYM_GROUPS = [
  ["kaygi", "anksiyete", "endise", "anxiety"],
  ["depresif", "cokkun", "depresyon", "depression"],
  ["irritabl", "irritabilite", "sinirlilik", "huzursuzluk", "ofke", "ofkeli", "irritable", "irritability"],
  ["psikoz", "psikotik", "psychosis", "psychotic"],
  ["sanri", "sanrilar", "sanrili", "hezeyan", "hezeyanlar", "deluzyon", "delusion", "delusions"],
  ["varsani", "varsanilar", "halusinasyon", "halusinasyonlar", "hallucination", "hallucinations"],
  ["obsesyon", "obsesyonlar", "takinti", "takintilar", "obsession", "obsessions"],
  ["kompulsiyon", "kompulsiyonlar", "zorlanti", "zorlantilar", "compulsion", "compulsions"],
  ["insomni", "insomnia", "uykusuzluk"],
  ["hipersomni", "hypersomnia"],
  ["anhedoni", "anhedonia", "zevk"],
  ["hiperaktivite", "hareketlilik", "hyperactivity"],
  ["durtusellik", "impulsivite", "impulsivity"],
  ["dikkatsizlik", "inattention"],
  ["bdt", "cbt"],
  ["dbt", "ddt", "diyalektik"],
  ["fbt", "maudsley"],
  ["ssri", "ssgi"],
  ["dehb", "adhd"],
  ["osb", "asd", "otizm", "autism"],
  ["okb", "ocd"],
  ["tssb", "ptsd"],
  ["yab", "gad"],
  ["kokgb", "odd"],
  ["yddb", "dmdd"],
  ["oob", "sld"],
  ["zy", "id"],
  ["ekt", "ect", "elektrokonvulsif"],
  ["vki", "bmi"],
  ["duygudurum", "mood", "mizac"],
  ["intihar", "suisid", "suisidal", "ozkiyim", "suicide", "suicidal"],
  ["esrar", "kannabis", "cannabis", "marihuana"],
  ["tutun", "nikotin", "sigara", "nicotine"],
  ["alkol", "alcohol"],
  ["grandiyoz", "grandiyozite", "buyukluk", "grandiosity"],
  ["ofori", "oforik", "taskin", "taskinlik", "kabarmis", "elasyon", "euphoria", "expansive"],
  ["katatoni", "katatonik", "catatonia", "catatonic"],
  ["stereotipi", "stereotipik", "tekrarlayici", "stereotyped"],
  ["ekolali", "echolalia"],
  ["enurezis", "enuresis"],
  ["enkoprezis", "encopresis"],
  ["disleksi", "dyslexia"],
  ["diskalkuli", "dyscalculia"],
  ["disgrafi", "dysgraphia"],
  ["anoreksiya", "anorexia"],
  ["bulimia", "bulimiya"],
  ["kabus", "nightmare", "nightmares"],
  ["uyurgezerlik", "somnambulizm", "sleepwalking"],
  ["deliryum", "delirium"],
  ["travma", "travmatik", "trauma"],
  ["baglanma", "attachment"],
  ["stigma", "damgalanma", "damgalama"],
  ["relaps", "yineleme", "nuks", "relapse"],
  ["komorbidite", "komorbid", "comorbidity"],
  ["prevalans", "yayginlik", "prevalence"],
  ["genetik", "kalitim", "kalitsal", "heritabilite", "genetic", "heritability"],
  ["konusma", "konuskanlik", "speech", "talkative"],
  ["distoni", "distonik", "dystonia"],
  ["akatizi", "akathisia"],
  ["uyarici", "stimulan", "stimulant", "stimulants"],
];

const SYNONYM_GROUP_BY_TOKEN = new Map();
CLINICAL_SYNONYM_GROUPS.forEach((group, idx) => {
  for (const w of group) {
    SYNONYM_GROUP_BY_TOKEN.set(w, idx);
  }
});

export function normalizeText(str) {
  if (!str) return "";
  let out = "";
  for (const ch of String(str)) {
    out += TURKISH_CHAR_MAP[ch] ?? ch;
  }
  return out
    .toLowerCase()
    .replace(/[’'`´"“”]/g, "")
    .replace(/[≥≤<>]/g, " ")
    .replace(/[\(\)\[\]\{\},.;:!?–—\-\/\\+%]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function compactText(str) {
  return normalizeText(str).replace(/\s+/g, "");
}

function tokenize(normStr) {
  if (!normStr) return [];
  const raw = normStr.split(" ").filter((t) => t.length > 0);
  const merged = [];
  for (let i = 0; i < raw.length; i++) {
    const cur = raw[i];
    const next = raw[i + 1];
    // Combine compound Turkish numbers like "on iki" -> "12", "on sekiz" -> "18"
    if (cur === "on" && next && NUMBER_WORD_MAP[next] && Number(NUMBER_WORD_MAP[next]) < 10) {
      merged.push(String(10 + Number(NUMBER_WORD_MAP[next])));
      i++;
      continue;
    }
    if (cur === "yirmi" && next && NUMBER_WORD_MAP[next] && Number(NUMBER_WORD_MAP[next]) < 10) {
      merged.push(String(20 + Number(NUMBER_WORD_MAP[next])));
      i++;
      continue;
    }
    const mapped = NUMBER_WORD_MAP[cur] ?? cur;
    if (mapped === "1" && cur === "bir" && next && !UNIT_WORDS.has(next)) {
      // Skip Turkish indefinite article "bir" unless paired with a unit ("bir hafta", "bir saat", "bir ortam")
      continue;
    }
    if (!STOPWORDS.has(mapped)) {
      merged.push(mapped);
    }
  }
  return merged;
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

function sameSynonymGroup(a, b) {
  const ga = SYNONYM_GROUP_BY_TOKEN.get(a);
  if (ga === undefined) return false;
  return ga === SYNONYM_GROUP_BY_TOKEN.get(b);
}

const UNIT_STEM_GROUPS = [
  ["ay", "ayda", "aydan", "aydir", "aylik", "aylar", "month", "months"],
  ["yas", "yasi", "yasinda", "yasindan", "yasina", "yasli", "yaslari", "age"],
  ["gun", "gunde", "gundur", "gunluk", "gunler", "day", "days"],
  ["hafta", "haftada", "haftalik", "haftalar", "week", "weeks"],
  ["yil", "yilda", "yillik", "yillar", "year", "years"],
  ["saat", "saatte", "saatten", "saatlik", "hour", "hours"],
];
const UNIT_GROUP_BY_TOKEN = new Map();
UNIT_STEM_GROUPS.forEach((grp, idx) => {
  for (const w of grp) UNIT_GROUP_BY_TOKEN.set(w, idx);
});

function sameUnitStem(a, b) {
  const ga = UNIT_GROUP_BY_TOKEN.get(a);
  if (ga === undefined) return false;
  return ga === UNIT_GROUP_BY_TOKEN.get(b);
}

function tokenSimilar(uTok, cTok, flexible = true) {
  if (uTok === cTok) return 1.0;
  if (sameUnitStem(uTok, cTok)) return 0.96;
  if (sameSynonymGroup(uTok, cTok)) return 0.95;

  const isDigitsU = /^\d+$/.test(uTok);
  const isDigitsC = /^\d+$/.test(cTok);
  if (isDigitsU || isDigitsC) return 0;

  const minLen = Math.min(uTok.length, cTok.length);
  const maxLen = Math.max(uTok.length, cTok.length);

  // Curated 3-letter Turkish clinical roots with inflections ("yas" <-> "yasindan", "gun" <-> "gunluk")
  if (flexible && minLen === 3) {
    if (SHORT_TURKISH_ROOTS.has(uTok) && cTok.startsWith(uTok)) return 0.92;
    if (SHORT_TURKISH_ROOTS.has(cTok) && uTok.startsWith(cTok)) return 0.92;
  }

  // Flexible clinical prefix & Turkish agglutinative suffix matching
  if (flexible && minLen >= 4) {
    if (cTok.startsWith(uTok)) {
      if (uTok.length >= 6) return 0.93;
      if (uTok.length === 5) return 0.91;
      if (uTok.length === 4 && maxLen <= 11) return 0.88;
    }
    if (uTok.startsWith(cTok)) {
      if (cTok.length >= 4 && maxLen <= 12) return 0.92;
      if (cTok.length >= 5) return 0.92;
    }
  } else if (minLen >= 5 && (cTok.startsWith(uTok) || uTok.startsWith(cTok))) {
    if (minLen / maxLen >= 0.62) return 0.94;
  }

  // Common stem overlap for Turkish endings / derivational forms
  const stemFloor = flexible ? 5 : 6;
  if (minLen >= stemFloor) {
    let common = 0;
    while (common < minLen && uTok[common] === cTok[common]) common++;
    if (common >= stemFloor && common / maxLen >= (flexible ? 0.58 : 0.65)) {
      return 0.89;
    }
  }

  // Small typo tolerance
  if (minLen >= (flexible ? 4 : 5)) {
    const dist = levenshtein(uTok, cTok);
    const maxAllowed = minLen >= 8 ? 2 : 1;
    if (dist <= maxAllowed) {
      if (minLen === 4 && dist === 1 && uTok[0] !== cTok[0]) return 0;
      return 0.9 - dist * 0.05;
    }
  }
  return 0;
}

const QUOTE_STOPWORDS = new Set([
  ...STOPWORDS,
  ...STRUCTURAL_WORDS,
  "have", "been", "were", "was", "are", "is", "has", "had", "that", "this", "with", "from", "into",
  "more", "than", "most", "some", "both", "each", "such", "only", "also", "very", "high", "higher",
  "low", "lower", "significant", "significantly", "group", "groups", "study", "studies", "trial",
  "trials", "randomized", "controlled", "double", "blind", "placebo", "meta", "analysis", "review",
  "systematic", "recommended", "effective", "effectiveness", "efficacy", "safety", "response",
  "rated", "tested", "commonly", "used", "long", "term", "short", "first", "second", "line",
  "patients", "patient", "youth", "young", "people", "individuals", "associated", "compared",
  "versus", "between", "among", "during", "after", "before", "early", "onset", "late", "years",
  "olup", "gibi", "hem", "ise", "ancak", "fakat", "karsin", "ragmen", "sonucu", "nedeniyle",
  "bagli", "uzerinde", "altinda", "sirasinda", "sonrasinda", "oncesinde", "tarafindan", "birlikte",
  "duzenli", "belirgin", "siklikla", "genellikle", "ozellikle", "oraninda", "orani", "oranlari",
  "duzeyi", "duzeyde", "siddeti", "siddetli", "kullanimi", "kullanan", "baslamadan", "degerlendiren",
  "standart", "arastirmalarda", "calismalarda", "kilavuzlarda", "onerilir", "gostermistir",
  "bulunmustur", "izlenir", "gerektirir", "azaltir", "artirir", "olمای", "olmamasi", "olmaksizin",
]);

function addDurationEquivalents(rawSet, text) {
  const n = normalizeText(text);
  const toks = tokenize(n).join(" ");
  if (/\b7 gun\b/.test(toks) || /\b7 ardisik gun\b/.test(toks)) rawSet.add("1 hafta");
  if (/\b1 hafta\b/.test(toks)) rawSet.add("7 gun");
  if (/\b14 gun\b/.test(toks)) rawSet.add("2 hafta");
  if (/\b2 hafta\b/.test(toks)) rawSet.add("14 gun");
  if (/\b4 hafta\b/.test(toks)) rawSet.add("1 ay");
  if (/\b12 ay\b/.test(toks)) rawSet.add("1 yil");
  if (/\b1 yil\b/.test(toks)) rawSet.add("12 ay");
  if (/\buyku teroru\b/.test(toks)) {
    rawSet.add("gece teroru");
    rawSet.add("pavor nocturnus");
  }
  if (/\bdikkatsizlik\b/.test(toks)) rawSet.add("dikkat daginikligi");
  if (/\btrikotillomani\b/.test(toks)) rawSet.add("sac yolma");
  if (/\bekskoriyasyon\b/.test(toks)) rawSet.add("deri yolma");
  if (/\bruminasyon\b/.test(toks)) rawSet.add("gevis getirme");
  if (/\benurezis\b/.test(toks)) rawSet.add("gece isemesi");
  if (/\byabanci durum\b/.test(toks)) rawSet.add("yabanci ortam");
  if (/\byabanci ortam\b/.test(toks)) rawSet.add("yabanci durum");
  if (/\bbakima veren odakli yapay\b/.test(toks) || /\bfdia\b/.test(toks)) rawSet.add("munchausen");
  if (/\bguvenlik plani\b/.test(toks)) rawSet.add("safety plan");
  if (/\bmotivasyonel gorusme\b/.test(toks)) rawSet.add("motivational interviewing");
  if (/\bsinirda kisilik\b/.test(toks) || /\bkbkb\b/.test(toks)) rawSet.add("borderline");
  if (/\bsecici konusmazlik\b/.test(toks)) rawSet.add("selektif mutizm");
  if (/\bgelisimsel koordinasyon\b/.test(toks)) rawSet.add("dispraksi");
}

export function extractCandidates(item) {
  const rawSet = new Set();
  const addPhrase = (p) => {
    const t = (p || "").trim();
    if (!t) return;
    rawSet.add(t);
    addDurationEquivalents(rawSet, t);

    // Extract parenthetical content & outer text separately
    const parens = [...t.matchAll(/\(([^)]+)\)/g)].map((m) => m[1].trim());
    if (parens.length > 0) {
      const outer = t.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
      if (outer.length >= 2) rawSet.add(outer);
      for (const inner of parens) {
        if (inner.length >= 2) {
          rawSet.add(inner);
          addDurationEquivalents(rawSet, inner);
        }
      }
    }
    // Split slash / comma short sub-items
    if (t.includes("/")) {
      for (const part of t.split("/")) {
        const pt = part.trim();
        if (pt.length >= 2 && pt.split(/\s+/).length <= 5) {
          rawSet.add(pt);
        }
      }
    }
    // Split "veya" alternatives on short clinical lists ("insomni veya hipersomni")
    if (/\bveya\b/i.test(t) && t.split(/\s+/).length <= 7) {
      for (const part of t.split(/\bveya\b/i)) {
        const pt = part.trim();
        if (pt.length >= 4 && pt.split(/\s+/).length <= 4) {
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

function tokenConceptKey(tok) {
  const g = SYNONYM_GROUP_BY_TOKEN.get(tok);
  if (g !== undefined) return `syn:${g}`;
  return tok.length >= 5 ? tok.slice(0, 5) : tok;
}

export function prepareBoardMatcher(boardItems) {
  const entries = boardItems.map((item) => {
    const candidates = extractCandidates(item);
    const conceptKeys = new Set();
    const primaryTokens = new Set();
    for (const c of candidates) {
      for (const t of c.tokens) {
        conceptKeys.add(tokenConceptKey(t));
        if (t.length >= 3) primaryTokens.add(t);
      }
    }
    const rawQuoteTokens = tokenize(normalizeText(item.alinti || "")).filter(
      (t) => t.length >= 5 && !/^\d+$/.test(t) && !QUOTE_STOPWORDS.has(t)
    );
    return {
      item,
      candidates,
      conceptKeys,
      primaryTokens,
      rawQuoteTokens,
      quoteTokens: [],
      boardTokenFreq: null,
      boardSize: boardItems.length,
    };
  });

  // Compute document frequency of each token concept within this board
  const boardTokenFreq = new Map();
  for (const e of entries) {
    for (const k of e.conceptKeys) {
      boardTokenFreq.set(k, (boardTokenFreq.get(k) || 0) + 1);
    }
  }
  // Exclude tokens from quoteTokens if they belong to ANOTHER card's primary yanit/aliases on this board
  for (const e of entries) {
    e.boardTokenFreq = boardTokenFreq;
    e.quoteTokens = e.rawQuoteTokens.filter((qt) => {
      for (const other of entries) {
        if (other === e) continue;
        for (const pt of other.primaryTokens) {
          if (tokenSimilar(qt, pt, false) >= 0.88) return false;
        }
      }
      return true;
    });
  }
  return entries;
}

function hasNumberUnitPair(tokens) {
  let hasNum = false;
  let hasUnit = false;
  for (const t of tokens) {
    if (/^\d+$/.test(t)) hasNum = true;
    else if (UNIT_WORDS.has(t)) hasUnit = true;
  }
  return hasNum && hasUnit;
}

function getBoardDocFreq(tok, entry) {
  if (!entry?.boardTokenFreq) return 1;
  const k = tokenConceptKey(tok);
  return entry.boardTokenFreq.get(k) || 1;
}

function countSingleTokenBoardHits(ut, preparedItems) {
  let hits = 0;
  for (const entry of preparedItems) {
    let entryHit = false;
    for (const cand of entry.candidates) {
      for (const ct of cand.tokens) {
        if (STRUCTURAL_WORDS.has(ct)) continue;
        if (tokenSimilar(ut, ct, true) >= 0.85) {
          entryHit = true;
          break;
        }
      }
      if (entryHit) break;
    }
    if (entryHit) hits++;
  }
  return hits;
}

function scoreAgainstCandidate(uNorm, uCompact, uTokens, cand, entry, flexible, singleTokHits = 1) {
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
      const sim = tokenSimilar(ut, cand.tokens[0], flexible);
      if (flexible && sim < 1.0 && sim >= 0.78 && singleTokHits >= 3) {
        return 0.62;
      }
      return sim;
    }

    // Pure digits alone (e.g. "6") or < 3 chars cannot unlock a multi-word card alone
    if (/^\d+$/.test(ut) || ut.length < 3) return 0;
    if (STRUCTURAL_WORDS.has(ut)) return 0;

    if (flexible) {
      let best = 0;
      let matchedCandTok = null;
      for (const ct of cand.tokens) {
        if (STRUCTURAL_WORDS.has(ct)) continue;
        const sim = tokenSimilar(ut, ct, true);
        if (sim > best) {
          best = sim;
          matchedCandTok = ct;
        }
      }
      if (best >= 0.85 && matchedCandTok) {
        const df = Math.max(singleTokHits, getBoardDocFreq(ut, entry));
        const isShortAcronym = ut.length === 3 && SHORT_TURKISH_ROOTS.has(ut);
        if (ut.length === 3 && !isShortAcronym) {
          // 3-letter words only match if exact acronym inside card and rare on board
          if (best < 1.0 || df > 2) return 0;
        }
        if (df === 1) {
          // Uniquely identifies this single card on the board!
          return 0.85 + Math.min(0.08, 0.08 / cand.tokens.length);
        }
        if (df === 2) {
          // Shared by only 2 cards on this board; allow crisp match prioritizing shorter/more focused card
          return cand.tokens.length <= 3 ? 0.83 : 0.79;
        }
        // Appears in 3+ cards on this board -> ambiguous nudge
        return 0.6;
      }
      if (best >= 0.78) return 0.62;
      return 0;
    }

    // Strict mode fallback
    if (ut.length >= 6 && cand.tokens.length <= 4) {
      let best = 0;
      for (const ct of cand.tokens) {
        if (STRUCTURAL_WORDS.has(ct)) continue;
        best = Math.max(best, tokenSimilar(ut, ct, false));
      }
      if (best >= 0.9) return cand.tokens.length <= 2 ? 0.84 : 0.79;
      if (best >= 0.8) return 0.65;
    }
    return 0;
  }

  // 4. Multi-token clinical phrase matching
  let matchedUser = 0;
  const matchedCandIndices = new Set();
  const matchedUserTokens = [];
  let sumSim = 0;

  for (const ut of uTokens) {
    let bestSim = 0;
    let bestIdx = -1;
    for (let j = 0; j < cand.tokens.length; j++) {
      const sim = tokenSimilar(ut, cand.tokens[j], flexible);
      if (sim > bestSim) {
        bestSim = sim;
        bestIdx = j;
      }
    }
    if (bestSim >= (flexible ? 0.8 : 0.82)) {
      matchedUser++;
      sumSim += bestSim;
      matchedUserTokens.push(ut);
      if (bestIdx >= 0) matchedCandIndices.add(bestIdx);
    }
  }

  if (matchedUser === 0) return 0;

  const userPrecision = matchedUser / uTokens.length;
  const candRecall = matchedCandIndices.size / cand.tokens.length;
  const avgSim = sumSim / matchedUser;

  const isNumUnit = hasNumberUnitPair(matchedUserTokens);
  const hasDistinctiveMatch =
    isNumUnit ||
    [...matchedCandIndices].some((idx) => !STRUCTURAL_WORDS.has(cand.tokens[idx]));

  if (!hasDistinctiveMatch && candRecall < 0.95) {
    return Math.min(0.54, userPrecision * candRecall);
  }

  // Strong full/high-coverage match (both strict & flexible)
  if (userPrecision >= 0.75 && candRecall >= 0.6) {
    return Math.min(0.96, (0.5 * userPrecision + 0.5 * candRecall) * avgSim + 0.14);
  }

  // Flexible concise clinical phrase match (e.g., "aile öyküsü", "7 gün", "6 yaş", "uyku azalması", "göz teması" on long cards)
  if (flexible) {
    if (userPrecision >= 0.85 && matchedUser >= 2 && hasDistinctiveMatch) {
      return Math.min(0.94, (0.82 + 0.12 * candRecall) * avgSim);
    }
    if (userPrecision >= 0.65 && matchedUser >= 2 && hasDistinctiveMatch && candRecall >= 0.3) {
      return Math.min(0.88, (0.79 + 0.1 * candRecall) * avgSim);
    }
  }

  if (matchedUser >= 2 && userPrecision >= 0.8 && candRecall >= 0.5) {
    return 0.82 * avgSim;
  }
  if (userPrecision >= 0.55 && (candRecall >= 0.35 || matchedUser >= 1)) {
    return 0.62 * avgSim; // near-miss nudge
  }
  return 0;
}

export function matchAnswer(rawInput, preparedItems, foundSet, options = {}) {
  const flexible = options.flexible !== false;
  const uNorm = normalizeText(rawInput);
  if (!uNorm || uNorm.length < 2) {
    return { status: "empty" };
  }
  const uCompact = uNorm.replace(/\s+/g, "");
  const uTokens = tokenize(uNorm);
  if (uTokens.length === 0) {
    return { status: "miss" };
  }

  const singleTokHits =
    flexible && uTokens.length === 1 && uTokens[0].length >= 3 && !STRUCTURAL_WORDS.has(uTokens[0])
      ? countSingleTokenBoardHits(uTokens[0], preparedItems)
      : 1;

  let bestUnfound = { score: 0, item: null };
  let bestFound = { score: 0, item: null };
  const closeUnfoundItems = [];

  for (const entry of preparedItems) {
    let itemBest = 0;
    for (const cand of entry.candidates) {
      const s = scoreAgainstCandidate(uNorm, uCompact, uTokens, cand, entry, flexible, singleTokHits);
      if (s > itemBest) itemBest = s;
      if (itemBest === 1.0) break;
    }
    if (itemBest > 0) {
      if (foundSet.has(entry.item.id)) {
        if (itemBest > bestFound.score) {
          bestFound = { score: itemBest, item: entry.item };
        }
      } else {
        if (itemBest >= 0.55) {
          closeUnfoundItems.push({ item: entry.item, score: itemBest });
        }
        if (itemBest > bestUnfound.score) {
          bestUnfound = { score: itemBest, item: entry.item };
        }
      }
    }
  }

  if (bestFound.score >= 0.96 && bestUnfound.score < 0.92) {
    return { status: "already", item: bestFound.item, score: bestFound.score };
  }
  if (bestUnfound.score >= 0.78) {
    return { status: "match", item: bestUnfound.item, score: bestUnfound.score };
  }
  if (bestFound.score >= 0.78) {
    return { status: "already", item: bestFound.item, score: bestFound.score };
  }

  // Secondary Tier (Learning Mode): Board-unique clinical pearl in item.alinti
  if (flexible && preparedItems.length > 1) {
    const clinTokens = uTokens.filter(
      (t) => t.length >= 5 && !/^\d+$/.test(t) && !QUOTE_STOPWORDS.has(t)
    );
    if (clinTokens.length >= 1) {
      const quoteHitsAll = [];
      const quoteHitsUnfound = [];
      for (const entry of preparedItems) {
        const pool = [...entry.primaryTokens, ...entry.quoteTokens];
        let matched = 0;
        for (const ut of clinTokens) {
          if (pool.some((pt) => tokenSimilar(ut, pt, true) >= 0.88)) {
            matched++;
          }
        }
        if (matched === clinTokens.length) {
          quoteHitsAll.push(entry.item);
          if (!foundSet.has(entry.item.id)) quoteHitsUnfound.push(entry.item);
        }
      }
      if (quoteHitsAll.length === 1) {
        const target = quoteHitsAll[0];
        if (foundSet.has(target.id)) {
          return { status: "already", item: target, score: 0.8 };
        }
        return { status: "match", item: target, score: 0.8, matchedVia: "concept" };
      }
      if (quoteHitsUnfound.length >= 2 && quoteHitsUnfound.length <= 5 && bestUnfound.score < 0.55) {
        return {
          status: "ambiguous",
          item: quoteHitsUnfound[0],
          items: quoteHitsUnfound,
          count: quoteHitsUnfound.length,
          score: 0.6,
        };
      }
    }
  }

  if (bestUnfound.score >= 0.55) {
    if (closeUnfoundItems.length >= 2) {
      return {
        status: "ambiguous",
        item: bestUnfound.item,
        items: closeUnfoundItems.map((x) => x.item),
        count: closeUnfoundItems.length,
        score: bestUnfound.score,
      };
    }
    return { status: "close", item: bestUnfound.item, score: bestUnfound.score };
  }
  return { status: "miss" };
}

export function buildMaskedHint(yanit) {
  // Show first 2-3 letters of each meaningful word, mask the rest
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
  const redactStems = new Set();
  const redactExact = new Set();
  const sources = [item?.yanit || "", ...(item?.aliases || [])];
  for (const s of sources) {
    for (const tok of tokenize(normalizeText(s))) {
      if (tok.length >= 4 && !STRUCTURAL_WORDS.has(tok)) {
        redactStems.add(tok.slice(0, Math.min(tok.length, 6)));
      } else if (
        tok.length >= 2 &&
        !/^\d+$/.test(tok) &&
        !STOPWORDS.has(tok) &&
        !STRUCTURAL_WORDS.has(tok) &&
        !UNIT_WORDS.has(tok)
      ) {
        redactExact.add(tok);
      }
    }
  }
  const masked = alinti.replace(/[A-Za-zÇĞİÖŞÜçğıöşü0-9-]+/g, (word) => {
    const nw = normalizeText(word);
    if (!nw) return word;
    if (redactExact.has(nw)) return "[•••]";
    if (nw.length < 4) return word;
    for (const stem of redactStems) {
      if (nw.startsWith(stem) || (stem.length >= 5 && nw.includes(stem))) {
        return "[••••]";
      }
    }
    return word;
  });
  return masked.length > 175 ? masked.slice(0, 173).trimEnd() + "…" : masked;
}

export function getShortestKeywordHint(item, preparedBoard = null) {
  if (!item) return "";
  const pool = [];
  for (const a of item.aliases || []) {
    const t = String(a || "").trim();
    if (t.length >= 2) pool.push(t);
  }
  // Also consider concise parenthetical or head segments of yanit
  if (item.yanit) {
    for (const m of item.yanit.matchAll(/\(([^)]+)\)/g)) {
      const inner = m[1].split(/[—–:;]/)[0].trim();
      if (inner.length >= 2 && inner.length <= 28) pool.push(inner);
    }
    const head = item.yanit.split(/[:(\/—–]/)[0].trim();
    if (head.length >= 3 && head.length < item.yanit.length - 3) pool.push(head);
  }

  pool.sort((a, b) => a.length - b.length);
  const seen = new Set();
  for (const cand of pool) {
    const key = cand.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (cand.length >= (item.yanit || "").length - 3) continue;
    if (preparedBoard) {
      const r = matchAnswer(cand, preparedBoard, new Set());
      if (r.status !== "match" || r.item?.id !== item.id) continue;
    }
    return cand;
  }
  return "";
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
