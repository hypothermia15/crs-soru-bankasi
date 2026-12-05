> [!TIP]
> **Canlı Uygulama (GitHub Pages):** [**Rehberi Doğrudan Aç →**](https://hypothermia15.github.io/crs-soru-bankasi/) · **Tüm 27 Rehber:** [GitHub Ana Sayfa](https://github.com/hypothermia15#rehberler) *(12 Aralık 2026 itibarıyla [miracbarisusta.com](https://miracbarisusta.com/rehberler/)'da da yayında)*

# ÇRS Soru Bankası — Aktif Hatırlama ve Aralıklı Tekrar

Çocuk ve Ergen Ruh Sağlığı ve Hastalıkları (ÇRS) eğitimi için hazırlanmış, **7 çekirdek klinik modül**, **90 klinik pano** ve **1.536 doğrulanmış kaynaklı maddeden** oluşan etkileşimli aktif hatırlama ve **SM-2 aralıklı tekrar** web uygulaması.

Sunucusuz (statik) olarak çalışır; tüm çalışma ilerlemesi, puanlar ve tekrar tarihleri yalnızca kullanıcının kendi tarayıcısında (`localStorage`) saklanır.

---

## İçerik ve Kapsam (v3.0)

| Konu | Pano | Madde | Kapsanan Klinik Alanlar |
| :--- | :---: | :---: | :--- |
| **Bipolar Bozukluk ve YDDB** | 15 | 262 | Tanı, Klinik görünüm, Etiyoloji, Ayırıcı tanı, Eş tanı, Değerlendirme, Tedavi, Gidiş, Tarihçe |
| **DEHB (Dikkat Eksikliği ve Hiperaktivite Bozukluğu)** | 10 | 160 | Tanı, Klinik görünüm, Etiyoloji, Ayırıcı tanı, Eş tanı, Değerlendirme, Tedavi, Gidiş, Tarihçe |
| **Depresyon ve İntihar Riski** | 10 | 160 | Tanı, Klinik görünüm, Etiyoloji, Ayırıcı tanı, Eş tanı, Değerlendirme, Tedavi, Gidiş, Tarihçe |
| **Kaygı Bozuklukları, OKB ve Tik Bozuklukları** | 10 | 160 | Tanı, Klinik görünüm, Etiyoloji, Ayırıcı tanı, Eş tanı, Değerlendirme, Tedavi, Gidiş, Tarihçe |
| **ÖÖB ve Dil-Konuşma Bozuklukları** | 15 | 263 | Tanı, Klinik görünüm, Etiyoloji, Ayırıcı tanı, Eş tanı, Değerlendirme, Tedavi, Gidiş, Tarihçe |
| **Otizm Spektrum Bozukluğu (OSB)** | 15 | 267 | Tanı, Klinik görünüm, Etiyoloji, Ayırıcı tanı, Eş tanı, Değerlendirme, Tedavi, Gidiş, Tarihçe |
| **Zihinsel Yetersizlik** | 15 | 264 | Tanı, Klinik görünüm, Etiyoloji, Ayırıcı tanı, Eş tanı, Değerlendirme, Tedavi, Gidiş, Tarihçe |
| **Toplam** | **90** | **1.536** | **7 modül · 9 klinik alan · 5 akademik kademe** |

Her madde beş akademik kademeden birine atanmıştır: **İntörn** (+10p), **Asistan** (+20p), **Uzman** (+35p), **Doçent** (+60p) ve **Profesör** (+100p). Tüm maddeler birebir literatür alıntısı, kaynakça ve doğrulanmış DOI/PMID bağlantısı içerir.

---

## Özellikler

* **Aktif Hatırlama (90 Pano):** Şık seçmek yerine terimleri, ölçütleri, ilaçları, ölçekleri veya yazarları Türkçe/İngilizce eş anlamlılarıyla yazarak çağırın. Yazım hatalarına ve Türkçe ek/aksan farklarına toleranslı eşleştirici içerir.
* **Günün Panosu & İsteğe Bağlı 3 dk Süreli Mod:** Günlük rutin çalışma veya hızlı sınav simülasyonu.
* **SM-2 Aralıklı Tekrar Motoru:** Panolarda kaçırılan maddeler tek tıkla tekrar kuyruğuna aktarılır; ayrıca konu, alan ve kademeye göre özel tekrar desteleri oluşturulabilir (`Space` ile kart çevirme, `1–4` ile puanlama).
* **Kaynaklı Atlas & İlerleme Analizi:** 1.536 maddenin tamamında anlık arama, konu/kademe hakimiyet grafikleri ve JSON yedek alma/geri yükleme.
* **Açık / Sepya / Koyu Tema, `Aa` Yazı Boyutu & Mobil Uyum:** Klinik nöbetlerde ve küçük ekranlarda rahat okuma.

---

## Yerel Çalıştırma

Uygulama derleme (build) adımı gerektirmez. Herhangi bir statik sunucuyla çalıştırabilirsiniz:

```bash
python -m http.server 8080
```

Ardından tarayıcıda `http://localhost:8080` adresini açın.

---

## Yeni Soru Bankası CSV'si Ekleme

`data/` klasörüne aynı 13 sütunlu şemaya sahip yeni bir `*-v2.csv` dosyası (ör. `dehb-soru-bankasi-v2.csv`) ekleyip derleme betiğini çalıştırmanız yeterlidir:

```bash
python scripts/build_data.py
```

Betik tüm sütunları ve kademe etiketlerini doğrular, `data/questions.json` dosyasını otomatik olarak günceller.

### Testleri Çalıştırma

```bash
node scripts/test_matcher.mjs
```

---

## Yayınlama (GitHub Pages / Netlify)

* **GitHub Pages:** Depo ayarlarında *Pages → Source → GitHub Actions* seçeneğini etkinleştirmeniz yeterlidir (`.github/workflows/pages.yml` hazırdır).
* **Netlify:** Depoyu Netlify'a bağladığınızda `netlify.toml` doğrudan kök dizini statik site olarak yayımlar.

---

## Tıbbi Eğitim Sorumluluk Reddi

Bu platform tıp öğrencileri, çocuk ve ergen psikiyatrisi asistanları ve hekimler için **eğitim ve öz-değerlendirme** amacıyla hazırlanmıştır. Klinik tanı, reçeteleme veya hasta yönetimi kararlarının yerine geçmez; güncel kılavuzlar ve birincil kaynaklar her zaman esas alınmalıdır.

---

## Lisans ve Atıf

* **Yazılım kodu (`index.html`, `css/`, `js/`, `scripts/`):** MIT Lisansı ([LICENSE](LICENSE)).
* **Eğitim soru bankası verileri (`data/`):** CC BY-NC 4.0 (Kaynak göstererek ticari olmayan eğitim amaçlı kullanılabilir).
* Akademik atıf için [CITATION.cff](CITATION.cff) dosyasını kullanabilirsiniz.
