#!/usr/bin/env python3
"""
Compile all CSV question banks in data/*.csv into data/questions.json
with strict validation and normalized metadata for the ÇRS Soru Bankası web app.
"""
import csv
import glob
import json
import os
from collections import OrderedDict, Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "data")
OUT_PATH = os.path.join(DATA_DIR, "questions.json")

REQUIRED_COLS = [
    "soru_id", "konu", "alan", "soru", "yanit", "kademe",
    "kabul_edilen_yazimlar", "kaynak", "doi_pmid", "url",
    "alinti", "erisim", "kaynak_turu",
]

RANK_ORDER = {
    "İntörn": 1,
    "Asistan": 2,
    "Uzman": 3,
    "Doçent": 4,
    "Profesör": 5,
}

RANK_POINTS = {
    "İntörn": 10,
    "Asistan": 20,
    "Uzman": 35,
    "Doçent": 60,
    "Profesör": 100,
}

TOPIC_META = {
    "bp": {
        "slug": "bp",
        "short": "Bipolar & YDDB",
        "title": "Bipolar Bozukluk ve Yıkıcı Duygudurum Düzenleyememe Bozukluğu",
        "accent": "#0f766e",
    },
    "davranim": {
        "slug": "davranim",
        "short": "Davranım & Madde",
        "title": "Davranım, KOKGB ve Madde Kullanım Bozuklukları",
        "accent": "#047857",
    },
    "dehb": {
        "slug": "dehb",
        "short": "DEHB",
        "title": "Dikkat Eksikliği ve Hiperaktivite Bozukluğu (DEHB)",
        "accent": "#0284c7",
    },
    "dep": {
        "slug": "dep",
        "short": "Depresyon & İntihar",
        "title": "Depresyon ve İntihar Riski",
        "accent": "#be123c",
    },
    "kaygi": {
        "slug": "kaygi",
        "short": "Kaygı, OKB & Tik",
        "title": "Kaygı Bozuklukları, OKB ve Tik Bozuklukları",
        "accent": "#7c3aed",
    },
    "kl_uyku": {
        "slug": "kl_uyku",
        "short": "Uyku, Elim. & K-L",
        "title": "Uyku, Eliminasyon ve Konsültasyon-Liyezon Psikiyatrisi",
        "accent": "#0891b2",
    },
    "oob": {
        "slug": "oob",
        "short": "ÖÖB & Dil-Konuşma",
        "title": "Özgül Öğrenme Bozukluğu ile Dil ve Konuşma Bozuklukları",
        "accent": "#1d4ed8",
    },
    "osb": {
        "slug": "osb",
        "short": "Otizm (OSB)",
        "title": "Otizm Spektrum Bozukluğu",
        "accent": "#b45309",
    },
    "psikoz": {
        "slug": "psikoz",
        "short": "Psikoz & EOS",
        "title": "Psikoz ve Erken Başlangıçlı Şizofreni",
        "accent": "#4338ca",
    },
    "travma": {
        "slug": "travma",
        "short": "Travma & Bağlanma",
        "title": "Travma, TSSB ve Bağlanma Bozuklukları",
        "accent": "#dc2626",
    },
    "yeme": {
        "slug": "yeme",
        "short": "Yeme Bozuklukları",
        "title": "Yeme Bozuklukları",
        "accent": "#ea580c",
    },
    "zy": {
        "slug": "zy",
        "short": "Zihinsel Yetersizlik",
        "title": "Zihinsel Yetersizlik (Entelektüel Gelişimsel Bozukluk)",
        "accent": "#9a3412",
    },
    "gelisim": {
        "slug": "gelisim",
        "short": "Bebeklik & Gelişim",
        "title": "Bebeklik Ruh Sağlığı, DC:0-5 ve Gelişim Kuramları",
        "accent": "#0d9488",
    },
    "psikofarma": {
        "slug": "psikofarma",
        "short": "Psikofarmakoloji & Acil",
        "title": "Pediatrik Psikofarmakoloji, İzlem ve Acil Psikiyatri",
        "accent": "#2563eb",
    },
    "etik_adli": {
        "slug": "etik_adli",
        "short": "Adli ÇRS, ÇÖZGER & Etik",
        "title": "Adli Çocuk Psikiyatrisi, Çocuk Koruma, ÇÖZGER ve Klinik Etik",
        "accent": "#475569",
    },
    "terapi_ebm": {
        "slug": "terapi_ebm",
        "short": "Terapi, Görüşme & EBM",
        "title": "Psikoterapiler, Görüşme Sanatı, Değerlendirme ve Kanıta Dayalı ÇRS",
        "accent": "#9333ea",
    },
    "norobiyoloji": {
        "slug": "norobiyoloji",
        "short": "Nörobilim & Genetik",
        "title": "Gelişimsel Nörobilim, Nörogenetik ve Nöroimmünoloji",
        "accent": "#4f46e5",
    },
    "ergen_kimlik": {
        "slug": "ergen_kimlik",
        "short": "Ergenlik, NSSI & Spektrum",
        "title": "Ergenlik, NSSI, Kişilik Gelişimi ve OKB Spektrumu",
        "accent": "#db2777",
    },
    "pediatrik_kl": {
        "slug": "pediatrik_kl",
        "short": "Pediatrik K-L & Somatik",
        "title": "Pediatrik Konsültasyon-Liyezon ve Kronik Tıbbi Hastalıklar",
        "accent": "#0e7490",
    },
    "klinik_vaka": {
        "slug": "klinik_vaka",
        "short": "Klinik Vinyet & Ayırıcı",
        "title": "Entegre Klinik Vinyetler ve Ayırıcı Tanı Matrisleri",
        "accent": "#b91c1c",
    },
}

