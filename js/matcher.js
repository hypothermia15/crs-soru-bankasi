// Turkish + English clinical active-recall answer matcher (v6.1 — Hoşgörülü Yakın Yanıt & Kök Eşleştirici)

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
  "gibi", "ise", "hem", "ama", "fakat", "ancak", "karsi", "ait", "uzere",
  "the", "of", "in", "and", "or", "to", "with", "for", "a", "an", "on", "at", "by", "as",
]);

// Conversational helper words a learner naturally types around an answer ("kalp hızı yavaşlar", "ilaç kesilir")
const CONVERSATIONAL_FILLERS = new Set([
  "olmasi", "olmamasi", "olur", "olabilir", "olan", "olma", "yapar", "yapmasi", "yapmamasi",
  "gorulur", "gorulmesi", "verilir", "verilmesi", "verilmemesi", "kullanilir", "kullanilmasi",
  "bakar", "bakilir", "bakilmasi", "istenir", "istenmesi", "kesilir", "kesilmesi",
  "artis", "artisi", "artmasi", "artirir", "azalma", "azalmasi", "azalir", "azaltir", "dusmesi", "duser", "dusurur",
  "yukselmesi", "yukselir", "yukseltir", "bozulmasi", "bozulur", "bozar", "kaybi", "kaybolmasi",
  "nedeniyle", "sonucu", "bagli", "kaynakli", "sirasinda", "sonrasinda", "oncesinde",
  "var", "vardir", "yok", "yoktur", "yoklugu", "varligi", "gerekir", "gerektirir", "sart", "sarttir",
]);

// Structural / non-clinical filler words that MUST NEVER unlock a multi-word card alone
const STRUCTURAL_WORDS = new Set([
  "bozukluk", "bozuklugu", "bozukluklari", "bozuklugunda",
  "sendrom", "sendromu", "sendromunda",
  "belirti", "belirtisi", "belirtileri", "belirtiler",
  "tani", "tanisi", "tanisal", "olcut", "olcutu", "olcutleri",
  "tedavi", "tedavisi", "tedavide", "ilac", "ilaci", "ilaclar", "terapi", "terapisi",
  "test", "testi", "olcek", "olcegi", "batarya", "bataryasi", "degerlendirme", "degerlendirmesi",
  "cocuk", "cocuklar", "cocuklarda", "cocukluk", "ergen", "ergenler", "ergenlerde", "ergenlik",
  "bebek", "bebeklik", "yetiskin", "eriskin", "birey", "hasta", "hastalik", "hastaligi", "hastalarda",
  "artis", "artisi", "artmis", "azalma", "azalmasi", "azalmis",
  "yetersizlik", "yetersizligi", "eksiklik", "eksikligi", "gucluk", "guclugu", "sorun", "sorunu",
  "risk", "riski", "etken", "etkeni", "faktor", "faktoru", "neden", "nedeni",
  "donem", "donemi", "epizod", "epizodu", "ozellik", "ozellikler", "ozellikleri",
  "belirleyici", "belirleyicisi", "durum", "durumu", "yan", "etki", "etkisi", "etkileri",
  "izlem", "izlemi", "takip", "kontrol", "tarama", "taramasi", "inceleme", "analiz",
  "psikiyatrik", "psikiyatri", "klinik", "tibbi", "tip", "tur", "turu", "sekil", "sekli",
  "sure", "suresi", "baslangic", "baslangicli", "yonetim", "yonetimi", "mudahale", "mudahalesi",
  "yaklasim", "yaklasimi", "ilke", "ilkesi", "kural", "kurali", "bulgu", "bulgusu", "kume", "kumesi",
  "varligi", "yoklugu", "once", "oncesi", "sonra", "sonrasi", "fazla", "uzun", "kisa",
  "yuksek", "dusuk", "agir", "hafif", "orta", "temel", "birinci", "ikinci", "basamak",
  "kucuk", "buyuk", "yeni", "eski", "genel", "ozel", "sik", "nadir",
  "calisma", "calismasi", "calismalar", "arastirma", "arastirmasi", "deneme", "denemesi",
  "model", "modeli", "modelleri", "program", "programi", "egitim", "egitimi", "kuram", "kurami",
  "hipotez", "hipotezi", "etkili", "etkin", "etkinlik", "etkinligi", "ustun", "ustunlugu",
  "onay", "onayli", "standart", "altin", "secenek", "secenegi", "kullanimi", "kullanim",
  "muayene", "muayenesi", "olcum", "olcumu", "tetkik", "tetkiki", "yontem", "yontemi",
  "surec", "sureci", "derece", "derecesi", "duzey", "duzeyi", "oran", "orani", "kayip", "kaybi",
  "onerilir", "onerilmez",
  "disorder", "syndrome", "symptom", "symptoms", "treatment", "therapy", "scale",
  "score", "child", "children", "adolescent", "pediatric", "clinical", "criteria",
]);

