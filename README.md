# ◷ Altyn Sagat

**Altyn Sagat: tiz kömegi çagyrmak, brigadalary paýlamak we olary yzarlamak üçin sanly platforma.**

> *Altyn sagadyň her minudy — adam ömri.*

🔗 **Janly demo:** https://shayitjanov.github.io/altyn-sagat/ → «Doly demo»
📍 Myrat Garryýew adyndaky TDLU · «Tiz kömek hyzmatlaryny sanlylaşdyrmak» hakatony · 15.12.2026

---

## 1. Topar

| | Ady | ÝOJ, ugry, ýyly |
|---|---|---|
| 1 | Çäjekow Maksat | Türkmen oba hojalyk instituty, Maglumat ulgamlary we tehnologiýalary, III ýyl |
| 2 | Rahmanow Şamyrat | Türkmen oba hojalyk instituty, Maglumat howpsuzlygynyň menejmenti (o.h), IV ýyl |
| 3 | Haýytjanow Süleýman | Türkmen oba hojalyk instituty, Maglumat ulgamlary we tehnologiýalary, III ýyl |

Ýolbaşçy mugallym: Welkakaýew Tahyr, Kompýuter tehnologiýalary kafedrasynyň müdiri, mugallym.

## 2. Meseläniň beýany

Lukmançylykda agyr şikesden, infarktdan ýa-da insultdan soňky ilkinji 60 minuda **«altyn sagat»** diýilýär. Şu wagtda berlen kömek hassanyň diri galmagyna has köp täsir edýär. Telefon arkaly çagyryşda wagt köplenç şu ýerlerde ýitýär:

1. **Salgyny düşündirmek.** Howsala düşen adam salgyny dogry aýdyp bilmeýär, şäherden daşarda bolsa takyk salgy köplenç ýok.
2. **Ýagdaýy soramak.** Dispetçerler soraglary dürli tertipde berýär we käbir maglumat sorag edilmän galýar.
3. **Boş brigadany gözlemek.** Haýsy brigadanyň boşdugyny we haýsysynyň ýakyndygyny anyklamak wagt alýar.
4. **Aragatnaşyk.** Raýat brigadanyň haçan geljegini bilmeýär, brigada bolsa ýolda täze maglumat alyp bilmeýär.
5. **Elýeterlilik.** Eşidiş ýa-da sözleýiş kynçylygy bolan adam 03-e jaň edip bilmeýär.
6. **Internet.** Käbir ýerlerde mobil internet durnuksyz.

## 3. Maksatly ulanyjylar

| Ulanyjy | Näme alýar |
|---|---|
| 🆘 **Raýat** (hassa ýa-da ýanyndaky adam) | Bir basyşda çagyryş, brigadany janly yzarlamak, ilkinji kömek maslahaty |
| 🖥️ **Dispetçer** | Standart maglumat, ileri tutma derejesi, brigada teklibi, karta, statistika |
| 🚑 **Tiz kömek brigadasy** | Tabşyryk kartasy, ugur, hassahana teklibi |
| 🏥 **Dolandyryş / hassahana** | Statistika, hasabat, hassanyň gelýändigi barada öňünden habar |

## 4. Teklip edilýän çözgüt

Ulgam üç programmadan ybarat. Olaryň birindäki üýtgeşme beýlekilerde derrew görünýär:

```
 RAÝAT                     DISPETÇER                         BRIGADA
 ─────                     ─────────                         ───────
 SOS düwmesi        ──►    Çagyryş nobata düşýär (ses)
 GPS ýerleşiş              Ileri tutma: GYZYL/SARY/ÝAŞYL
 Suratly soraglar          «Näme üçin?» düşündirişi
 (ýa-da SMS — internetsiz) Brigada teklibi (ETA, görnüş)
                           DISPETÇER KARAR BERÝÄR  ──►      Tabşyryk + karta
 ETA, ýagdaý        ◄──    Janly karta                ◄──   Ýolda → Ýetdi
 Ilkinji kömek             Söhbetdeşlik (diňe tekst)        Hassahana teklibi
 Söhbetdeşlik       ◄──►                                    Tamamlandy → anonimleşdirilýär
```

## 5. Esasy funksiýalar

