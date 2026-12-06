import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  normalizeText,
  prepareBoardMatcher,
  matchAnswer,
  buildMaskedHint,
  buildSafeQuoteHint,
  getShortestKeywordHint,
  parseBatchInputs,
} from "../js/matcher.js";
import { computeNextSm2, getAcademicTitle, getLeechSrsIds } from "../js/srs.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, "..", "data", "questions.json");
const data = JSON.parse(fs.readFileSync(dataPath, "utf-8"));

console.log(`Loaded ${data.meta.boardCount} boards, ${data.meta.itemCount} items`);
assert.equal(data.meta.boardCount, 260);
assert.equal(data.meta.itemCount, 3776);
assert.equal(data.meta.topics.length, 24);

// 1. Turkish normalization tests
assert.equal(normalizeText("İntörn / ŞİDDETLİ ÖĞRENME (Çocuk)"), "intorn siddetli ogrenme cocuk");
assert.equal(normalizeText("BP-I"), "bp i");

// 2. Real clinical matching tests on bp-1
const bp1 = data.boards.find((b) => b.id === "bp-1");
const prepBp1 = prepareBoardMatcher(bp1.items);

const cases = [
  ["grandiyozite", "Büyüklük düşünceleri (grandiyozite)"],
  ["grandiozite", "Büyüklük düşünceleri (grandiyozite)"], // 1-char typo
  ["pressured speech", "Basınçlı ve aşırı konuşma"],
  ["basinclı konusma", "Basınçlı ve aşırı konuşma"],
  ["fikir ucusmasi", "Fikir uçuşması veya düşünce hızlanması"],
  ["flight of ideas", "Fikir uçuşması veya düşünce hızlanması"],
  ["BP-I", "Bipolar I bozukluğu"],
  ["bpi", "Bipolar I bozukluğu"],
  ["BD-NOS", "Bipolar bozukluk başka türlü adlandırılmış"],
  ["hizli dongulu", "Hızlı döngülü belirleyici"],
  ["siklotimik", "Siklotimik bozukluk"],
];

const found = new Set();
for (const [input, expectedYanit] of cases) {
  const res = matchAnswer(input, prepBp1, new Set());
  assert.equal(res.status, "match", `Expected match for "${input}", got ${res.status}`);
  assert.equal(
    res.item.yanit,
    expectedYanit,
    `For "${input}", expected "${expectedYanit}", got "${res.item.yanit}"`
  );
  found.add(res.item.id);
}

// Already found check
const already = matchAnswer("grandiyozite", prepBp1, found);
assert.equal(already.status, "already");

// Generic word must NOT falsely match
for (const bad of ["bozukluk", "belirti", "tedavi", "cocuk", "psikiyatrik", "alakasiz kelime"]) {
  const res = matchAnswer(bad, prepBp1, new Set());
  assert.notEqual(res.status, "match", `Generic/unrelated word "${bad}" should not auto-match!`);
}

// 3. Every single one of the 1,536 items must match its own canonical yanit
let selfMatchFailures = 0;
for (const b of data.boards) {
  const prep = prepareBoardMatcher(b.items);
  for (const it of b.items) {
    const res = matchAnswer(it.yanit, prep, new Set());
    if (res.status !== "match") {
      console.error(`Self-match failed for ${it.id}: ${it.yanit} -> ${res.status}`);
      selfMatchFailures++;
    }
  }
}
assert.equal(selfMatchFailures, 0, `${selfMatchFailures} items failed self-matching`);

// 3b. Smoke-check new modules (DEHB, Kaygi/OKB/Tik, Depresyon/Intihar)
const dehb8 = data.boards.find((b) => b.id === "dehb-8");
assert.ok(dehb8, "dehb-8 board must exist");
const prepDehb8 = prepareBoardMatcher(dehb8.items);
assert.equal(matchAnswer("metilfenidat", prepDehb8, new Set()).status, "match");
assert.equal(matchAnswer("atomoksetin", prepDehb8, new Set()).status, "match");