// Curated 3-letter Turkish clinical roots & acronyms allowed to match inflections / standalone
const SHORT_TURKISH_ROOTS = new Set([
  "yas", "gun", "tik", "dil", "goz", "kan", "kas", "ses", "doz", "gen", "kod", "sac", "boy", "kiz", "kuc",
  "cyp", "tsh", "ekg", "eeg", "mrg", "ekt", "bdt", "dbt", "fbt", "okb", "osb", "yab", "nms", "dup",
  "cos", "chr", "lai", "vki", "bmi", "odd", "ocd", "asd", "gad", "sld", "cbt", "ect", "rem",
  "nac", "cim", "bep", "ram", "tck", "tmk", "pdi", "cdi", "nnt", "nnh", "ppv", "npv", "wmi", "psi",
  "vci", "aai", "abc", "cpp", "ipt", "pmt", "mbc", "dmn", "cen", "acc", "ofc", "ltp", "ltd", "pnn",
  "prs", "cnv", "cma", "wes", "otc", "pku", "jme", "tle", "rls", "bdd", "hrt", "pgd", "ied", "igd",
  "dcd", "rad", "cfi", "piy", "pfa", "bos", "dka", "anc", "mns", "oks", "sle", "peg", "pth", "crp",
]);

const UNIT_WORDS = new Set([
  "yas", "yasinda", "yasindan", "yasina", "yasi", "yaslari",
  "gun", "gundur", "gunluk", "hafta", "haftalik", "ay", "aylik", "aydan",
  "yil", "yillik", "yilda", "saat", "saatten", "dakika",
  "belirti", "olcut", "kume", "ortam", "donem", "kez", "gece", "puan", "kat",
  "age", "day", "days", "week", "weeks", "month", "months", "year", "years", "hour", "hours",
]);

const NUMBER_WORD_MAP = {
  sifir: "0", bir: "1", tek: "1", iki: "2", uc: "3", dort: "4", bes: "5",
  alti: "6", yedi: "7", sekiz: "8", dokuz: "9", on: "10",
  onbir: "11", oniki: "12", onuc: "13", ondort: "14", onbes: "15",
  onalti: "16", onyedi: "17", onsekiz: "18", yirmi: "20", otuz: "30",
  kirk: "40", elli: "50", altmis: "60", yetmis: "70", seksen: "80", doksan: "90", yuz: "100",
  one: "1", two: "2", three: "3", four: "4", five: "5",
  six: "6", seven: "7", eight: "8", nine: "9", ten: "10", twelve: "12", eighteen: "18",
};

