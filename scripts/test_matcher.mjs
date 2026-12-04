import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  normalizeText,
  prepareBoardMatcher,
  matchAnswer,
  buildMaskedHint,
} from "../js/matcher.js";
import { computeNextSm2, getAcademicTitle } from "../js/srs.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, "..", "data", "questions.json");
const data = JSON.parse(fs.readFileSync(dataPath, "utf-8"));

console.log(`Loaded ${data.meta.boardCount} boards, ${data.meta.itemCount} items`);
assert.equal(data.meta.boardCount, 60);
assert.equal(data.meta.itemCount, 1056);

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

// 3. Every single one of the 1,056 items must match its own canonical yanit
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

// 4. Hint masking sanity
const hint = buildMaskedHint("Okuma bozukluğu (disleksi)");
assert.ok(hint.includes("••"), `Hint should mask characters: ${hint}`);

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

console.log("ALL TESTS PASSED (1056/1056 self-match + Turkish clinical fuzzy matcher + SM-2)!");