| # | Funksiýa | Bäsleşigiň ugry (3.1) | Ýagdaýy |
|---|---|---|---|
| 1 | SOS düwmesi, 3 basyşda çagyryş, «soraglary geçip derrew iber» | Ykjam interfeýs | ✅ Taýýar |
| 2 | Ýerleşişi GPS arkaly awtomatik kesgitlemek | Ýerleşişi kesgitlemek | ✅ Taýýar |
| 3 | Standart suratly soraglar (huşy, dem alşy, gan akma, ýaşy) | Ilkinji maglumatlary standartlaşdyrmak | ✅ Taýýar |
| 4 | Ileri tutma derejesi + düşündiriş, dispetçer üýtgedip bilýär | Çagyryşlary kabul etmek we paýlamak | ✅ Taýýar |
| 5 | Brigada teklibi: aralyk × ýol hereketi × brigadanyň görnüşi | Brigada saýlamagyň algoritmi | ✅ Taýýar |
| 6 | Köçeler boýunça ugur (OSRM) + dykyz sagatlary hasaba alýan ETA; brigada kartada ýol boýunça hereket edýär | Ugur meýilleşdiriş | ✅ Taýýar (internetsiz — göni çyzyk ätiýaçlygy) |
| 7 | Janly karta, brigadalaryň hereketi, ýylylyk kartasy | Dolandyryş paneli | ✅ Taýýar |
| 8 | Statistika, maksat wagtyna laýyklyk, CSV hasabat | Statistika we hasabat moduly | ✅ Taýýar |
| 9 | Raýat ↔ dispetçer söhbetdeşligi | Ygtybarly maglumat alyş-çalşygy | ✅ Taýýar |
| 10 | Diňe tekst režimi (eşidiş/sözleýiş kynçylygy) | Elýeterli interfeýs | ✅ Taýýar |
| 11 | Internetsiz çagyryş — 60 belgilik SMS, dispetçerde awtomatik açylýar | Internetsiz işlemek | ✅ Taýýar (SMS iberiş simulýasiýa) |
| 12 | Ilkinji kömek görkezmeleri (reanimasiýa, gan akma, insult…) | Innowasion çözgüt | ✅ Taýýar |
| 13 | Hassahana teklibi we öňünden habar bermek | Maglumat alyş-çalşygy | ✅ Taýýar (habar — ulgamyň içinde) |
| 14 | Rollar, audit žurnaly, telefon belgisini gizlemek, awtomatik anonimleşdirme | Maglumat howpsuzlygy | ✅ Taýýar (prototip derejesinde) |

## 6. Işleýiş ýörelgesi (algoritmler)

**Ileri tutma derejesi** (`js/triage.js`). Düzgünlere esaslanýar, her netijäniň sebäbi görkezilýär:
- Dem almaýar / huşsuz / güýçli gan akma → **GYZYL** (reanimasiýa brigadasy gerek).
- Ýürek, dem alyş, insult, ýol-ulag hadysasy → **GYZYL**; şikes, zäherlenme, çaga dogurmak → **SARY**; gyzgyn we beýlekiler → **ÝAŞYL**.
- Bäbek → dereje bir basgançak ýokarlanýar; ýaşuly → ÝAŞYL-dan SARY-a.
- Jogap näbelli bolsa → dereje SARY-dan pese düşmeýär (howpsuz tarap).
- Her netijede «näme üçin» sebäpleri görkezilýär.

**Brigada teklibi** (`js/dispatch.js`). Bal näçe az bolsa, brigada şonça laýyk:
`bal = ETA + (reanimasiýa gerek, emma brigada R däl ? +5) + (R brigadasy ýeňil çagyryşa ? +3) − (çaga we pediatrik brigada ? 2)`

**Köçeler boýunça ugur** (`js/routing.js`). Brigada kartada köçeler boýunça hereket edýär:
- Ähli boş brigadalardan hassa çenli ýol wagty **bir soragda** hasaplanýar (OSRM *table*) we brigada teklibi şol wagta esaslanýar.
- Brigada ýola çykanda doly ugur (köçeleriň geometriýasy) alynýar; kartada brigada şol ugur boýunça hereket edýär, öňündäki galan ýol çyzylýar.
- ETA = OSRM ýol wagty × 0.85 (signal bilen) × ýol hereketiniň koeffisiýenti (07–10 we 17–20: ×1.4; gije: ×0.8) + 1 min taýýarlyk.
- Ugur serweri jogap bermese, ETA göni aralykdan hasaplanýar (aralyk × 1.35 ÷ 45 km/sag) we ulgam işini dowam edýär.
- Iň gowy 3 brigada görkezilýär. **Karary dispetçer berýär.** Ol başga brigadany saýlasa, bu audit žurnalyna ýazylýar.

