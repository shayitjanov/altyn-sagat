/*
 * Altyn Sagat — Internetsiz ýagdaý üçin SMS kodlaýjy
 *
 * Internet ýok bolsa, programma çagyryşy gysga SMS görnüşinde 03 belgisine iberýär.
 * Mysal: 03AS;37.95123;58.38012;yurek;K0;D1;G0;Y4;T1
 *   K — huşy (1 bar / 0 ýok / ? näbelli), D — dem alşy, G — güýçli gan akma,
 *   Y — ýaş topary (1 bäbek, 2 çaga, 3 uly, 4 ýaşuly), T — diňe tekst (eşidiş kynçylygy)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Sms = factory();
})(typeof self !== 'undefined' ? self : this, function () {

  const AGES = ['bebek', 'caga', 'uly', 'garry'];
  const tri = v => v === true ? '1' : v === false ? '0' : '?';
  const untri = s => s === '1' ? true : s === '0' ? false : null;

  function encode(c) {
    const a = c.answers;
    return [
      '03AS',
      c.pos.lat.toFixed(5),
      c.pos.lng.toFixed(5),
      a.category,
      'K' + tri(a.conscious),
      'D' + tri(a.breathing),
      'G' + (a.heavyBleeding ? '1' : '0'),
      'Y' + (AGES.indexOf(a.ageGroup) + 1),
      'T' + (c.textOnly ? '1' : '0'),
    ].join(';');
  }

  function decode(s) {
    const p = String(s).trim().split(';');
    if (p.length !== 9 || p[0] !== '03AS') return null;
    const lat = parseFloat(p[1]), lng = parseFloat(p[2]);
    if (!isFinite(lat) || !isFinite(lng)) return null;
    return {
      pos: { lat, lng },
      answers: {
        category: p[3],
        conscious: untri(p[4].slice(1)),
        breathing: untri(p[5].slice(1)),
        heavyBleeding: p[6].slice(1) === '1',
        ageGroup: AGES[parseInt(p[7].slice(1), 10) - 1] || 'uly',
      },
      textOnly: p[8].slice(1) === '1',
    };
  }

  return { encode, decode };
});