const kaygi7 = data.boards.find((b) => b.id === "kaygi-7");
assert.ok(kaygi7, "kaygi-7 board must exist");
const prepKaygi7 = prepareBoardMatcher(kaygi7.items);
assert.equal(matchAnswer("ERP", prepKaygi7, new Set()).status, "match");

const dep8 = data.boards.find((b) => b.id === "dep-8");
assert.ok(dep8, "dep-8 board must exist");
const prepDep8 = prepareBoardMatcher(dep8.items);
assert.equal(matchAnswer("fluoksetin", prepDep8, new Set()).status, "match");

// 3c. Smoke-check all 5 v4.0 + 4 v5.0 modules (Psikoz, Travma, Yeme, Davranim, Uyku/KL, Gelisim, Psikofarma, Etik/Adli, Terapi/EBM)
for (const [bid, query] of [
  ["psikoz-8", "klozapin"],
  ["travma-7", "TF-CBT"],
  ["yeme-7", "FBT"],
  ["davranim-6", "CRAFFT"],
  ["kl_uyku-8", "siproheptadin"],
  ["gelisim-1", "sosyal gülümseme"],
  ["gelisim-4", "yabancı ortam"],
  ["gelisim-5", "DC:0-5"],
  ["psikofarma-6", "Hunter"],
  ["psikofarma-8", "NAC"],
  ["psikofarma-8", "sodyum bikarbonat"],
  ["psikofarma-10", "TADS"],
  ["etik_adli-1", "12-15 yaş"],
  ["etik_adli-3", "ÇİM"],
  ["etik_adli-6", "ÖKGV"],
  ["terapi_ebm-3", "TIPP"],
  ["terapi_ebm-3", "OARS"],
  ["terapi_ebm-4", "PCIT"],
  ["terapi_ebm-8", "NNT"],
  ["terapi_ebm-8", "SnNout"],
  ["norobiyoloji-1", "DMN"],
  ["norobiyoloji-3", "kompleman C4A"],
  ["norobiyoloji-6", "extreme delta brush"],
  ["norobiyoloji-7", "Kayser-Fleischer"],
  ["norobiyoloji-8", "Landau-Kleffner"],
  ["ergen_kimlik-1", "moratoryum"],
  ["ergen_kimlik-2", "engellenmiş aidiyet"],
  ["ergen_kimlik-4", "trikobezuar"],
  ["ergen_kimlik-5", "uzamış yas"],
  ["ergen_kimlik-7", "selektif mutizm"],
  ["ergen_kimlik-9", "Bak Dinle Bağ Kur"],
  ["pediatrik_kl-2", "Hoover belirtisi"],
  ["pediatrik_kl-3", "diabulimia"],
  ["pediatrik_kl-6", "hipoaktif deliryum"],
  ["pediatrik_kl-8", "LOT kuralı"],
  ["klinik_vaka-1", "sınıfın en küçüğü"],
  ["klinik_vaka-7", "düğme pil"],
  ["klinik_vaka-9", "Ebstein anomalisi"],
  ["klinik_vaka-10", "4 hafta"],
  // v7.0 modules: okul_bep, aile_sistem, psikometri, acil_kriz
  ["okul_bep-1", "SRAS-R"],
  ["okul_bep-3", "yüzde 40 sınırı"],
  ["okul_bep-4", "okuyucu ve kodlayıcı"],
  ["okul_bep-6", "KiVa"],
  ["okul_bep-7", "günlük davranış karnesi"],
  ["okul_bep-10", "BICS ve CALP"],
  ["aile_sistem-1", "yetkin ebeveynlik"],
  ["aile_sistem-2", "üçgenleme"],
  ["aile_sistem-3", "sönme patlaması"],
  ["aile_sistem-5", "SPACE programı"],
  ["aile_sistem-7", "çocuk ve ergende 6 ay"],
  ["aile_sistem-9", "Bükreş projesi"],
  ["psikometri-2", "Leiter-3"],
  ["psikometri-3", "Stroop testi"],
  ["psikometri-4", "K-SADS-PL"],
  ["psikometri-6", "M-CHAT-R/F"],
  ["psikometri-8", "CRAFFT"],
  ["acil_kriz-1", "sözel yatıştırma"],
  ["acil_kriz-2", "Stanley-Brown"],
  ["acil_kriz-3", "siproheptadin"],
  ["acil_kriz-4", "lorazepam sınama testi"],
  ["acil_kriz-6", "sodyum bikarbonat"],
  ["acil_kriz-7", "hipofosfatemi"],
]) {
  const brd = data.boards.find((b) => b.id === bid);
  assert.ok(brd, `${bid} board must exist`);
  const prep = prepareBoardMatcher(brd.items);
  assert.equal(matchAnswer(query, prep, new Set()).status, "match", `${bid} should match "${query}"`);
}

