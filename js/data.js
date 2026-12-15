/*
 * Altyn Sagat — SINTETIK (ÇAKLANAN) maglumatlar.
 * Ähli bölümler, brigadalar, hassahanalar we çagyryşlar şertli bolup, hakyky adamlara
 * ýa-da edaralara degişli däl (Düzgünnama 6.5, 11.4).
 */
(function (root) {
  const CENTER = { lat: 37.945, lng: 58.37 };
  const BOUNDS = { latMin: 37.88, latMax: 38.02, lngMin: 58.22, lngMax: 58.52 };

  const STATIONS = [
    { id: 'S1', name: 'Merkezi bölüm (şertli)',      pos: { lat: 37.9500, lng: 58.3800 } },
    { id: 'S2', name: 'Günbatar bölümi (şertli)',    pos: { lat: 37.9450, lng: 58.3000 } },
    { id: 'S3', name: 'Demirgazyk bölümi (şertli)',  pos: { lat: 37.9850, lng: 58.3500 } },
    { id: 'S4', name: 'Gündogar bölümi (şertli)',    pos: { lat: 37.9250, lng: 58.4300 } },
  ];

  const BRIGADE_TYPES = {
    R: { label: 'Reanimasiýa', short: 'R' },
    U: { label: 'Umumy',       short: 'U' },
    P: { label: 'Pediatrik',   short: 'P' },
  };

  const BRIGADES = [
    ['B-01', 'R', 'S1'], ['B-02', 'U', 'S1'], ['B-03', 'U', 'S2'], ['B-04', 'P', 'S2'],
    ['B-05', 'R', 'S3'], ['B-06', 'U', 'S4'], ['B-07', 'U', 'S3'], ['B-08', 'P', 'S4'],
  ];

  const HOSPITALS = [
    { id: 'H1', name: 'Köp ugurly hassahana (şertli)', profile: 'umumy', pos: { lat: 37.9350, lng: 58.3750 } },
    { id: 'H2', name: 'Çagalar hassahanasy (şertli)',  profile: 'caga',  pos: { lat: 37.9650, lng: 58.3300 } },
    { id: 'H3', name: 'Ýürek merkezi (şertli)',         profile: 'yurek', pos: { lat: 37.9550, lng: 58.4100 } },
    { id: 'H4', name: 'Şikes merkezi (şertli)',         profile: 'umumy', pos: { lat: 37.9780, lng: 58.3900 } },
  ];

  // Gaýtalanýan (seeded) tötänleýin sanlar — her gezek şol bir taryhy maglumat
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function pick(r, weighted) {
    const total = weighted.reduce((s, w) => s + w[1], 0);
    let x = r() * total;
    for (const [v, w] of weighted) { if ((x -= w) <= 0) return v; }
    return weighted[weighted.length - 1][0];
  }

  // Soňky 7 günüň sintetik çagyryş taryhy (statistika we ýylylyk kartasy üçin)
  function generateHistory() {
    const r = rng(2026);
    const hotspots = [[37.938, 58.385], [37.960, 58.330], [37.925, 58.420], [37.975, 58.370], [37.950, 58.300]];
    const hourW = [1,1,1,1,1,1,2,3,4,4,4,4,4,4,4,4,4,5,5,5,4,3,2,1].map((w, h) => [h, w]);
    const catW = [['yurek', 14], ['dem', 10], ['insult', 6], ['yol', 9], ['sikes', 16], ['zaher', 5], ['dogrus', 4], ['gyzzyrma', 22], ['beyleki', 14]];
    const out = [];
    for (let day = 0; day < 7; day++) {
      const n = 22 + Math.floor(r() * 10);
      for (let i = 0; i < n; i++) {
        const cat = pick(r, catW);
        const base = { yurek: 1, dem: 1, insult: 1, yol: 1, sikes: 2, zaher: 2, dogrus: 2, gyzzyrma: 3, beyleki: 3 }[cat];
        const priority = r() < 0.15 ? Math.max(1, base - 1) : base;
        const target = [0, 10, 20, 60][priority];
        const hs = hotspots[Math.floor(r() * hotspots.length)];
        out.push({
          day, hour: pick(r, hourW), category: cat, priority,
          responseMin: Math.round((target * (0.45 + r() * 0.8)) * 10) / 10,
          lat: hs[0] + (r() - 0.5) * 0.03, lng: hs[1] + (r() - 0.5) * 0.04,
        });
      }
    }
    return out;
  }

  function initialState() {
    return {
      version: 1,
      seq: 0,
      calls: [],
      brigades: BRIGADES.map(([id, type, st]) => {
        const s = STATIONS.find(x => x.id === st);
        return { id, type, station: st, status: 'bos', pos: { ...s.pos }, move: null, callId: null };
      }),
      hospitals: HOSPITALS,
      stations: STATIONS,
      audit: [],
      history: generateHistory(),
    };
  }

  function randomCityPoint() {
    return {
      lat: 37.905 + Math.random() * 0.085,
      lng: 58.29 + Math.random() * 0.15,
    };
  }

  function randomPhone() {
    const d = () => Math.floor(Math.random() * 10);
    return '+993 6' + (1 + Math.floor(Math.random() * 5)) + ' ' + d() + d() + ' ' + d() + d() + ' ' + d() + d();
  }

  function inCity(p) {
    return p.lat > BOUNDS.latMin && p.lat < BOUNDS.latMax && p.lng > BOUNDS.lngMin && p.lng < BOUNDS.lngMax;
  }

  root.Data = { CENTER, BOUNDS, STATIONS, BRIGADE_TYPES, HOSPITALS, initialState, randomCityPoint, randomPhone, inCity };
})(window);