## 7. Garaşylýan peýda

- Salgy we soraglar üçin az wagt gidýär: ýerleşiş awtomatik kesgitlenýär, soraglar hemişe şol bir tertipde.
- Brigada saýlananda ýol wagty, brigadanyň görnüşi we hassanyň ýagdaýy bir wagtda hasaba alynýar.
- Reanimasiýa brigadalary ýeňil çagyryşlara iberilmeýär we agyr ýagdaýlar üçin boş galýar.
- Eşidiş ýa-da sözleýiş kynçylygy bolan adam jaň etmän, ýazyp çagyryş iberip bilýär.
- Internet ýok ýerde çagyryş SMS bilen iberilýär.
- Dolandyryş haýsy sagatlarda we haýsy etraplarda brigadanyň köp gerekdigini görýär.

> Peýdanyň san görkezijileri hakyky synagda (pilot) ölçenmelidir; prototipdäki statistika sintetik maglumatlara esaslanýar.

## 8. Howpsuzlyk we maglumatlary goramak

| Çäre | Prototipde | Hakyky ulgamda |
|---|---|---|
| Hakyky şahsy/lukmançylyk maglumatlary | ❌ Ulanylmaýar — ähli maglumatlar sintetik | Kanuny esasda, razylyk bilen |
| Rola esaslanan elýeterlilik | ✅ Dispetçer / brigada PIN bilen | Iki basgançakly tassyklama, serwerde barlag |
| Audit žurnaly | ✅ Her hereket: kim, haçan, näme | Üýtgedip bolmaýan serwer žurnaly |
| Telefon belgisi | ✅ Gizlenen; açylanda žurnala ýazylýar | Şol bir |
| Maglumatlary azaltmak | ✅ Diňe zerur soraglar, at-familiýa soralmaýar | Şol bir |
| Awtomatik anonimleşdirme | ✅ Tamamlananda telefon, bellik, ýazyşmalar aýrylýar, koordinatlar ~100 m çenli tegeleklenýär | + saklamak möhleti syýasaty |
| XSS goragy | ✅ Ähli ulanyjy teksti zyýansyzlandyrylýar (synag bilen barlanan) | + CSP |
| Şifrlemek | HTTPS (GitHub Pages) | TLS + maglumat bazasynda şifrlemek, ýurt içindäki serwer |
| Ugur serweri | Açyk OSRM demo serweri (diňe sintetik koordinatlar iberilýär) | OSRM ýurt içindäki serwerde — hassanyň ýerleşişi daşary çykmaýar |
| Lukmançylyk howpsuzlygy | ✅ Algoritmler diňe teklip; dispetçer derejäni we brigadany üýtgedip bilýär | + kliniki barlag we tassyklama |

## 9. Tehniki amala aşyrylyşy

- **Frontend:** HTML, CSS, JavaScript (gurnama gerek däl, islendik brauzerde işleýär).
- **Dizaýn:** Inter şrifti we Uicons by Flaticon nyşanlary. Ähli faýllar taslamanyň içinde saklanýar, şonuň üçin interfeýs internetsiz hem açylýar.
- **Karta:** Leaflet 1.9.4 + OpenStreetMap; internet ýok bolsa, karta fony çyzgy görnüşine geçýär, bellikler işlemegini dowam edýär.
- **Sinhronlaşdyrma (prototip):** BroadcastChannel we localStorage. Bir kompýuterdäki ähli ekranlar derrew täzelenýär.
- **Hakyky ulgam üçin arhitektura:** API serweri + WebSocket, PostgreSQL, SMS şlýuzy (03), mobil programma (PWA), ýurt içindäki maglumat merkezi.