// 3d. Flexible clinical shorthand tests (short roots, prefixes, durations, synonyms, ambiguity & already-guard)
for (const [bid, query] of [
  ["bp-1", "uyku"],
  ["bp-1", "uyku azalması"],
  ["bp-1", "7 gün"],
  ["bp-1", "1 hafta"],
  ["bp-1", "karma"],
  ["bp-1", "psikoz"],
  ["bp-1", "öfori"],
  ["bp-2", "6 yaş"],
  ["bp-2", "18 yaş"],
  ["bp-2", "3 ay"],
  ["bp-2", "kokgb"],
  ["bp-4", "aile öyküsü"],
  ["dep-1", "2 hafta"],
  ["dep-1", "14 gün"],
  ["dep-1", "kilo"],
  ["osb-1", "rutin"],
  ["osb-1", "göz teması"],
  ["psikoz-8", "klozap"],
  ["psikoz-8", "distoni"],
  ["psikoz-8", "katatoni"],
  ["kl_uyku-1", "kabus"],
]) {
  const prep = prepareBoardMatcher(data.boards.find((b) => b.id === bid).items);
  assert.equal(matchAnswer(query, prep, new Set()).status, "match", `Flexible shorthand failed: ${bid} "${query}"`);
}

// Ambiguity check: "uyku" on kl_uyku-1 (multiple sleep cards) must NOT blindly unlock a random card
{
  const prepUyku = prepareBoardMatcher(data.boards.find((b) => b.id === "kl_uyku-1").items);
  const resAmb = matchAnswer("uyku", prepUyku, new Set());
  assert.equal(resAmb.status, "ambiguous", `Expected ambiguous for "uyku" on kl_uyku-1, got ${resAmb.status}`);
  assert.ok(resAmb.count >= 3);
}

// Exact-already guard: typing "klozapin" twice on psikoz-8 must return "already", NOT unlock side-effects card
{
  const prepPsik8 = prepareBoardMatcher(data.boards.find((b) => b.id === "psikoz-8").items);
  const r1 = matchAnswer("klozapin", prepPsik8, new Set());
  assert.equal(r1.status, "match");
  const r2 = matchAnswer("klozapin", prepPsik8, new Set([r1.item.id]));
  assert.equal(r2.status, "already", `Second "klozapin" should be already, got ${r2.status}`);
}

// Strict mode check: flexible:false rejects 4-char single root "uyku" on bp-1
assert.notEqual(matchAnswer("uyku", prepBp1, new Set(), { flexible: false }).status, "match");

