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
  parseBatchInputs,
} from "../js/matcher.js";
import { computeNextSm2, getAcademicTitle, getLeechSrsIds } from "../js/srs.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, "..", "data", "questions.json");
const data = JSON.parse(fs.readFileSync(dataPath, "utf-8"));

console.log(`Loaded ${data.meta.boardCount} boards, ${data.meta.itemCount} items`);
assert.equal(data.meta.boardCount, 140);
assert.equal(data.meta.itemCount, 2336);
assert.equal(data.meta.topics.length, 12);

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

// 3c. Smoke-check all 5 new v4.0 modules (Psikoz, Travma, Yeme, Davranim, Uyku/KL)
for (const [bid, query] of [
  ["psikoz-8", "klozapin"],
  ["travma-7", "TF-CBT"],
  ["yeme-7", "FBT"],
  ["davranim-6", "CRAFFT"],
  ["kl_uyku-8", "siproheptadin"],
]) {
  const brd = data.boards.find((b) => b.id === bid);
  assert.ok(brd, `${bid} board must exist`);
  const prep = prepareBoardMatcher(brd.items);
  assert.equal(matchAnswer(query, prep, new Set()).status, "match", `${bid} should match "${query}"`);
}

// 4. Hint masking & spoiler-free quote hint + batch parsing
const hint = buildMaskedHint("Okuma bozukluğu (disleksi)");
assert.ok(hint.includes("••"), `Hint should mask characters: ${hint}`);
const klozItem = data.boards.find((b) => b.id === "psikoz-8").items.find((it) => it.yanit.includes("Klozapin"));
const safeQ = buildSafeQuoteHint("Klozapin tedaviye dirençli şizofrenide üstün etkinliği kanıtlanmış tek ajandır.", klozItem);
assert.ok(safeQ.includes("[••••]") && !safeQ.toLowerCase().includes("klozapin"), `Spoiler not masked: ${safeQ}`);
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

console.log(`ALL TESTS PASSED (${data.meta.itemCount}/${data.meta.itemCount} self-match + 12 modules + spoiler-safe hints + batch parser + SM-2)!`);