// Bidirectional clinical & student-colloquial Turkish/English synonym groups
const CLINICAL_SYNONYM_GROUPS = [
  ["kaygi", "anksiyete", "endise", "korku", "anxiety"],
  ["depresif", "cokkun", "cokkunluk", "depresyon", "mutsuzluk", "huzun", "depression"],
  ["irritabl", "irritabilite", "sinirlilik", "sinirli", "huzursuzluk", "hircinlik", "hircin", "ofke", "ofkeli", "irritable", "irritability"],
  ["psikoz", "psikotik", "psychosis", "psychotic"],
  ["sanri", "sanrilar", "sanrili", "hezeyan", "hezeyanlar", "deluzyon", "delusion", "delusions"],
  ["varsani", "varsanilar", "halusinasyon", "halusinasyonlar", "hallucination", "hallucinations"],
  ["obsesyon", "obsesyonlar", "takinti", "takintilar", "obsession", "obsessions"],
  ["kompulsiyon", "kompulsiyonlar", "zorlanti", "zorlantilar", "rituel", "ritueller", "compulsion", "compulsions"],
  ["insomni", "insomnia", "uykusuzluk", "uyuyamama"],
  ["hipersomni", "hypersomnia", "uyuklama", "somnolans", "letarji"],
  ["anhedoni", "anhedonia", "zevk", "keyif", "ilgisizlik"],
  ["hiperaktivite", "hareketlilik", "asiri", "hyperactivity"],
  ["durtusellik", "durtusel", "impulsivite", "impulsif", "impulsivity"],
  ["dikkatsizlik", "dalgınlık", "dalginlik", "odaklanma", "konsantrasyon", "inattention"],
  ["bdt", "cbt"],
  ["dbt", "ddt", "diyalektik"],
  ["fbt", "maudsley"],
  ["ssri", "ssgi"],
  ["dehb", "adhd"],
  ["osb", "asd", "otizm", "otistik", "autism"],
  ["okb", "ocd"],
  ["tssb", "ptsd"],
  ["yab", "gad"],
  ["kokgb", "odd"],
  ["yddb", "dmdd"],
  ["oob", "sld"],
  ["zy", "id"],
  ["ekt", "ect", "elektrokonvulsif"],
  ["vki", "bmi"],
  ["duygudurum", "mood", "mizac", "duygulanım", "duygulanim"],
  ["intihar", "suisid", "suisidal", "ozkiyim", "suicide", "suicidal"],
  ["nssi", "iaokzv"],
  ["esrar", "kannabis", "cannabis", "marihuana", "thc"],
  ["tutun", "nikotin", "sigara", "nicotine"],
  ["alkol", "alcohol"],
  ["grandiyoz", "grandiyozite", "buyukluk", "grandiosity"],
  ["ofori", "oforik", "taskin", "taskinlik", "kabarmis", "elasyon", "euphoria", "expansive"],
  ["katatoni", "katatonik", "catatonia", "catatonic"],
  ["stereotipi", "stereotipik", "tekrarlayici", "stereotyped"],
  ["ekolali", "echolalia"],
  ["enurezis", "enuresis", "islatma"],
  ["enkoprezis", "encopresis", "kacirma"],
  ["disleksi", "dyslexia", "okuma"],
  ["diskalkuli", "dyscalculia", "matematik"],
  ["disgrafi", "dysgraphia", "yazma"],
  ["dispraksi", "dcd", "sakarlik"],
  ["anoreksiya", "anorexia"],
  ["bulimia", "bulimiya"],
  ["kabus", "karabasan", "nightmare", "nightmares"],
  ["uyurgezerlik", "somnambulizm", "sleepwalking"],
  ["deliryum", "delirium", "konfuzyon"],
  ["travma", "travmatik", "orselenme", "trauma"],
  ["baglanma", "attachment"],
  ["stigma", "damgalanma", "damgalama"],
  ["relaps", "yineleme", "nuks", "relapse"],
  ["komorbidite", "komorbid", "estani", "comorbidity"],
  ["prevalans", "yayginlik", "prevalence"],
  ["genetik", "kalitim", "kalitsal", "kalitilabilirlik", "heritabilite", "genetic", "heritability"],
  ["konusma", "konuskanlik", "konusamama", "konusmama", "mutizm", "suskunluk", "speech", "talkative"],
  ["distoni", "distonik", "kasılma", "kasilma", "spazm", "dystonia"],
  ["akatizi", "akathisia"],
  ["uyarici", "stimulan", "stimulant", "stimulants"],
  ["tremor", "titreme"],
  ["bradikardi", "nabiz"],
  ["tasikardi", "carpinti"],
  ["hipertermi", "ates"],
  ["hipotermi", "usume"],
  ["amenore", "adet", "regl", "menstruasyon"],
  ["galaktore", "prolaktin", "hiperprolaktinemi"],
  ["agranulositoz", "notropeni", "notrofil", "anc", "mns"],
  ["amnezi", "unutkanlik", "hafiza", "bellek"],
  ["ebeveyn", "anne", "baba", "bakimveren"],
  ["gebelik", "hamilelik", "fetal", "teratojen", "teratojenisite"],
  ["emzirme", "laktasyon"],
  ["hepatotoksisite", "karaciger"],
  ["nefrotoksisite", "bobrek"],
  ["zorbalik", "bullying"],
  ["zehirlenme", "zehirlenmesi", "intoksikasyon", "toksisite", "asiri"],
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

function collapseRepeats(str) {
  return str.replace(/(.)\1+/g, "$1");
}

// Lightweight Turkish agglutinative & verb-negation stemmer for forgiving clinical matching
const TR_SUFFIXES = [
  "amamasi", "ememesi", "amamalar", "ememeler", "amama", "ememe",
  "mamasi", "memesi", "mama", "meme",
  "abilmesi", "ebilmesi", "abilme", "ebilme", "abilir", "ebilir",
  "sizligi", "suzlugu", "sizlik", "suzluk",
  "liklari", "lukleri", "liklar", "lukler",
  "malari", "meleri", "masi", "mesi", "mak", "mek",
  "lari", "leri", "lar", "ler",
  "ligi", "lugu", "lik", "luk",
  "ndan", "nden", "dan", "den", "tan", "ten",
  "nin", "nun", "nda", "nde", "ina", "ine", "ini", "unu",
  "dir", "tir", "dur", "tur",
  "iyor", "masi", "mesi", "mis", "mus",
  "siz", "suz", "sal", "sel",
  "ya", "ye", "yi", "yu", "da", "de", "ta", "te", "in", "un", "si", "su", "ci", "cu", "li", "lu", "ma", "me", "i", "u", "a", "e",
];

const CONSONANT_UNSOFTEN = { b: "p", c: "c", d: "t", g: "k" };
const STEM_CACHE = new Map();

export function stemTurkish(tok) {
  if (!tok || tok.length <= 4 || /^\d+$/.test(tok)) return tok;
  const cached = STEM_CACHE.get(tok);
  if (cached !== undefined) return cached;
  let s = tok;
  for (let pass = 0; pass < 2; pass++) {
    let changed = false;
    for (const suf of TR_SUFFIXES) {
      if (s.length - suf.length >= 4 && s.endsWith(suf)) {
        s = s.slice(0, -suf.length);
        changed = true;
        break;
      }
    }
    if (!changed) break;
  }
  const last = s[s.length - 1];
  if (CONSONANT_UNSOFTEN[last] && s.length >= 4) {
    if (last === "b" || last === "g") {
      s = s.slice(0, -1) + CONSONANT_UNSOFTEN[last];
    }
  }
  STEM_CACHE.set(tok, s);
  return s;
}

function tokenize(normStr) {
  if (!normStr) return [];
  const raw = normStr.split(" ").filter((t) => t.length > 0);
  const merged = [];
  for (let i = 0; i < raw.length; i++) {
    const cur = raw[i];
    const next = raw[i + 1];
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
      continue;
    }
    if (!STOPWORDS.has(mapped)) {
      merged.push(mapped);
    }
  }
  return merged;
}

// Zero-allocation Damerau-Levenshtein (Optimal String Alignment): adjacent transposition ("klzoapin") = 1 edit!
let DL_BUF0 = new Int16Array(128);
let DL_BUF1 = new Int16Array(128);
let DL_BUF2 = new Int16Array(128);