// 3e. v4.2 Board-unique clinical quote concept & student colloquial tests
for (const [bid, query, expectedSubstr] of [
  ["psikoz-8", "okülojirik", "Akut distoni"],
  ["psikoz-8", "tortikollis", "Akut distoni"],
  ["psikoz-6", "tardif diskinezi", "AIMS"],
  ["psikoz-6", "diskinezi", "AIMS"],
  ["psikoz-6", "bel çevresi", "metabolik izlem"],
  ["kl_uyku-1", "gece terörü", "NREM"],
  ["kl_uyku-1", "pavor nocturnus", "NREM"],
  ["kl_uyku-1", "alt ıslatma", "Enürezis"],
  ["kl_uyku-1", "kaka kaçırma", "Enkoprezis"],
  ["dep-1", "sinirlilik", "irritabilite"],
  ["dep-1", "zevk alamama", "anhedoni"],
  // v6.1 Generous close-answer, Damerau-Levenshtein transposition, Turkish stem & conversational tests
  ["psikoz-8", "klzoapin", "Klozapin"],
  ["dehb-8", "metilfendat", "Metilfenidat"],
  ["psikofarma-8", "parasetamol karaciğer hasarı", "Parasetamol"],
  ["norobiyoloji-7", "bakır halkası gözde", "Kayser-Fleischer"],
  ["ergen_kimlik-4", "saç yutma midede yumak", "Trikofaji"],
  ["ergen_kimlik-7", "evde konuşuyor okulda susuyor", "Seçici Konuşmazlık"],
  ["pediatrik_kl-2", "bacak kaldırma topuk basma", "Hoover"],
  ["pediatrik_kl-3", "kilo vermek için insülin yapmama", "Diabulimia"],
  ["klinik_vaka-1", "aralık doğumlu küçük çocuk", "Sınıfın en küçüğü"],
  ["klinik_vaka-9", "doğum kontrol hapı lamotrijini düşürür", "lamotrijin"],
]) {
  const prep = prepareBoardMatcher(data.boards.find((b) => b.id === bid).items);
  const res = matchAnswer(query, prep, new Set());
  assert.equal(res.status, "match", `Colloquial/concept match failed: ${bid} "${query}" -> ${res.status}`);
  assert.ok(
    res.item.yanit.toLowerCase().includes(expectedSubstr.toLowerCase()),
    `Expected "${expectedSubstr}" in "${res.item.yanit}" for query "${query}"`
  );
}

// Cross-card quote collision guard: typing "lithium" twice on bp-11 must return "already", NOT unlock Ketiapin/Valproat
{
  const prepBp11 = prepareBoardMatcher(data.boards.find((b) => b.id === "bp-11").items);
  const li1 = matchAnswer("lithium", prepBp11, new Set());
  assert.equal(li1.status, "match");
  const li2 = matchAnswer("lithium", prepBp11, new Set([li1.item.id]));
  assert.equal(li2.status, "already", `Cross-card quote leak on bp-11: got ${li2.status} (${li2.item?.yanit})`);
}

// Academic/structural filler trap guard: none of these generic words may auto-unlock a card
{
  const prepPsik8 = prepareBoardMatcher(data.boards.find((b) => b.id === "psikoz-8").items);
  for (const trap of [
    "bozukluk", "belirti", "tedavi", "ilaç", "çocuk", "ergen", "çalışma",
    "önerilir", "etkili", "onaylı", "standart", "program", "model", "eğitim", "kanser", "haloperid",
  ]) {
    const rt = matchAnswer(trap, prepPsik8, new Set());
    assert.notEqual(rt.status, "match", `Trap word "${trap}" must never auto-match (${rt.item?.yanit})`);
  }
}

