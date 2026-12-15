/* Altyn Sagat — umumy interfeýs kömekçileri */
(function (root) {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');

  // Flaticon UIcons: ic('heart') → regular-rounded, ic('heart', true) → solid-rounded
  const ic = (name, solid) => `<i class="fi fi-${solid ? 'sr' : 'rr'}-${name}"></i>`;
  const PRIO_TONE = { 1: 'red', 2: 'amber', 3: 'green' };

  const UI = {
    esc, ic, PRIO_TONE,
    fmtTime(t) { const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); },
    ago(t) { const s = Math.max(0, Math.floor((Date.now() - t) / 1000)); return pad(Math.floor(s / 60)) + ':' + pad(s % 60); },

    CALL_STATUS: {
      taze: 'Täze — garaşýar', bellenildi: 'Brigada bellenildi', yolda: 'Brigada ýolda', yerinde: 'Brigada ýerinde',
      hassahana: 'Hassahana äkidilýär', tamamlandy: 'Tamamlandy', yatyryldy: 'Ýatyryldy',
    },
    BRIGADE_STATUS: { bos: 'Boş', bellenildi: 'Bellenildi', yolda: 'Ýolda', yerinde: 'Ýerinde', hassahana: 'Hassahana' },
    ACTIVE: ['taze', 'bellenildi', 'yolda', 'yerinde', 'hassahana'],

    makeMap(el, opts = {}) {
      const m = L.map(el, { zoomControl: opts.zoomControl !== false, attributionControl: true })
        .setView([Data.CENTER.lat, Data.CENTER.lng], opts.zoom || 13);
      const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18, attribution: '© OpenStreetMap',
      }).addTo(m);
      // Internet ýok bolsa: karta fony çyzgy görnüşinde, bellikler işlemegini dowam edýär
      let errors = 0;
      tiles.on('tileerror', () => { if (++errors === 3) el.classList.add('map-offline'); });
      return m;
    },

    callIcon(c) {
      const cat = Triage.CATEGORIES[c.answers.category] || Triage.CATEGORIES.beyleki;
      return L.divIcon({
        className: '', iconSize: [34, 34], iconAnchor: [17, 17],
        html: `<div class="mk-call p${c.triage.priority} ${c.status === 'taze' ? 'pulse' : ''}">${ic(cat.icon, true)}</div>`,
      });
    },
    brigadeIcon(b, highlight) {
      return L.divIcon({
        className: '', iconSize: [78, 28], iconAnchor: [39, 14],
        html: `<div class="mk-brig st-${b.status} ${highlight ? 'hl' : ''}">${ic('truck-medical', true)} ${b.id}<small>${b.type}</small></div>`,
      });
    },
    hospitalIcon(h) {
      return L.divIcon({ className: '', iconSize: [28, 28], iconAnchor: [14, 14], html: `<div class="mk-hosp">${ic('hospital', true)}</div>` });
    },
    stationIcon(s) {
      return L.divIcon({ className: '', iconSize: [24, 24], iconAnchor: [12, 12], html: `<div class="mk-station">${ic('house-medical', true)}</div>` });
    },

    priorityBadge(t) {
      return `<span class="badge p${t.priority}">${t.level.short}${t.overridden ? ' ' + ic('pencil') : ''}</span>`;
    },

    // Ilkinji kömek boýunça umumy görkezmeler (hassa garaşýan wagty)
    firstAid(answers) {
      const A = {
        cpr: { title: 'Ýürek-öýken reanimasiýasy', steps: [
          'Töweregiň howpsuzdygyna göz ýetiriň.',
          'Hassany gaty ýüzde arkan ýatyryň.',
          'Elleriňizi döşüň ortasyna biri-biriniň üstünden goýuň.',
          'Minutda 100–120 gezek, 5–6 sm çuňluga güýçli basyň.',
          'Brigada gelýänçä ýa-da hassa dem alyp başlaýança bes etmäň.',
          'Golaýda defibrillýator (AED) bar bolsa, ulanyň.',
        ] },
        gan: { title: 'Güýçli gan akma', steps: [
          'Ýarany arassa mata bilen berk basyň.',
          'Basyşy goýbermäň; mata ýaş bolsa, üstünden täzesini goýuň.',
          'Mümkin bolsa, şikesli eli/aýagy ýürekden ýokary galdyryň.',
          'Hassany ýyly saklaň we rahatlandyryň.',
        ] },
        yurek: { title: 'Ýürek / döş agyrysy', steps: [
          'Hassany ýarym oturdyp, rahat ýagdaýda saklaň.',
          'Ýakasyny we guşagyny gowşadyň, arassa howa beriň.',
          'Hassany ýöretmäň we ýeke goýmaň.',
          'Kabul edýän dermanlary barada brigada habar beriň.',
        ] },
        dem: { title: 'Dem alyş kynçylygy', steps: [
          'Hassany oturdyň we birneme öňe egdiriň. Ýatyrmaň.',
          'Penjiräni açyň, gysýan eşikleri gowşadyň.',
          'Lukman ýazan inhalýatory bar bolsa, ulanmaga kömek ediň.',
        ] },
        insult: { title: 'Insult alamatlary', steps: [
          'Alamatlaryň BAŞLAN WAGTYNY ýazyp goýuň. Lukmanlar muny bejergi üçin bilmeli.',
          'Iýmit, suw ýa-da derman bermäň.',
          'Gusýan bolsa, hassany gapdalyna ýatyryň.',
          'Hassany ýeke goýmaň.',
        ] },
        yol: { title: 'Ýol-ulag hadysasy', steps: [
          'Ilki öz howpsuzlygyňyzy üpjün ediň (ulaglardan, ýangyn howpundan).',
          'Howp abanmasa, agyr şikesli hassany hereket etdirmäň (onurga!).',
          'Gan akýan ýere arassa mata bilen basyň.',
        ] },
        sikes: { title: 'Şikes / ýykylma', steps: [
          'Şikesli ýeri hereketsiz saklaň.',
          'Çişen ýere mata arkaly sowuk goýuň.',
          'Açyk ýarany arassa mata bilen ýapyň.',
        ] },
        zaher: { title: 'Zäherlenme', steps: [
          'Näme bilen zäherlenendigini anyklaň, gaplaryny saklaň.',
          'Lukmanyň görkezmesi bolmasa, gusdurmaň.',
          'Huşsuz bolsa, gapdalyna ýatyryň.',
        ] },
        dogrus: { title: 'Çaga dogurmak', steps: [
          'Ejäni rahat ýagdaýda ýatyryň ýa-da oturdyň.',
          'Arassa mata we ýyly örtük taýýarlaň.',
          'Gysyşlaryň aralygyny we dowamlylygyny belläň.',
        ] },
        gyzzyrma: { title: 'Ýokary gyzgyn', steps: [
          'Ýeňil geýindiriň, otagy salkyn saklaň.',
          'Köp suwuklyk içiriň (huşy ýerinde bolsa).',
          'Gyzgyny ölçäň we wagtyny ýazyň.',
          'Çagada gysma (titreme) bolsa, derrew dispetçere habar beriň.',
        ] },
        beyleki: { title: 'Umumy maslahat', steps: [
          'Hassany rahat we howpsuz ýagdaýda saklaň.',
          'Ýagdaý üýtgese, derrew dispetçere ýazyň.',
        ] },
      };
      const list = [];
      if (answers.breathing === false || (answers.conscious === false && answers.breathing !== true)) list.push(A.cpr);
      if (answers.heavyBleeding) list.push(A.gan);
      list.push(A[answers.category] || A.beyleki);
      return list;
    },
  };

  root.UI = UI;
})(window);
