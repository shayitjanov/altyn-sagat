/*
 * Altyn Sagat — Brigada saýlamagyň we ugur wagtyny (ETA) hasaplamagyň algoritmi
 *
 * Bu algoritm diňe TEKLIP berýär. Brigadany bellemek baradaky karary dispetçer kabul edýär.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Dispatch = factory();
})(typeof self !== 'undefined' ? self : this, function () {

  const ROAD_FACTOR = 1.35;     // göni çyzykdan ýol uzynlygyna geçiş koeffisiýenti
  const BASE_SPEED_KMH = 45;    // signal bilen şäher içinde ortaça tizlik
  const PREP_MIN = 1;           // brigadanyň ýola çykmagyna taýýarlyk

  function haversineKm(a, b) {
    const R = 6371, toRad = d => d * Math.PI / 180;
    const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  // Ýol hereketiniň ýagdaýy (dykyz sagatlar)
  function trafficFactor(hour) {
    if ((hour >= 7 && hour < 10) || (hour >= 17 && hour < 20)) return 1.4;
    if (hour >= 22 || hour < 6) return 0.8;
    return 1.0;
  }

  function trafficLabel(hour) {
    const f = trafficFactor(hour);
    return f > 1 ? 'Dykyz hereket' : f < 1 ? 'Ýol boş (gije)' : 'Adaty hereket';
  }

  function etaMinutes(from, to, hour) {
    const km = haversineKm(from, to) * ROAD_FACTOR;
    const speed = BASE_SPEED_KMH / trafficFactor(hour);
    return Math.round((PREP_MIN + km / speed * 60) * 10) / 10;
  }

  // road: { brigadeId: { min, km } } — köçeler boýunça hasaplanan wagt (OSRM); ýok bolsa göni çyzyk bahasy
  function recommend(call, brigades, hour, road) {
    const t = call.triage;
    return brigades
      .filter(b => b.status === 'bos')
      .map(b => {
        const r = road && road[b.id];
        const eta = r ? r.min : etaMinutes(b.pos, call.pos, hour);
        let score = eta;
        const why = [r ? 'Ýol boýunça ' + r.km + ' km · ' + eta.toFixed(1) + ' min' : 'ETA ' + eta.toFixed(1) + ' min (çaklama)'];
        if (t.needsResus) {
          if (b.type === 'R') why.push('Reanimasiýa brigadasy — gerekli');
          else { score += 5; why.push('Reanimasiýa enjamy ýok (+5)'); }
        } else if (b.type === 'R' && t.priority >= 2) {
          score += 3; why.push('Reanimasiýa brigadasyny agyr ýagdaýlar üçin saklamak (+3)');
        }
        if (t.pediatric && b.type === 'P') { score -= 2; why.push('Pediatrik brigada (−2)'); }
        return { brigade: b, eta, score: Math.round(score * 10) / 10, why };
      })
      .sort((x, y) => x.score - y.score)
      .slice(0, 3);
  }

  // Hassahana teklibi: ýagdaýa laýyk iň ýakyn
  function recommendHospital(call, hospitals) {
    const t = call.triage, cat = call.answers.category;
    return hospitals
      .map(h => {
        let score = haversineKm(call.pos, h.pos);
        if (t.pediatric && h.profile === 'caga') score -= 3;
        // Ýürek hassasy ýöriteleşdirilen merkeze gönüden-göni (şäher içinde ~8 km çenli artykmaçlyk)
        if (cat === 'yurek' && h.profile === 'yurek') score -= 8;
        if (!t.pediatric && h.profile === 'caga') score += 50;
        return { hospital: h, score };
      })
      .sort((a, b) => a.score - b.score)[0].hospital;
  }

  function lerp(a, b, k) {
    return { lat: a.lat + (b.lat - a.lat) * k, lng: a.lng + (b.lng - a.lng) * k };
  }

  return { haversineKm, trafficFactor, trafficLabel, etaMinutes, recommend, recommendHospital, lerp };
});