// 3f. Global 1-2 word reachability audit across ALL 2,336 items
{
  let unreachable = 0;
  for (const b of data.boards) {
    const prep = prepareBoardMatcher(b.items);
    for (const it of b.items) {
      const words = it.yanit.replace(/[()\/,-]/g, " ").trim().split(/\s+/).filter((w) => w.length >= 2);
      let ok = false;
      for (const w of words) {
        const r = matchAnswer(w, prep, new Set());
        if (r.status === "match" && r.item.id === it.id) { ok = true; break; }
      }
      if (!ok) {
        for (let i = 0; i + 1 < words.length; i++) {
          const r = matchAnswer(`${words[i]} ${words[i + 1]}`, prep, new Set());
          if (r.status === "match" && r.item.id === it.id) { ok = true; break; }
        }
      }
      if (!ok) {
        for (const a of it.aliases) {
          const aw = a.trim().split(/\s+/).slice(0, 2).join(" ");
          const r = matchAnswer(aw, prep, new Set());
          if (r.status === "match" && r.item.id === it.id) { ok = true; break; }
        }
      }
      if (!ok) unreachable++;
    }
  }
  assert.equal(unreachable, 0, `${unreachable} items could not be unlocked with a 1-2 word slice!`);
}

// 4. Hint masking & spoiler-free quote hint + batch parsing
const hint = buildMaskedHint("Okuma bozukluğu (disleksi)");
assert.ok(hint.includes("••"), `Hint should mask characters: ${hint}`);
const klozItem = data.boards.find((b) => b.id === "psikoz-8").items.find((it) => it.yanit.includes("Klozapin"));
const safeQ = buildSafeQuoteHint("Klozapin tedaviye dirençli şizofrenide üstün etkinliği kanıtlanmış tek ajandır.", klozItem);
assert.ok(safeQ.includes("[••••]") && !safeQ.toLowerCase().includes("klozapin"), `Spoiler not masked: ${safeQ}`);
const nacBoard = data.boards.find((b) => b.id === "psikofarma-8");
const nacItem = nacBoard.items.find((it) => it.yanit.includes("NAC"));
const safeNac = buildSafeQuoteHint(nacItem.alinti, nacItem);
assert.ok(!/\bnac\b/i.test(safeNac), `3-letter acronym NAC leaked in safe quote: ${safeNac}`);
const shortNac = getShortestKeywordHint(nacItem, prepareBoardMatcher(nacBoard.items));
assert.equal(shortNac, "NAC");
assert.deepEqual(parseBatchInputs("metilfenidat, atomoksetin; guanfasin"), ["metilfenidat", "atomoksetin", "guanfasin"]);
assert.deepEqual(parseBatchInputs("metilfenidat"), ["metilfenidat"]);

// 5. SM-2 progression sanity
let card = null;
card = computeNextSm2(card, 4);
assert.equal(card.interval, 1);
card = computeNextSm2(card, 4);
assert.equal(card.interval, 6);
card = computeNextSm2(card, 4);
assert.ok(card.interval >= 14);
card = computeNextSm2(card, 0);
assert.equal(card.interval, 0);
assert.equal(card.reps, 0);
assert.equal(card.lapses, 1);

// 6. Academic rank calculation
assert.equal(getAcademicTitle(0, 500, 0, 18).title, "İntörn");
assert.equal(getAcademicTitle(450, 500, 17, 18).title, "Profesör");
assert.deepEqual(getLeechSrsIds({ srs: { a: { lapses: 1 }, b: { lapses: 3 }, c: { lapses: 2 } } }), ["b", "c"]);

// 7. DOM ID & Asset Cache-Buster Integrity
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf-8");
const htmlIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
for (const reqId of [
  "select-match-mode",
  "toggle-flexible",
  "recall-input",
  "recall-feedback",
  "cards-board",
  "btn-study-preview",
  "btn-exit-study-preview",
  "btn-fav-board",
  "status-seg-fav",
  "btn-focus-remaining",
  "btn-cheat-sheet",
  "board-cheatsheet-card",
]) {
  assert.ok(htmlIds.has(reqId), `Missing required HTML id="${reqId}" in index.html`);
}

console.log(`ALL TESTS PASSED (${data.meta.itemCount}/${data.meta.itemCount} self-match + 24 modules + generous close-match + DOM IDs + SM-2)!`);
