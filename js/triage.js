/*
 * Altyn Sagat — Triage (çagyryşyň ileri tutma derejesini kesgitlemek)
 *
 * DÜZGÜNE ESASLANAN KÖMEKÇI GURAL. Kliniki taýdan tassyklanmadyk.
 * Netije diňe teklip bolup, gutarnykly karary hemişe dispetçer (lukman) kabul edýär.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Triage = factory();
})(typeof self !== 'undefined' ? self : this, function () {

  const CATEGORIES = {
    yurek:    { label: 'Ýürek / döş agyrysy',      icon: 'heart', base: 1, resus: true },
    dem:      { label: 'Dem alyş kynçylygy',       icon: 'lungs', base: 1, resus: true },
    insult:   { label: 'Insult alamatlary',        icon: 'brain', base: 1, resus: true },
    yol:      { label: 'Ýol-ulag hadysasy',        icon: 'car-crash', base: 1, resus: false },
    sikes:    { label: 'Şikes / ýykylma',          icon: 'band-aid', base: 2, resus: false },
    zaher:    { label: 'Zäherlenme',               icon: 'flask-poison', base: 2, resus: false },
    dogrus:   { label: 'Çaga dogurmak',            icon: 'person-pregnant', base: 2, resus: false },
    gyzzyrma: { label: 'Ýokary gyzgyn',            icon: 'temperature-high', base: 3, resus: false },
    beyleki:  { label: 'Beýleki',                  icon: 'interrogation', base: 3, resus: false },
  };

  const AGE_GROUPS = {
    bebek: { label: 'Bäbek (1 ýaşa çenli)', icon: 'baby' },
    caga:  { label: 'Çaga (1–14)',          icon: 'child-head' },
    uly:   { label: 'Uly adam (15–64)',     icon: 'user' },
    garry: { label: 'Ýaşuly (65+)',         icon: 'person-walking-with-cane' },
  };

  const LEVELS = {
    1: { label: 'Gyzyl — ömre howp',      short: 'GYZYL', color: '#dc2626', targetMin: 10 },
    2: { label: 'Sary — gyssagly',        short: 'SARY',  color: '#d97706', targetMin: 20 },
    3: { label: 'Ýaşyl — gyssagly däl',   short: 'ÝAŞYL', color: '#16a34a', targetMin: 60 },
  };

  function assess(a) {
    const cat = CATEGORIES[a.category] || CATEGORIES.beyleki;
    let priority = cat.base;
    const reasons = [cat.label + ' (esasy dereje: ' + cat.base + ')'];
    let needsResus = cat.resus;

    if (a.breathing === false) { priority = 1; needsResus = true; reasons.push('Dem almaýar'); }
    if (a.conscious === false) { priority = 1; needsResus = true; reasons.push('Huşsuz'); }
    if (a.heavyBleeding) { priority = 1; needsResus = true; reasons.push('Güýçli gan akma'); }

    if (a.conscious == null || a.breathing == null) {
      if (priority > 2) priority = 2;
      reasons.push('Käbir jogaplar näbelli — dispetçer anyklamaly');
    }

    if (a.ageGroup === 'bebek' && priority > 1) { priority -= 1; reasons.push('Bäbek — dereje ýokarlandyryldy'); }
    if (a.ageGroup === 'garry' && priority === 3) { priority = 2; reasons.push('Ýaşuly — dereje ýokarlandyryldy'); }

    if (priority !== 1) needsResus = false;

    return {
      priority,
      level: LEVELS[priority],
      needsResus,
      pediatric: a.ageGroup === 'bebek' || a.ageGroup === 'caga',
      reasons,
    };
  }

  return { CATEGORIES, AGE_GROUPS, LEVELS, assess };
});