export function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (Math.abs(m - n) > 4) return Math.abs(m - n);

  if (n + 1 > DL_BUF0.length) {
    const sz = n + 32;
    DL_BUF0 = new Int16Array(sz);
    DL_BUF1 = new Int16Array(sz);
    DL_BUF2 = new Int16Array(sz);
  }

  let prev2 = DL_BUF0;
  let prev = DL_BUF1;
  let curr = DL_BUF2;
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    const caPrev = i > 1 ? a.charCodeAt(i - 2) : -1;
    for (let j = 1; j <= n; j++) {
      const cb = b.charCodeAt(j - 1);
      const cost = ca === cb ? 0 : 1;
      let val = prev[j] + 1;
      const ins = curr[j - 1] + 1;
      if (ins < val) val = ins;
      const sub = prev[j - 1] + cost;
      if (sub < val) val = sub;
      if (i > 1 && j > 1 && ca === b.charCodeAt(j - 2) && caPrev === cb) {
        const tr = prev2[j - 2] + 1;
        if (tr < val) val = tr;
      }
      curr[j] = val;
    }
    const tmp = prev2;
    prev2 = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
}

function sameSynonymGroup(a, b) {
  const ga = SYNONYM_GROUP_BY_TOKEN.get(a) ?? SYNONYM_GROUP_BY_TOKEN.get(stemTurkish(a));
  if (ga === undefined) return false;
  const gb = SYNONYM_GROUP_BY_TOKEN.get(b) ?? SYNONYM_GROUP_BY_TOKEN.get(stemTurkish(b));
  return ga === gb;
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

const SHARED_MED_PREFIXES = [
  "psiko", "noro", "hiper", "hipo", "anti", "oto", "kardiyo", "ensefalo", "farmako", "immuno", "sosyo", "biyo",
];

function onlySharesMedicalPrefix(a, b, commonLen) {
  for (const p of SHARED_MED_PREFIXES) {
    if (a.startsWith(p) && b.startsWith(p) && commonLen <= p.length + 1) {
      return true;
    }
  }
  return false;
}

function sameUnitStem(a, b) {
  const ga = UNIT_GROUP_BY_TOKEN.get(a);
  if (ga === undefined) return false;
  return ga === UNIT_GROUP_BY_TOKEN.get(b);
}

function tokenSimilar(uTok, cTok, flexible = true, generous = false) {
  if (uTok === cTok) return 1.0;
  if (sameUnitStem(uTok, cTok)) return 0.96;
  if (sameSynonymGroup(uTok, cTok)) return 0.95;

  const isDigitsU = /^\d+$/.test(uTok);
  const isDigitsC = /^\d+$/.test(cTok);
  if (isDigitsU || isDigitsC) return 0;

  const minLen = Math.min(uTok.length, cTok.length);
  const maxLen = Math.max(uTok.length, cTok.length);

  // Collapsed repeat check ("yaklsssa" == "yaklasa", "klozzapin" == "klozapin")
  if (flexible && minLen >= 4 && collapseRepeats(uTok) === collapseRepeats(cTok)) {
    return 0.94;
  }

  // Curated 3-letter Turkish clinical roots with inflections ("yas" <-> "yasindan", "goz" <-> "gozde")
  if (flexible && minLen === 3) {
    if (SHORT_TURKISH_ROOTS.has(uTok) && cTok.startsWith(uTok)) return 0.92;
    if (SHORT_TURKISH_ROOTS.has(cTok) && uTok.startsWith(cTok)) return 0.92;
  }

  // Turkish stem equality ("konusmama" <-> "konusamamasi", "zehirlenme" <-> "zehirlenmesi", "kalp" <-> "kalbi")
  if (flexible && minLen >= 4) {
    const su = stemTurkish(uTok);
    const sc = stemTurkish(cTok);
    if (su.length >= 4 && su === sc) {
      return 0.92;
    }
    if (generous && su.length >= 4 && sc.length >= 4 && (su.startsWith(sc) || sc.startsWith(su))) {
      return 0.89;
    }
  }

  // Flexible clinical prefix & Turkish agglutinative suffix matching
  if (flexible && minLen >= 4) {
    if (cTok.startsWith(uTok)) {
      if (uTok.length >= 6) return 0.93;
      if (uTok.length === 5) return 0.91;
      if (uTok.length === 4 && (generous ? maxLen <= 15 : maxLen <= 12)) return 0.88;
    }
    if (uTok.startsWith(cTok)) {
      if (cTok.length >= 4 && maxLen <= 14) return 0.92;
      if (cTok.length >= 5) return 0.92;
    }
  } else if (minLen >= 5 && (cTok.startsWith(uTok) || uTok.startsWith(cTok))) {
    if (minLen / maxLen >= 0.62) return 0.94;
  }

  // Common stem overlap for Turkish endings / derivational forms (excluding generic medical prefixes like psiko-/hiper-/hipo-)
  const stemFloor = generous ? 4 : flexible ? 5 : 6;
  if (minLen >= stemFloor) {
    let common = 0;
    while (common < minLen && uTok[common] === cTok[common]) common++;
    const ratioFloor = generous ? 0.54 : flexible ? 0.58 : 0.65;
    if (common >= stemFloor && common / maxLen >= ratioFloor && !onlySharesMedicalPrefix(uTok, cTok, common)) {
      return common >= 5 ? 0.89 : 0.85;
    }
  }

  // Damerau-Levenshtein typo tolerance (transpositions, missing/extra letters)
  if (minLen >= (flexible ? 4 : 5)) {
    const dist = levenshtein(uTok, cTok);
    const maxAllowed = generous
      ? minLen >= 9
        ? 3
        : minLen >= 6
        ? 2
        : 1
      : minLen >= 8
      ? 2
      : 1;
    if (dist <= maxAllowed) {
      if (minLen === 4 && dist === 1 && uTok[0] !== cTok[0] && uTok[1] !== cTok[0]) return 0;
      return Math.max(0.79, 0.92 - dist * 0.05);
    }
    // Also check typo distance on Turkish stems ("metilfendatlar" <-> "metilfenidat")
    if (generous && minLen >= 5) {
      const su = stemTurkish(uTok);
      const sc = stemTurkish(cTok);
      const sMin = Math.min(su.length, sc.length);
      if (sMin >= 5) {
        const sDist = levenshtein(su, sc);
        if (sDist <= (sMin >= 8 ? 2 : 1)) {
          return 0.84;
        }
      }
    }
  }
  return 0;
}

const QUOTE_STOPWORDS = new Set([
  ...STOPWORDS,
  ...STRUCTURAL_WORDS,
  ...CONVERSATIONAL_FILLERS,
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
  "bulunmustur", "izlenir", "gerektirir", "azaltir", "artirir", "olmaksizin",
]);

function addDurationEquivalents(rawSet, text) {
  const n = normalizeText(text);
  const toks = tokenize(n).join(" ");
  if (/\b7 gun\b/.test(toks) || /\b7 ardisik gun\b/.test(toks)) rawSet.add("1 hafta");
  if (/\b1 hafta\b/.test(toks)) rawSet.add("7 gun");
  if (/\b14 gun\b/.test(toks)) rawSet.add("2 hafta");
  if (/\b2 hafta\b/.test(toks)) rawSet.add("14 gun");
  if (/\b4 hafta\b/.test(toks)) rawSet.add("1 ay");
  if (/\b1 ay\b/.test(toks)) rawSet.add("4 hafta");
  if (/\b6 ay\b/.test(toks)) rawSet.add("yarim yil");
  if (/\b12 ay\b/.test(toks)) rawSet.add("1 yil");
  if (/\b1 yil\b/.test(toks)) rawSet.add("12 ay");
  if (/\b24 ay\b/.test(toks)) rawSet.add("2 yas");
  if (/\b36 ay\b/.test(toks)) rawSet.add("3 yas");
  if (/\buyku teroru\b/.test(toks)) {
    rawSet.add("gece teroru");
    rawSet.add("pavor nocturnus");
  }
  if (/\bdikkatsizlik\b/.test(toks)) rawSet.add("dikkat daginikligi");
  if (/\btrikotillomani\b/.test(toks)) rawSet.add("sac yolma");
  if (/\bekskoriyasyon\b/.test(toks)) rawSet.add("deri yolma");
  if (/\bruminasyon\b/.test(toks)) rawSet.add("gevis getirme");
  if (/\benurezis\b/.test(toks)) {
    rawSet.add("gece isemesi");
    rawSet.add("alt islatma");
  }
  if (/\benkoprezis\b/.test(toks)) rawSet.add("kaka kacirma");
  if (/\byabanci durum\b/.test(toks)) rawSet.add("yabanci ortam");
  if (/\byabanci ortam\b/.test(toks)) rawSet.add("yabanci durum");
  if (/\bbakima veren odakli yapay\b/.test(toks) || /\bfdia\b/.test(toks)) rawSet.add("munchausen");
  if (/\bguvenlik plani\b/.test(toks)) rawSet.add("safety plan");
  if (/\bmotivasyonel gorusme\b/.test(toks)) rawSet.add("motivational interviewing");
  if (/\bsinirda kisilik\b/.test(toks) || /\bkbkb\b/.test(toks)) rawSet.add("borderline");
  if (/\bsecici konusmazlik\b/.test(toks)) rawSet.add("selektif mutizm");
  if (/\bgelisimsel koordinasyon\b/.test(toks)) rawSet.add("dispraksi");
  if (/\bbeden algisi\b/.test(toks) || /\bbeden dismorfik\b/.test(toks)) rawSet.add("bdd");
  if (/\boral kontraseptif\b/.test(toks) || /\bkontrasepsiyon\b/.test(toks)) rawSet.add("dogum kontrol hapi");
  if (/\bdogum kontrol\b/.test(toks)) rawSet.add("oral kontraseptif");
}

export function extractCandidates(item) {
  const rawSet = new Set();
  const addPhrase = (p) => {
    const t = (p || "").trim();
    if (!t) return;
    rawSet.add(t);
    addDurationEquivalents(rawSet, t);

    // Extract head before ':' or '—' so long clinical cards have crisp head anchors
    if (/[:—–]/.test(t)) {
      const head = t.split(/[:—–]/)[0].trim();
      if (head.length >= 2) {
        rawSet.add(head);
        addDurationEquivalents(rawSet, head);
      }
    }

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
    if (t.includes("/")) {
      for (const part of t.split("/")) {
        const pt = part.trim();
        if (pt.length >= 2 && pt.split(/\s+/).length <= 5) {
          rawSet.add(pt);
        }
      }
    }
    if (/\bveya\b/i.test(t) && t.split(/\s+/).length <= 8) {
      for (const part of t.split(/\bveya\b/i)) {
        const pt = part.trim();
        if (pt.length >= 3 && pt.split(/\s+/).length <= 4) {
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
  const g = SYNONYM_GROUP_BY_TOKEN.get(tok) ?? SYNONYM_GROUP_BY_TOKEN.get(stemTurkish(tok));
  if (g !== undefined) return `syn:${g}`;
  const st = stemTurkish(tok);
  return st.length >= 5 ? st.slice(0, 5) : st;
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
      (t) =>
        !/^\d+$/.test(t) &&
        !QUOTE_STOPWORDS.has(t) &&
        (t.length >= 4 || SHORT_TURKISH_ROOTS.has(t))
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

  const boardTokenFreq = new Map();
  for (const e of entries) {
    for (const k of e.conceptKeys) {
      boardTokenFreq.set(k, (boardTokenFreq.get(k) || 0) + 1);
    }
  }
  for (const e of entries) {
    e.boardTokenFreq = boardTokenFreq;
    e.quoteTokens = e.rawQuoteTokens.filter((qt) => {
      for (const other of entries) {
        if (other === e) continue;
        for (const pt of other.primaryTokens) {
          if (tokenSimilar(qt, pt, false, false) >= 0.88) return false;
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
        if (tokenSimilar(ut, ct, true, false) >= 0.89) {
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

function scoreAgainstCandidate(uNorm, uCompact, uTokens, cand, entry, flexible, generous, singleTokHits = 1) {
  if (!uNorm || !cand.norm) return 0;

  // 1. Exact normalized or compact match
  if (uNorm === cand.norm || (uCompact.length >= 2 && uCompact === cand.compact)) {
    return 1.0;
  }

  // 2. Full-string typo match
  const maxLen = Math.max(uNorm.length, cand.norm.length);
  const minLen = Math.min(uNorm.length, cand.norm.length);
  if (minLen >= 4) {
    const dist = levenshtein(uNorm, cand.norm);
    const allowed = generous
      ? maxLen >= 14
        ? 4
        : maxLen >= 8
        ? 2
        : 1
      : maxLen >= 15
      ? 3
      : maxLen >= 9
      ? 2
      : 1;
    if (dist <= allowed && minLen / maxLen >= (generous ? 0.66 : 0.72)) {
      if (!STRUCTURAL_WORDS.has(uNorm) && !STRUCTURAL_WORDS.has(cand.norm)) {
        return 0.96 - dist * 0.03;
      }
    }
  }

  if (uTokens.length === 0 || cand.tokens.length === 0) return 0;

  // 3. Single-token input
  if (uTokens.length === 1) {
    const ut = uTokens[0];
    if (STRUCTURAL_WORDS.has(ut) || CONVERSATIONAL_FILLERS.has(ut)) return 0;

    if (cand.tokens.length === 1) {
      const sim = tokenSimilar(ut, cand.tokens[0], flexible, generous);
      if (flexible && sim < 1.0 && sim >= 0.78 && singleTokHits >= 3) {
        return 0.62;
      }
      return sim;
    }

    if (/^\d+$/.test(ut) || ut.length < 3) return 0;

    if (flexible) {
      let best = 0;
      let matchedCandTok = null;
      for (const ct of cand.tokens) {
        if (STRUCTURAL_WORDS.has(ct)) continue;
        const sim = tokenSimilar(ut, ct, true, generous);
        if (sim > best) {
          best = sim;
          matchedCandTok = ct;
        }
      }
      if (best >= (generous ? 0.8 : 0.85) && matchedCandTok) {
        const df = Math.max(singleTokHits, getBoardDocFreq(ut, entry));
        const isShortAcronym = ut.length === 3 && SHORT_TURKISH_ROOTS.has(ut);
        if (ut.length === 3 && !isShortAcronym) {
          if (best < 1.0 || df > 2) return 0;
        }
        if (df === 1) {
          return best * 0.9 + Math.min(0.08, 0.08 / cand.tokens.length);
        }
        if (df === 2) {
          return (cand.tokens.length <= 3 ? 0.85 : 0.81) * best + 0.04;
        }
        // Even if df >= 3 on fuzzy stem, an exact/synonym match (>=0.94) on a focused 2-3 word card still stands out
        if (best >= 0.95 && cand.tokens.length <= 2 && singleTokHits <= 2) {
          return 0.84;
        }
        return 0.61 * best;
      }
      if (best >= 0.75) return 0.62;
      return 0;
    }

    // Strict mode fallback
    if (ut.length >= 6 && cand.tokens.length <= 4) {
      let best = 0;
      for (const ct of cand.tokens) {
        if (STRUCTURAL_WORDS.has(ct)) continue;
        best = Math.max(best, tokenSimilar(ut, ct, false, false));
      }
      if (best >= 0.9) return cand.tokens.length <= 2 ? 0.84 : 0.79;
      if (best >= 0.8) return 0.65;
    }
    return 0;
  }

  // 4. Multi-token clinical phrase matching (noise-tolerant on conversational fillers!)
  const coreUserTokens = generous
    ? uTokens.filter((t) => !CONVERSATIONAL_FILLERS.has(t))
    : uTokens;
  const activeTokens = coreUserTokens.length > 0 ? coreUserTokens : uTokens;

  let matchedUser = 0;
  let distinctiveMatches = 0;
  let bestDistinctiveSim = 0;
  let rarestDistinctiveDf = 99;
  const matchedCandIndices = new Set();
  const matchedUserTokens = [];
  let sumSim = 0;

  for (const ut of activeTokens) {
    let bestSim = 0;
    let bestIdx = -1;
    for (let j = 0; j < cand.tokens.length; j++) {
      const sim = tokenSimilar(ut, cand.tokens[j], flexible, generous);
      if (sim > bestSim) {
        bestSim = sim;
        bestIdx = j;
      }
    }
    if (bestSim >= (generous ? 0.78 : flexible ? 0.8 : 0.82)) {
      matchedUser++;
      sumSim += bestSim;
      matchedUserTokens.push(ut);
      if (bestIdx >= 0) {
        matchedCandIndices.add(bestIdx);
        const cTok = cand.tokens[bestIdx];
        if (!STRUCTURAL_WORDS.has(cTok) && !CONVERSATIONAL_FILLERS.has(cTok) && !/^\d+$/.test(cTok)) {
          distinctiveMatches++;
          if (bestSim > bestDistinctiveSim) bestDistinctiveSim = bestSim;
          rarestDistinctiveDf = Math.min(rarestDistinctiveDf, getBoardDocFreq(cTok, entry));
        }
      }
    }
  }

  if (matchedUser === 0) return 0;

  const userPrecision = matchedUser / activeTokens.length;
  const candRecall = matchedCandIndices.size / cand.tokens.length;
  const avgSim = sumSim / matchedUser;

  const isNumUnit = hasNumberUnitPair(matchedUserTokens);
  const hasDistinctiveMatch = isNumUnit || distinctiveMatches >= 1;

  if (!hasDistinctiveMatch && candRecall < 0.95) {
    return Math.min(0.45, userPrecision * candRecall);
  }

  // Strong full/high-coverage match
  if (userPrecision >= 0.75 && candRecall >= 0.6) {
    return Math.min(0.96, (0.5 * userPrecision + 0.5 * candRecall) * avgSim + 0.14);
  }

  // Flexible / Generous concise clinical phrase match (works even on 12-word canonical cards!)
  if (flexible) {
    if (userPrecision >= 0.85 && matchedUser >= 2 && hasDistinctiveMatch) {
      return Math.min(0.94, (0.83 + 0.11 * candRecall) * avgSim);
    }
    // Generous: 2+ matched tokens even when candRecall is low on long cards or 1 conversational word missed
    if (generous && matchedUser >= 2 && (distinctiveMatches >= 2 || isNumUnit) && userPrecision >= 0.5) {
      return Math.min(0.9, (0.81 + 0.1 * userPrecision) * avgSim);
    }
    if (generous && matchedUser >= 2 && hasDistinctiveMatch && userPrecision >= 0.66) {
      return Math.min(0.87, (0.79 + 0.1 * candRecall) * avgSim);
    }
    if (userPrecision >= 0.65 && matchedUser >= 2 && hasDistinctiveMatch && candRecall >= 0.3) {
      return Math.min(0.88, (0.79 + 0.1 * candRecall) * avgSim);
    }
    // Generous single-anchor rescue inside multi-word student phrase ("kayser halkası gözde", "parasetamol karaciğer hasarı")
    if (
      generous &&
      distinctiveMatches >= 1 &&
      bestDistinctiveSim >= 0.85 &&
      rarestDistinctiveDf === 1 &&
      activeTokens.length <= 5
    ) {
      return 0.76 * bestDistinctiveSim + 0.08;
    }
  }

  if (matchedUser >= 2 && userPrecision >= 0.8 && candRecall >= 0.5) {
    return 0.82 * avgSim;
  }
  if (hasDistinctiveMatch && userPrecision >= (generous ? 0.45 : 0.55) && (candRecall >= 0.25 || matchedUser >= 1)) {
    return 0.64 * avgSim;
  }
  return 0;
}

export function matchAnswer(rawInput, preparedItems, foundSet, options = {}) {
  const mode = options.mode || (options.flexible === false ? "strict" : "generous");
  const flexible = mode !== "strict" && options.flexible !== false;
  const generous = mode === "generous" && flexible;

  const uNorm = normalizeText(rawInput);
  if (!uNorm || uNorm.length < 2) {
    return { status: "empty" };
  }
  const uCompact = uNorm.replace(/\s+/g, "");
  const uTokens = tokenize(uNorm);
  if (uTokens.length === 0) {
    return { status: "miss" };
  }

  // Guard: a single structural/conversational filler word alone ("bozukluk", "tedavi", "çocuk", "önerilir") never matches
  if (
    uTokens.length === 1 &&
    (STRUCTURAL_WORDS.has(uTokens[0]) || CONVERSATIONAL_FILLERS.has(uTokens[0]) || /^\d+$/.test(uTokens[0]))
  ) {
    return { status: "miss" };
  }

  const singleTokHits =
    flexible && uTokens.length === 1 && uTokens[0].length >= 3 && !STRUCTURAL_WORDS.has(uTokens[0])
      ? countSingleTokenBoardHits(uTokens[0], preparedItems, generous)
      : 1;

  let bestUnfound = { score: 0, item: null };
  let secondUnfoundScore = 0;
  let bestFound = { score: 0, item: null };
  const closeUnfoundItems = [];

  for (const entry of preparedItems) {
    let itemBest = 0;
    for (const cand of entry.candidates) {
      const s = scoreAgainstCandidate(uNorm, uCompact, uTokens, cand, entry, flexible, generous, singleTokHits);
      if (s > itemBest) itemBest = s;
      if (itemBest === 1.0) break;
    }
    if (itemBest > 0) {
      if (foundSet.has(entry.item.id)) {
        if (itemBest > bestFound.score) {
          bestFound = { score: itemBest, item: entry.item };
        }
      } else {
        if (itemBest >= 0.54) {
          closeUnfoundItems.push({ item: entry.item, score: itemBest });
        }
        if (itemBest > bestUnfound.score) {
          secondUnfoundScore = bestUnfound.score;
          bestUnfound = { score: itemBest, item: entry.item };
        } else if (itemBest > secondUnfoundScore) {
          secondUnfoundScore = itemBest;
        }
      }
    }
  }

  if (bestFound.score >= 0.94 && bestUnfound.score < 0.9) {
    return { status: "already", item: bestFound.item, score: bestFound.score };
  }
  if (bestUnfound.score >= 0.78) {
    return { status: "match", item: bestUnfound.item, score: bestUnfound.score };
  }
  if (bestFound.score >= 0.78 && bestUnfound.score < 0.72) {
    return { status: "already", item: bestFound.item, score: bestFound.score };
  }

  // Hoşgörülü Yakın Kabul ("cevaba yaklaşsa bile yeter"):
  // If an unfound card is a clear, unambiguous close winner (not competing with an already-found card), accept it!
  if (
    generous &&
    bestUnfound.score >= 0.56 &&
    bestFound.score < 0.75 &&
    (closeUnfoundItems.length === 1 || bestUnfound.score - secondUnfoundScore >= 0.09)
  ) {
    return {
      status: "match",
      item: bestUnfound.item,
      score: bestUnfound.score,
      matchedVia: "close",
    };
  }

  // Secondary Tier: Board-unique clinical pearl / descriptive concept in item.alinti
  if (flexible && preparedItems.length >= 1) {
    const clinTokens = uTokens.filter(
      (t) =>
        !/^\d+$/.test(t) &&
        !QUOTE_STOPWORDS.has(t) &&
        (t.length >= 4 || SHORT_TURKISH_ROOTS.has(t))
    );
    if (clinTokens.length >= 1) {
      const scoredQuoteHits = [];
      for (const entry of preparedItems) {
        const pool = [...entry.primaryTokens, ...entry.quoteTokens];
        let matched = 0;
        let simSum = 0;
        for (const ut of clinTokens) {
          let bestTokSim = 0;
          for (const pt of pool) {
            const s = tokenSimilar(ut, pt, true, generous);
            if (s > bestTokSim) bestTokSim = s;
          }
          if (bestTokSim >= (generous ? 0.84 : 0.88)) {
            matched++;
            simSum += bestTokSim;
          }
        }
        const needed =
          generous && clinTokens.length >= 3 ? Math.ceil(clinTokens.length * 0.66) : clinTokens.length;
        if (matched >= needed) {
          scoredQuoteHits.push({
            item: entry.item,
            matched,
            avgSim: simSum / matched,
            isFound: foundSet.has(entry.item.id),
          });
        }
      }

      scoredQuoteHits.sort((a, b) => b.matched - a.matched || b.avgSim - a.avgSim);

      if (scoredQuoteHits.length === 1) {
        const target = scoredQuoteHits[0];
        if (target.isFound) {
          return { status: "already", item: target.item, score: 0.8 };
        }
        return { status: "match", item: target.item, score: 0.8, matchedVia: "concept" };
      }
      if (
        generous &&
        scoredQuoteHits.length >= 2 &&
        scoredQuoteHits[0].matched > scoredQuoteHits[1].matched &&
        !scoredQuoteHits[0].isFound
      ) {
        return { status: "match", item: scoredQuoteHits[0].item, score: 0.79, matchedVia: "concept" };
      }

      const unfoundQuoteHits = scoredQuoteHits.filter((x) => !x.isFound).map((x) => x.item);
      if (unfoundQuoteHits.length >= 2 && unfoundQuoteHits.length <= 5 && bestUnfound.score < 0.54) {
        return {
          status: "ambiguous",
          item: unfoundQuoteHits[0],
          items: unfoundQuoteHits,
          count: unfoundQuoteHits.length,
          score: 0.6,
        };
      }
    }
  }

  if (bestUnfound.score >= 0.54) {
    closeUnfoundItems.sort((a, b) => b.score - a.score);
    if (closeUnfoundItems.length >= 2) {
      return {
        status: "ambiguous",
        item: closeUnfoundItems[0].item,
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
      const r = matchAnswer(cand, preparedBoard, new Set(), { mode: "balanced" });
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