SOURCE_TYPE_MAP = {
    "kılavuz": "Klinik Kılavuz",
    "klinik kılavuz": "Klinik Kılavuz",
    "tanı kılavuzu": "Klinik Kılavuz",
    "derleme": "Derleme & Sistematik Derleme",
    "sistematik derleme": "Derleme & Sistematik Derleme",
    "özgün araştırma": "Özgün Araştırma & RKÇ",
    "özgün çalışma": "Özgün Araştırma & RKÇ",
    "klinik çalışma": "Özgün Araştırma & RKÇ",
    "meta-analiz": "Meta-analiz",
    "sınıflandırma": "Tanı Sınıflandırması & Mevzuat",
    "resmî kurum": "Tanı Sınıflandırması & Mevzuat",
    "ders kitabı": "Ders Kitabı & Klasik Kaynak",
    "tarihsel dönüm noktası": "Ders Kitabı & Klasik Kaynak",
}


def normalize_source_type(raw):
    s = (raw or "").strip()
    return SOURCE_TYPE_MAP.get(s.lower(), s or "Klinik Kılavuz")


def enrich_aliases(yanit, aliases):
    import re
    seen = {a.lower() for a in aliases}
    out = list(aliases)

    def add_cand(c):
        c = c.strip(" -–—:;,.()")
        if 2 <= len(c) <= 42 and c.lower() not in seen and c.lower() != yanit.lower():
            seen.add(c.lower())
            out.append(c)

    # 1. Extract concise head before ':' or '—' (e.g. "Fluoksetin: ..." -> "Fluoksetin")
    if ":" in yanit:
        head = yanit.split(":", 1)[0].strip()
        if 1 <= len(head.split()) <= 4:
            add_cand(head)

    # 2. Extract uppercase clinical acronyms in parentheses or head, e.g. "(CBITS)", "(NAC)", "(PCIT)"
    for m in re.finditer(r"\b([A-ZÇĞİÖŞÜ]{2,8}(?:-[A-Z0-9]{1,4})?)\b", yanit):
        acr = m.group(1)
        if acr not in {"VE", "İLE", "VEYA", "İÇİN", "DAHA", "EN", "AZ"}:
            add_cand(acr)

    # 3. Extract main phrase before parenthetical explanation if concise
    if "(" in yanit:
        before_paren = yanit.split("(", 1)[0].strip()
        if 1 <= len(before_paren.split()) <= 4:
            add_cand(before_paren)

    return out


