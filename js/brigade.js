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
  $('brigSel').innerHTML = `<option value="${AUTO}">Awtomatik (soňky bellenen)</option>` +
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
  let brigMarker = null, line = null, lastFit = null;

  function drawMap(b, c) {
    lay.clearLayers(); brigMarker = null; line = null;
    const p = Store.brigadePos(b);
    const target = b.move ? b.move.to : c.pos;
    L.marker([c.pos.lat, c.pos.lng], { icon: UI.callIcon(c) }).addTo(lay);
    if (c.hospitalId) { const h = Data.HOSPITALS.find(x => x.id === c.hospitalId); L.marker([h.pos.lat, h.pos.lng], { icon: UI.hospitalIcon(h) }).addTo(lay); }
    line = L.polyline([[p.lat, p.lng], [target.lat, target.lng]], { color: '#d62839', weight: 4, dashArray: '8 6' }).addTo(lay);
    brigMarker = L.marker([p.lat, p.lng], { icon: UI.brigadeIcon(b) }).addTo(lay);
    const key = c.id + c.status;
    if (lastFit !== key) { map.invalidateSize(); map.fitBounds(L.latLngBounds([[p.lat, p.lng], [target.lat, target.lng]]).pad(0.35)); lastFit = key; }
  }

  // ---- Görkeziş ----
  function yn(v) { return v === true ? 'Hawa' : v === false ? '<b style="color:var(--red)">ÝOK</b>' : 'Näbelli'; }

  function render(state) {
    const b = currentBrigade(state);
    const c = b && b.callId && state.calls.find(x => x.id === b.callId);
    $('job').classList.toggle('hidden', !c);
    $('idle').classList.toggle('hidden', !!c);
    if (!c) {
      $('idle').innerHTML = (b ? `<div class="brig-status bos">${b.id} · BOŞ<div class="small" style="font-weight:500">Täze çagyryşa garaşylýar</div></div>`
        : `<div class="brig-status bos">Işjeň çagyryş ýok<div class="small" style="font-weight:500">Dispetçer brigada bellände şu ýerde peýda bolar</div></div>`)
        + `<div class="sec"><h3>Ähli brigadalar</h3>${state.brigades.map(x => `<div class="row small" style="padding:4px 0"><span class="mk-brig st-${x.status}">🚑 ${x.id}<small>${x.type}</small></span><span class="grow">${Data.BRIGADE_TYPES[x.type].label}</span><b>${UI.BRIGADE_STATUS[x.status]}</b></div>`).join('')}</div>`;
      return;
    }
    const t = c.triage, cat = Triage.CATEGORIES[c.answers.category] || Triage.CATEGORIES.beyleki;
    $('jobHead').className = 'hd p' + t.priority;
    $('jobHead').innerHTML = `<div><b>${t.level.label}</b><div class="small">${c.id} · ${b.id} (${Data.BRIGADE_TYPES[b.type].label})</div></div><div style="font-size:30px">${cat.icon}</div>`;
    $('jobInfo').innerHTML = `
      ${c.textOnly ? '<div class="alert txt" style="margin-bottom:6px">🧏 Çagyran adamyň eşidiş/sözleýiş kynçylygy bar — ýazmaça aragatnaşyk.</div>' : ''}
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
    if (c.status === 'bellenildi') acts = `<button class="btn red block" data-a="depart">✔ Kabul et we ýola çyk</button>`;
    if (c.status === 'yolda') acts = `<button class="btn block" data-a="arrive" id="btnArrive">📍 Ýerine ýetdim</button>`;
    if (c.status === 'yerinde') {
      const rec = Dispatch.recommendHospital(c, state.hospitals);
      acts = `<div class="alert info">Teklip edilýän hassahana: <b>${rec.name}</b></div>
        <select id="hospSel">${state.hospitals.map(h => `<option value="${h.id}" ${h.id === rec.id ? 'selected' : ''}>${h.name}</option>`).join('')}</select>
        <button class="btn block" data-a="transport">🏥 Hassahana äkit (öňünden habar berilýär)</button>
        <button class="btn green block" data-a="complete">✔ Ýerinde kömek berildi — tamamla</button>`;
    }
    if (c.status === 'hassahana') acts = `<button class="btn green block" data-a="complete">✔ Hassa tabşyryldy — tamamla</button>`;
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
    if (line && b.move) line.setLatLngs([[p.lat, p.lng], [b.move.to.lat, b.move.to.lng]]);
    const k = Store.moveProgress(b);
    let html = '';
    if (k != null) {
      const left = Math.max(0, b.move.etaMin * (1 - k));
      html = `<div class="row"><b class="grow">${c.status === 'hassahana' ? 'Hassahana çenli' : 'Ýere çenli'}</b><b>≈ ${Math.ceil(left)} min</b></div><div class="progress"><div style="width:${Math.round(k * 100)}%"></div></div>`;
      const btn = $('btnArrive');
      if (btn) btn.className = k >= 1 ? 'btn gold block' : 'btn block';
    } else if (c.status === 'bellenildi') {
      html = `<div class="alert warn">Täze tabşyryk! ETA ≈ ${Math.ceil(c.etaMin)} min. Kabul ediň.</div>`;
    }
    $('etaWrap').innerHTML = html;
  }

  Store.subscribe(render);
  setInterval(tick, 500);
})();
