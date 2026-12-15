/* Altyn Sagat — Brigada programmasy */
(function () {
  const $ = id => document.getElementById(id);
  const S = Store.Session;
  const AUTO = 'auto';

  // ---- Giriş ----
  if (S.isDemo() || S.isAuthed('brigada')) S.setPage('brigada', 'Brigada');
  else $('login').classList.remove('hidden');
  function login() {
    if ($('lgPin').value !== '1111') { $('lgMsg').innerHTML = '<span style="color:var(--red)">PIN nädogry.</span>'; return; }
    S.login('brigada'); $('login').classList.add('hidden');
  }
  $('lgBtn').onclick = login;
  $('lgPin').onkeydown = e => { if (e.key === 'Enter') login(); };

  // ---- Brigadany saýlamak ----
  let selected = sessionStorage.getItem('as-brig') || (S.isDemo() ? AUTO : 'B-01');
  $('brigSel').innerHTML = `<option value="${AUTO}">Awtomatik</option>` +
    Store.get().brigades.map(b => `<option value="${b.id}">${b.id} · ${Data.BRIGADE_TYPES[b.type].label}</option>`).join('');
  $('brigSel').value = selected;
  $('brigSel').onchange = () => { selected = $('brigSel').value; sessionStorage.setItem('as-brig', selected); render(Store.get()); };

  function currentBrigade(state) {
    if (selected !== AUTO) return state.brigades.find(b => b.id === selected);
    const active = state.calls.filter(c => c.brigadeId && UI.ACTIVE.includes(c.status)).sort((a, b) => b.assignedAt - a.assignedAt)[0];
    return active ? state.brigades.find(b => b.id === active.brigadeId) : null;
  }

  // ---- Karta ----
  const map = UI.makeMap($('bmap'), { zoom: 13, zoomControl: false });
  const lay = L.layerGroup().addTo(map);
  let brigMarker = null, line = null, casing = null, lastFit = null, lastSrc = null;

  function drawMap(b, c) {
    lay.clearLayers(); brigMarker = null; line = null;
    const p = Store.brigadePos(b);
    const target = b.move ? b.move.to : c.pos;
    L.marker([c.pos.lat, c.pos.lng], { icon: UI.callIcon(c) }).addTo(lay);
    if (c.hospitalId) { const h = Data.HOSPITALS.find(x => x.id === c.hospitalId); L.marker([h.pos.lat, h.pos.lng], { icon: UI.hospitalIcon(h) }).addTo(lay); }
    const pts = b.move ? Routing.remaining(b.move.path, Store.moveProgress(b)).map(q => [q.lat, q.lng]) : [[p.lat, p.lng], [target.lat, target.lng]];
    casing = L.polyline(pts, { color: '#ffffff', weight: 8, opacity: .9 }).addTo(lay);
    line = L.polyline(pts, { color: c.status === 'hassahana' ? '#0a2540' : '#dc2626', weight: 5, dashArray: b.move && b.move.source ? null : '8 6' }).addTo(lay);
    brigMarker = L.marker([p.lat, p.lng], { icon: UI.brigadeIcon(b) }).addTo(lay);
    const key = c.id + c.status + (b.move && b.move.source ? ':r' : '');
    if (lastFit !== key) {
      map.invalidateSize();
      if (Dispatch.haversineKm(p, target) < 0.05) map.setView([p.lat, p.lng], 15);
      else map.fitBounds(L.latLngBounds(pts).pad(0.2));
      lastFit = key;
    }
  }

  // ---- Görkeziş ----
  function yn(v) { return v === true ? 'Hawa' : v === false ? '<b style="color:var(--red)">ÝOK</b>' : 'Näbelli'; }

  function render(state) {
    const b = currentBrigade(state);
    const c = b && b.callId && state.calls.find(x => x.id === b.callId);
    $('job').classList.toggle('hidden', !c);
    $('idle').classList.toggle('hidden', !!c);
    if (!c) {
      $('idle').innerHTML = `<div class="brig-idle"><span class="ico lg">${UI.ic(b ? 'check-circle' : 'truck-medical', true)}</span><div>`
        + (b ? `<b>${b.id} · Boş</b><span class="small">Täze tabşyryga garaşylýar</span>` : `<b>Işjeň tabşyryk ýok</b><span class="small">Dispetçer brigada bellände şu ýerde peýda bolar</span>`)
        + `</div></div>
        <div><div class="sec" style="padding:14px 0 6px;border:0"><h3>${UI.ic('truck-medical')} Ähli brigadalar</h3></div>
        <div class="brig-list">${state.brigades.map(x => `<div class="it"><span class="ico sm navy">${UI.ic('truck-medical', true)}</span><b>${x.id}</b><span class="grow muted">${Data.BRIGADE_TYPES[x.type].label}</span><span class="st-dot ${x.status}">${UI.BRIGADE_STATUS[x.status]}</span></div>`).join('')}</div></div>`;
      return;
    }
    const t = c.triage, cat = Triage.CATEGORIES[c.answers.category] || Triage.CATEGORIES.beyleki;
    $('jobHead').className = 'hd p' + t.priority;
    $('jobHead').innerHTML = `<span class="ico lg">${UI.ic(cat.icon, true)}</span><div class="grow"><b>${t.level.label}</b><div class="small" style="opacity:.85">${c.id} · ${b.id} · ${Data.BRIGADE_TYPES[b.type].label}</div></div>`;
    $('jobInfo').innerHTML = `
      ${c.textOnly ? `<div class="alert txt" style="margin-bottom:10px">${UI.ic('ear-deaf')}<span>Çagyran adamyň eşidiş ýa-da sözleýiş kynçylygy bar. Diňe ýazyşyň.</span></div>` : ''}
      <div class="kv">
        <div>Ýagdaý</div><div><b>${cat.label}</b></div>
        <div>Ýaşy</div><div>${(Triage.AGE_GROUPS[c.answers.ageGroup] || {}).label || '—'}</div>
        <div>Huşy / Demi</div><div>${yn(c.answers.conscious)} / ${yn(c.answers.breathing)}</div>
        <div>Gan akma</div><div>${c.answers.heavyBleeding ? '<b style="color:var(--red)">GÜÝÇLI</b>' : 'Ýok'}</div>
        ${c.note ? `<div>Bellik</div><div>${UI.esc(c.note)}</div>` : ''}
        <div>Ýagdaýy</div><div>${UI.CALL_STATUS[c.status]}</div>
      </div>`;
    drawMap(b, c);

    let acts = '';
    if (c.status === 'bellenildi') acts = `<button class="btn red block" data-a="depart">${UI.ic('siren-on', true)} Kabul et we ýola çyk</button>`;
    if (c.status === 'yolda') acts = `<button class="btn block" data-a="arrive" id="btnArrive">${UI.ic('marker', true)} Ýerine ýetdim</button>`;
    if (c.status === 'yerinde') {
      const rec = Dispatch.recommendHospital(c, state.hospitals);
      acts = `<div class="alert info">${UI.ic('hospital')}<span>Teklip edilýän hassahana: <b>${rec.name}</b></span></div>
        <select id="hospSel">${state.hospitals.map(h => `<option value="${h.id}" ${h.id === rec.id ? 'selected' : ''}>${h.name}</option>`).join('')}</select>
        <button class="btn block" data-a="transport">${UI.ic('hospital', true)} Hassahana äkit · öňünden habar ber</button>
        <button class="btn green block" data-a="complete">${UI.ic('check-circle', true)} Ýerinde kömek berildi — tamamla</button>`;
    }
    if (c.status === 'hassahana') acts = `<button class="btn green block" data-a="complete">${UI.ic('check-circle', true)} Hassa tabşyryldy — tamamla</button>`;
    $('actions').innerHTML = acts;
    tick();
  }

  $('actions').onclick = e => {
    const a = e.target.closest('[data-a]'); if (!a) return;
    const b = currentBrigade(Store.get()); if (!b || !b.callId) return;
    const id = b.callId;
    if (a.dataset.a === 'depart') Store.Actions.depart(id);
    if (a.dataset.a === 'arrive') Store.Actions.arrive(id);
    if (a.dataset.a === 'transport') Store.Actions.transport(id, $('hospSel').value);
    if (a.dataset.a === 'complete') Store.Actions.complete(id);
  };

  function tick() {
    const state = Store.get();
    const b = currentBrigade(state);
    const c = b && b.callId && state.calls.find(x => x.id === b.callId);
    if (!c) return;
    const p = Store.brigadePos(b);
    if (brigMarker) brigMarker.setLatLng([p.lat, p.lng]);
    if (line && b.move) {
      const rest = Routing.remaining(b.move.path, Store.moveProgress(b)).map(q => [q.lat, q.lng]);
      line.setLatLngs(rest); casing.setLatLngs(rest);
    }
    const k = Store.moveProgress(b);
    let html = '';
    if (k != null) {
      const left = Math.max(0, b.move.etaMin * (1 - k));
      const src = b.move.source ? (b.move.source === 'OSRM' ? b.move.km + ' km · köçeler boýunça' : b.move.km + ' km · göni çyzyk') : 'ugur hasaplanýar…';
      html = `<div class="row" style="margin-bottom:6px"><span class="grow small muted">${UI.ic('route')} ${c.status === 'hassahana' ? 'Hassahana çenli' : 'Ýere çenli'} · ${src}</span><b class="num">≈ ${Math.ceil(left)} min</b></div><div class="progress"><div style="width:${Math.round(k * 100)}%"></div></div>`;
      const btn = $('btnArrive');
      if (btn) btn.className = k >= 1 ? 'btn gold block' : 'btn block';
    } else if (c.status === 'bellenildi') {
      html = `<div class="alert danger">${UI.ic('bell-ring')}<span><b>Täze tabşyryk!</b> ETA ≈ ${Math.ceil(c.etaMin)} min. Kabul ediň.</span></div>`;
    }
    $('etaWrap').innerHTML = html;
  }

  Store.subscribe(render);
  setInterval(tick, 500);
})();