def build():
    csv_files = sorted(glob.glob(os.path.join(DATA_DIR, "*.csv")))
    if not csv_files:
        raise SystemExit("No CSV files found in data/")

    boards = OrderedDict()
    total_items = 0
    errors = []

    for fp in csv_files:
        fname = os.path.basename(fp)
        with open(fp, encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            missing_cols = [c for c in REQUIRED_COLS if c not in (reader.fieldnames or [])]
            if missing_cols:
                errors.append(f"{fname}: missing columns {missing_cols}")
                continue

            for row_idx, row in enumerate(reader, start=2):
                bid = (row.get("soru_id") or "").strip()
                if not bid:
                    errors.append(f"{fname}:{row_idx}: empty soru_id")
                    continue

                prefix = bid.split("-")[0].lower()
                kademe = (row.get("kademe") or "").strip()
                if kademe not in RANK_ORDER:
                    errors.append(f"{fname}:{row_idx}: unknown kademe '{kademe}'")
                    continue

                if bid not in boards:
                    tmeta = TOPIC_META.get(prefix, {
                        "slug": prefix,
                        "short": prefix.upper(),
                        "title": (row.get("konu") or "").strip(),
                        "accent": "#334155",
                    })
                    boards[bid] = {
                        "id": bid,
                        "topicSlug": tmeta["slug"],
                        "topicShort": tmeta["short"],
                        "konu": (row.get("konu") or "").strip(),
                        "alan": (row.get("alan") or "").strip(),
                        "soru": (row.get("soru") or "").strip(),
                        "items": [],
                    }

                item_num = len(boards[bid]["items"]) + 1
                item_id = f"{bid}::{item_num:02d}"
                aliases_raw = (row.get("kabul_edilen_yazimlar") or "").strip()
                yanit_clean = (row.get("yanit") or "").strip()
                aliases = enrich_aliases(
                    yanit_clean,
                    [a.strip() for a in aliases_raw.split(";") if a.strip()],
                )

                boards[bid]["items"].append({
                    "id": item_id,
                    "boardId": bid,
                    "yanit": yanit_clean,
                    "kademe": kademe,
                    "rankOrder": RANK_ORDER[kademe],
                    "points": RANK_POINTS[kademe],
                    "aliases": aliases,
                    "kaynak": (row.get("kaynak") or "").strip(),
                    "doiPmid": (row.get("doi_pmid") or "").strip(),
                    "url": (row.get("url") or "").strip(),
                    "alinti": (row.get("alinti") or "").strip(),
                    "erisim": (row.get("erisim") or "").strip(),
                    "kaynakTuru": normalize_source_type(row.get("kaynak_turu")),
                })
                total_items += 1

    if errors:
        raise SystemExit("Validation errors:\n" + "\n".join(errors[:20]))

    # Sort items inside each board by rankOrder, and compute max points
    board_list = []
    domains = Counter()
    ranks = Counter()
    source_types = Counter()
    topics_out = []
    seen_topics = OrderedDict()

    for b in boards.values():
        b["items"].sort(key=lambda x: (x["rankOrder"], x["id"]))
        b["itemCount"] = len(b["items"])
        b["maxPoints"] = sum(it["points"] for it in b["items"])
        b["rankCounts"] = dict(Counter(it["kademe"] for it in b["items"]))
        board_list.append(b)
        domains[b["alan"]] += b["itemCount"]
        for it in b["items"]:
            ranks[it["kademe"]] += 1
            source_types[it["kaynakTuru"]] += 1
        ts = b["topicSlug"]
        if ts not in seen_topics:
            tmeta = TOPIC_META.get(ts, {"slug": ts, "short": b["topicShort"], "title": b["konu"], "accent": "#334155"})
            seen_topics[ts] = {**tmeta, "boardCount": 0, "itemCount": 0}
        seen_topics[ts]["boardCount"] += 1
        seen_topics[ts]["itemCount"] += b["itemCount"]

    topics_out = list(seen_topics.values())

    payload = {
        "meta": {
            "version": "6.0",
            "boardCount": len(board_list),
            "itemCount": total_items,
            "topics": topics_out,
            "domains": [{"name": k, "count": v} for k, v in domains.most_common()],
            "ranks": [
                {"name": r, "order": RANK_ORDER[r], "points": RANK_POINTS[r], "count": ranks[r]}
                for r in sorted(RANK_ORDER, key=lambda x: RANK_ORDER[x])
            ],
            "sourceTypes": [{"name": k, "count": v} for k, v in source_types.most_common()],
        },
        "boards": board_list,
    }

    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))

    size_kb = os.path.getsize(OUT_PATH) / 1024
    print(f"Built {OUT_PATH}: {len(board_list)} boards, {total_items} items ({size_kb:.1f} KB)")


if __name__ == "__main__":
    build()
