/*
 * Altyn Sagat — Ýol boýunça ugur meýilleşdiriş (OSRM + OpenStreetMap)
 *
 * Brigada göni çyzyk boýunça däl-de, hakyky köçeler boýunça hereket edýär.
 * Prototip açyk OSRM demo serwerini ulanýar; hakyky ulgamda OSRM (açyk çeşme)
 * ýurt içindäki serwerde gurnalýar — hassanyň ýerleşişi daşary çykmaýar.
 * Internet ýok bolsa: göni çyzyk + ýol koeffisiýenti (awtomatik ätiýaçlyk).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dispatch.js'));
  else root.Routing = factory(root.Dispatch);
})(typeof self !== 'undefined' ? self : this, function (Dispatch) {

  const OSRM = 'https://router.project-osrm.org';
  const TIMEOUT_MS = 4000;
  const SIREN_FACTOR = 0.85;   // signal bilen hereket: adaty awtoulagdan ~15% çalt
  const routeCache = new Map(), tableCache = new Map();

  const key = p => p.lng.toFixed(5) + ',' + p.lat.toFixed(5);

  async function getJson(url) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = ctl && setTimeout(() => ctl.abort(), TIMEOUT_MS);
    try {
      const r = await fetch(url, ctl ? { signal: ctl.signal } : undefined);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      if (d.code !== 'Ok') throw new Error(d.code);
      return d;
    } finally { if (t) clearTimeout(t); }
  }

  // Ýol wagty (min): OSRM dowamlylygy × signal × ýol hereketi + taýýarlyk
  function roadMinutes(durationSec, hour) {
    return Math.round((1 + durationSec / 60 * SIREN_FACTOR * Dispatch.trafficFactor(hour)) * 10) / 10;
  }

  function straight(from, to, hour) {
    return {
      path: [{ ...from }, { ...to }],
      km: Math.round(Dispatch.haversineKm(from, to) * 1.35 * 10) / 10,
      min: Dispatch.etaMinutes(from, to, hour),
      source: 'LINE',
    };
  }

  // Bir ugur: A → B (köçeler boýunça)
  async function route(from, to, hour) {
    const k = key(from) + ';' + key(to);
    if (routeCache.has(k)) return withMinutes(routeCache.get(k), hour);
    try {
      const d = await getJson(`${OSRM}/route/v1/driving/${k}?overview=full&geometries=geojson`);
      const r = d.routes[0];
      const raw = {
        path: [{ ...from }, ...r.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })), { ...to }],
        km: Math.round(r.distance / 100) / 10, durationSec: r.duration, source: 'OSRM',
      };
      routeCache.set(k, raw);
      return withMinutes(raw, hour);
    } catch (e) {
      return straight(from, to, hour);
    }
  }
  function withMinutes(raw, hour) { return { ...raw, min: roadMinutes(raw.durationSec, hour) }; }

  // Köp brigada → bir nokat: ähli ýol wagtlary bir soragda (OSRM table)
  async function table(sources, dest, hour) {
    const k = sources.map(key).join(';') + '>' + key(dest);
    let raw = tableCache.get(k);
    if (!raw) {
      try {
        const coords = [key(dest), ...sources.map(key)].join(';');
        const d = await getJson(`${OSRM}/table/v1/driving/${coords}?destinations=0&annotations=duration,distance`);
        raw = sources.map((_, i) => ({ sec: d.durations[i + 1][0], m: d.distances[i + 1][0] }));
        tableCache.set(k, raw);
      } catch (e) { return null; }
    }
    return raw.map(x => (x.sec == null ? null : { min: roadMinutes(x.sec, hour), km: Math.round(x.m / 100) / 10 }));
  }

  // Ugur boýunça k (0..1) bölegindäki nokat — aralyk boýunça deň ölçegli
  function measure(path) {
    if (path._cum) return path._cum;
    const cum = [0];
    for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Dispatch.haversineKm(path[i - 1], path[i]));
    Object.defineProperty(path, '_cum', { value: cum, enumerable: false });
    return cum;
  }
  function locate(path, k) {
    const cum = measure(path), total = cum[cum.length - 1];
    if (!total || k <= 0) return { i: 0, p: path[0] };
    if (k >= 1) return { i: path.length - 1, p: path[path.length - 1] };
    const target = total * k;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < target) i++;
    const seg = cum[i] - cum[i - 1];
    return { i, p: Dispatch.lerp(path[i - 1], path[i], seg ? (target - cum[i - 1]) / seg : 0) };
  }
  const along = (path, k) => locate(path, k).p;
  function remaining(path, k) {
    const { i, p } = locate(path, k);
    return [p, ...path.slice(i)];
  }

  return { route, table, along, remaining, straight, roadMinutes };
});