```
altyn-sagat/
├── index.html        Baş sahypa
├── demo.html         Üç ekran bilelikde (prezentasiýa üçin)
├── citizen.html      Raýat programmasy
├── dispatcher.html   Dispetçer paneli
├── brigade.html      Brigada programmasy
├── js/
│   ├── triage.js     Ileri tutma algoritmi
│   ├── dispatch.js   ETA we brigada teklibi
│   ├── routing.js    Köçeler boýunça ugur (OSRM)
│   ├── sms.js        Internetsiz SMS kodlaýjy
│   ├── store.js      Ýagdaý, sinhronlaşdyrma, audit
│   ├── data.js       Sintetik maglumatlar
│   └── ui.js, citizen.js, dispatcher.js, brigade.js
├── tests/
│   ├── run.js        Algoritm synaglary (25)
│   └── e2e.html      Doly ssenariý synagy (21)
└── vendor/          Leaflet, Uicons (Flaticon), Inter — internetsiz işlemek üçin
```

## 10. Işletmek

**Onlaýn:** https://shayitjanov.github.io/altyn-sagat/

**Kompýuterde (internetsiz hem):**
```bash
git clone https://github.com/shayitjanov/altyn-sagat.git
cd altyn-sagat
python -m http.server 8000
# brauzerde: http://localhost:8000/demo.html
```

**Demo ssenariýi:** Doly demo → raýatda **SOS** → kategoriýa → soraglar → **Iber** → dispetçerde çagyryş peýda bolýar (ses) → «★» teklibi **Belle** → brigadada **Kabul et** → karta boýunça hereket → **Ýetdim** → **Hassahana äkit** → **Tamamla**. Goşmaça: «Internet ýok» → SMS; «Diňe tekst» → söhbetdeşlik; Statistika we Žurnal bölümleri.
Demo PIN-ler (aýratyn sahypalarda): dispetçer `0303`, brigada `1111`.

**Synaglar:**
```bash
node tests/run.js                              # 25 algoritm synagy
# http://localhost:8000/tests/e2e.html         # 21 doly ssenariý synagy
```

## 11. Geljekde ösdürmek

1. **Pilot:** Aşgabadyň bir etrabynda, hakyky dispetçerler bilen (kagyz/telefon ulgamy bilen deňeşdirip, wagt tygşytlylygyny ölçemek).
2. Serwer, şifrlenen maglumat bazasy, 03 SMS şlýuzy, hakyky ýol hereketi maglumatlary bilen ugur meýilleşdiriş.
3. Lukmanlar bilen bilelikde triage soraglaryny kliniki taýdan tassyklamak.
4. Hassahanalaryň kabul bölümleri üçin panel (boş orunlar, hassanyň gelýändigi barada habar).
5. Welaýatlara giňeltmek, rus dilindäki interfeýs, ses bilen çagyryş, akylly sagat/ýykylmany duýmak.

## 12. Ulanylan açyk çeşmeler

| Çeşme | Ygtyýarnama | Näme üçin |
|---|---|---|
| [Leaflet](https://leafletjs.com) 1.9.4 | BSD-2-Clause | Karta |
| [OpenStreetMap](https://www.openstreetmap.org) karta bölekleri | ODbL, © OpenStreetMap goşant berijileri | Karta fony |
| [OSRM](https://project-osrm.org) (Open Source Routing Machine) | BSD-2-Clause; demo serwer | Köçeler boýunça ugur we ýol wagty |
| [Uicons by Flaticon](https://www.flaticon.com/uicons) | Flaticon License (salgylanma bilen mugt) | Interfeýs nyşanlary |
| [Inter](https://rsms.me/inter/) şrifti | SIL Open Font License 1.1 | Şrift |

Galan ähli kod şu hakaton üçin topar tarapyndan täze ýazyldy (Düzgünnama 6.7). Taslamanyň ösüş taryhy commit-lerde görünýär.

## 13. Jogapkärçilik

Bu prototip **hakyky tiz kömek gullugyna birikdirilmedik** we diňe görkezme maksady bilen döredildi. Algoritmler **kliniki taýdan tassyklanmadyk**; gutarnykly karary hemişe dispetçer we lukman kabul edýär. Ähli bölümler, brigadalar, hassahanalar, telefon belgileri we çagyryşlar **sintetikdir**. Hakyky tiz kömek gerek bolsa, **03** belgä jaň ediň.
