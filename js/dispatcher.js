/* Altyn Sagat — Dispetçer paneli */
(function () {
  const $ = id => document.getElementById(id);
  const S = Store.Session;
  let selectedId = null, lastCount = null;

  // ---- Giriş (rola esaslanan elýeterlilik) ----
  if (S.isDemo()) S.setPage('dispetcer', 'Dispetçer (demo)');
  else if (S.isAuthed('dispetcer')) S.setPage('dispetcer', sessionStorage.getItem('as-disp-name') || 'Dispetçer');
  else $('login').classList.remove('hidden');
  $('lgBtn').onclick = login;
  $('lgPin').onkeydown = e => { if (e.key === 'Enter') login(); };
  function login() {
    if ($('lgPin').value !== '0303') { $('lgMsg').innerHTML = '<span style="color:var(--red)">PIN nädogry.</span>'; return; }
    const name = $('lgName').value.trim().slice(0, 40) || 'Dispetçer';
    S.login('dispetcer'); sessionStorage.setItem('as-disp-name', name);
    S.setPage('dispetcer', name);
    $('login').classList.add('hidden');
  }

  // ---- Karta ----
  const map = UI.makeMap($('map'), { zoom: 13 });
  setTimeout(() => map.invalidateSize(), 300);
  addEventListener('resize', () => map.invalidateSize());
  const layers = { calls: {}, brigades: {}, lines: L.layerGroup().addTo(map), rec: L.layerGroup().addTo(map) };
  const hospLayer = L.layerGroup().addTo(map);
  const heatLayer = L.layerGroup();
  Data.HOSPITALS.forEach(h => L.marker([h.pos.lat, h.pos.lng], { icon: UI.hospitalIcon(h) }).bindTooltip(h.name).addTo(hospLayer));
  Data.STATIONS.forEach(s => L.marker([s.pos.lat, s.pos.lng], { icon: UI.stationIcon(s) }).bindTooltip(s.name).addTo(hospLayer));

  $('tHosp').onclick = () => { const on = map.hasLayer(hospLayer); on ? map.removeLayer(hospLayer) : hospLayer.addTo(map); $('tHosp').classList.toggle('on', !on); };
  $('tHeat').onclick = () => {
    const on = map.hasLayer(heatLayer);
    if (!on && !heatLayer.getLayers().length) {
      Store.get().history.forEach(h => L.circle([h.lat, h.lng], { radius: 260, stroke: false, fillColor: h.priority === 1 ? '#dc2626' : '#d97706', fillOpacity: 0.12 }).addTo(heatLayer));
    }
    on ? map.removeLayer(heatLayer) : heatLayer.addTo(map);
    $('tHeat').classList.toggle('on', !on);
  };

  function syncMap(state) {
    const visible = state.calls.filter(c => UI.ACTIVE.includes(c.status));
    const ids = new Set(visible.map(c => c.id));
    Object.keys(layers.calls).forEach(id => { if (!ids.has(id)) { map.removeLayer(layers.calls[id]); delete layers.calls[id]; } });
    visible.forEach(c => {
      let m = layers.calls[c.id];
      if (!m) { m = layers.calls[c.id] = L.marker([c.pos.lat, c.pos.lng], { zIndexOffset: 500 }).addTo(map); m.on('click', () => select(c.id)); }
      m.setIcon(UI.callIcon(c));
      m.bindTooltip(c.id + ' · ' + (Triage.CATEGORIES[c.answers.category] || {}).label);
    });
    const recIds = recommendationsFor(selectedCall()).map(r => r.brigade.id);
    state.brigades.forEach(b => {
      let m = layers.brigades[b.id];
      if (!m) m = layers.brigades[b.id] = L.marker([b.pos.lat, b.pos.lng], { zIndexOffset: 1000 }).addTo(map);
      m.setIcon(UI.brigadeIcon(b, recIds.includes(b.id)));
      m.bindTooltip(b.id + ' · ' + Data.BRIGADE_TYPES[b.type].label + ' · ' + UI.BRIGADE_STATUS[b.status]);
    });
    moveTick();
  }

  function moveTick() {
    const state = Store.get();
    layers.lines.clearLayers();
    state.brigades.forEach(b => {
      const p = Store.brigadePos(b);
      layers.brigades[b.id] && layers.brigades[b.id].setLatLng([p.lat, p.lng]);
      if (b.move) {
        // Galan ýol — köçeler boýunça (OSRM), ýa-da ugur gelýänçä göni çyzyk
        const rest = Routing.remaining(b.move.path, Store.moveProgress(b)).map(q => [q.lat, q.lng]);
        L.polyline(rest, { color: '#ffffff', weight: 7, opacity: .9 }).addTo(layers.lines);
        L.polyline(rest, { color: b.status === 'hassahana' ? '#0a2540' : '#dc2626', weight: 4, dashArray: b.move.source ? null : '6 8' }).addTo(layers.lines);
      }
    });
    layers.rec.clearLayers();
    const c = selectedCall();
    const recs = recommendationsFor(c);
    if (c && recs[0]) {
      const from = recs[0].brigade.pos, key = c.id + '>' + recs[0].brigade.id;
      const pv = previews[key];
      const pts = pv ? pv.path.map(q => [q.lat, q.lng]) : [[from.lat, from.lng], [c.pos.lat, c.pos.lng]];
      L.polyline(pts, { color: '#ffffff', weight: 8, opacity: .85 }).addTo(layers.rec);
      L.polyline(pts, { color: '#e0a100', weight: 5, opacity: .95, dashArray: pv ? null : '2 8' }).addTo(layers.rec);
      if (!pv && !pending.has(key)) {
        pending.add(key);
        Routing.route(from, c.pos, Store.hourNow()).then(r => { previews[key] = r; pending.delete(key); moveTick(); });
      }
    }
  }
  const previews = {}, roadTimes = {}, pending = new Set();

  // ---- Kömekçiler ----
  const selectedCall = () => selectedId && Store.call(selectedId);
  // Ähli boş brigadalardan hassa çenli köçeler boýunça wagt — bir OSRM soragy bilen
  function recommendationsFor(c) {
    if (!c || c.status !== 'taze') return [];
    const free = Store.get().brigades.filter(b => b.status === 'bos').map(b => ({ ...b, pos: Store.brigadePos(b) }));
    const key = c.id + ':' + free.map(b => b.id).join(',');
    if (!roadTimes[key] && !pending.has(key)) {
      pending.add(key);
      Routing.table(free.map(b => b.pos), c.pos, Store.hourNow()).then(res => {
        pending.delete(key);
        roadTimes[key] = {};
        if (res) free.forEach((b, i) => { if (res[i]) roadTimes[key][b.id] = res[i]; });
        renderAll(Store.get());
      });
    }
    const road = roadTimes[key];
    return Dispatch.recommend(c, free, Store.hourNow(), road && Object.keys(road).length ? road : null);
  }
  function roadFor(c, brigadeId) {
    const k = Object.keys(roadTimes).find(x => x.startsWith(c.id + ':'));
    return k && roadTimes[k][brigadeId];
  }
  const sortCalls = calls => calls.slice().sort((a, b) => {
    const aa = UI.ACTIVE.includes(a.status) ? 0 : 1, bb = UI.ACTIVE.includes(b.status) ? 0 : 1;
    if (aa !== bb) return aa - bb;
    if (a.status === 'taze' && b.status !== 'taze') return -1;
    if (b.status === 'taze' && a.status !== 'taze') return 1;
    return a.triage.priority - b.triage.priority || a.createdAt - b.createdAt;
  });

  function select(id) {
    selectedId = id; cancelArmed = false;
    const c = Store.call(id);
    if (c) map.panTo([c.pos.lat, c.pos.lng]);
    switchTab('call');
    renderAll(Store.get());
  }

  function beep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.25].forEach(t => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ctx.destination); g.gain.value = 0.08; o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.15); });
    } catch (e) { /* ses bolmasa-da işleýär */ }
  }

  // ---- Ýokarky görkezijiler ----
  function renderChips(state) {
    const active = state.calls.filter(c => UI.ACTIVE.includes(c.status));
    const free = state.brigades.filter(b => b.status === 'bos').length;
    const h = Store.hourNow();
    const fresh = active.filter(c => c.status === 'taze').length;
    $('chips').innerHTML = `
      <span class="chip ${fresh ? 'alert-on' : ''}">${UI.ic('bell-ring')} Täze <b>${fresh}</b></span>
      <span class="chip">${UI.ic('phone-call')} Işjeň <b>${active.length}</b></span>
      <span class="chip">${UI.ic('truck-medical')} Boş <b>${free}/${state.brigades.length}</b></span>
      <span class="chip xs">${UI.ic('traffic-light')} ${Dispatch.trafficLabel(h)}</span>
      <span class="chip xs">${UI.ic('user')} ${UI.esc(S.actor())}</span>
      <span class="chip xs">${UI.ic('shield-check')} Sintetik maglumatlar</span>`;
    $('qCount').textContent = active.length;
  }

  // ---- Nobat ----
  function renderQueue(state) {
    const showDone = $('showDone').checked;
    const list = sortCalls(state.calls).filter(c => showDone || UI.ACTIVE.includes(c.status));
    $('queue').innerHTML = list.length ? list.map(c => {
      const cat = Triage.CATEGORIES[c.answers.category] || Triage.CATEGORIES.beyleki;
      return `<div class="queue-item p${c.triage.priority} ${c.id === selectedId ? 'sel' : ''} ${c.status === 'taze' ? 'new' : ''} ${UI.ACTIVE.includes(c.status) ? '' : 'done'}" data-id="${c.id}">
        <div class="t1"><span class="row"><span class="ico sm ${UI.PRIO_TONE[c.triage.priority]}">${UI.ic(cat.icon)}</span>${c.id}</span>${UI.priorityBadge(c.triage)}</div>
        <div class="t2" style="color:var(--ink-2);font-weight:500">${cat.label}</div>
        <div class="t2"><span>${UI.ic('stopwatch')} <span class="num" data-ago="${c.createdAt}">${UI.ago(c.createdAt)}</span></span>·<span>${UI.CALL_STATUS[c.status]}</span>
          ${c.source === 'SMS' ? `<span class="tag sms">${UI.ic('message-sms')} SMS</span>` : ''}${c.textOnly ? `<span class="tag txt">${UI.ic('ear-deaf')} TEKST</span>` : ''}${c.anonymized ? `<span class="tag anon">${UI.ic('shield-check')} anonim</span>` : ''}</div>
      </div>`;
    }).join('') : `<div class="empty"><span class="ico navy">${UI.ic('headset')}</span><b style="color:var(--ink)">Işjeň çagyryş ýok</b>Raýat programmasyndan SOS iberiň ýa-da «Synag çagyryşy» basyň.</div>`;
  }
  $('queue').onclick = e => { const it = e.target.closest('.queue-item'); if (it) select(it.dataset.id); };
  $('showDone').onchange = () => renderQueue(Store.get());

  // ---- Çagyryşyň jikme-jiklikleri ----
  let cancelArmed = false, phoneShown = {};
  function yn(v) { return v === true ? 'Hawa' : v === false ? '<b style="color:var(--red)">Ýok</b>' : '<span class="muted">Näbelli</span>'; }

  function renderCall(state) {
    const c = selectedCall();
    if (!c) {
      $('callMain').innerHTML = `<div class="empty"><span class="ico navy">${UI.ic('cursor-finger')}</span><b style="color:var(--ink)">Çagyryş saýlaň</b>Nobatdan ýa-da kartadan çagyryşy saýlaň.</div>`;
      $('callChatSec').classList.add('hidden'); $('callFoot').innerHTML = '';
      return;
    }
    const t = c.triage, cat = Triage.CATEGORIES[c.answers.category] || Triage.CATEGORIES.beyleki;
    const active = UI.ACTIVE.includes(c.status);
    let html = `<div class="sec">
      <div class="prio-box p${t.priority}"><span class="ico lg">${UI.ic(cat.icon, true)}</span><div class="grow"><b>${t.level.label}</b><div class="small">${c.id} · ${UI.CALL_STATUS[c.status]}${t.overridden ? ' · dispetçer üýtgetdi' : ''}</div></div></div>
      <div class="small" style="margin-top:12px"><b>Näme üçin bu dereje?</b> <span class="muted">Ulgamyň teklibi — karary siz berýärsiňiz</span></div>
      <ul class="why">${t.reasons.map(r => `<li>${UI.esc(r)}</li>`).join('')}</ul>
      ${active ? `<div class="row small" style="margin-top:12px;justify-content:space-between"><span class="muted">Derejäni üýtget</span><span class="seg">
        ${[1, 2, 3].map(p => `<button class="${p === t.priority ? 'on' : ''} p${p}" data-prio="${p}">${Triage.LEVELS[p].short}</button>`).join('')}</span></div>` : ''}
    </div>`;
    if (c.textOnly && active) html += `<div class="sec" style="padding-bottom:0"><div class="alert txt">${UI.ic('ear-deaf')}<span>Raýatyň eşidiş ýa-da sözleýiş kynçylygy bar. <b>JAŇ ETMÄŇ</b>, aşakda ýazyşyň.</span></div></div>`;
    if (c.posSource === 'SMS' && active) html += `<div class="sec" style="padding-bottom:0"><div class="alert info">${UI.ic('message-sms')}<span>Çagyryş internetsiz SMS arkaly geldi.</span></div></div>`;

    const masked = c.phone ? c.phone.replace(/(\+993 \d\d) \d\d \d\d/, '$1 •• ••') : '— (aýryldy)';
    html += `<div class="sec"><h3>${UI.ic('document')} Maglumatlar</h3><div class="kv">
      <div>Kategoriýa</div><div>${cat.label}</div>
      <div>Huşy</div><div>${yn(c.answers.conscious)}</div>
      <div>Dem alşy</div><div>${yn(c.answers.breathing)}</div>
      <div>Gan akma</div><div>${c.answers.heavyBleeding ? '<b style="color:var(--red)">Güýçli</b>' : 'Ýok'}</div>
      <div>Ýaşy</div><div>${(Triage.AGE_GROUPS[c.answers.ageGroup] || {}).label || '—'}</div>
      ${c.note ? `<div>Bellik</div><div>${UI.esc(c.note)}</div>` : ''}
      <div>Ýerleşiş</div><div class="num">${c.pos.lat.toFixed(5)}, ${c.pos.lng.toFixed(5)} <span class="tag">${c.posSource}</span></div>
      <div>Telefon</div><div class="row num">${phoneShown[c.id] && c.phone ? UI.esc(c.phone) : masked} ${c.phone && !phoneShown[c.id] ? `<button class="btn sm ghost" id="revealPhone">${UI.ic('eye')} Görkez</button>` : ''}</div>
      <div>Wagty</div><div class="num">${UI.fmtTime(c.createdAt)} · <span data-ago="${c.createdAt}">${UI.ago(c.createdAt)}</span> öň</div>
    </div></div>`;

    if (c.status === 'taze') {
      const recs = recommendationsFor(c);
      html += `<div class="sec"><h3>${UI.ic('truck-medical')} Teklip edilýän brigadalar</h3>`;
      html += recs.length ? recs.map((r, i) => `<div class="rec ${i === 0 ? 'best' : ''}">
          <span class="ico ${i === 0 ? 'gold' : 'navy'}">${UI.ic('truck-medical', true)}</span>
          <div class="grow"><div class="nm">${r.brigade.id} · ${Data.BRIGADE_TYPES[r.brigade.type].label}${i === 0 ? ` <span class="star">${UI.ic('star', true)}</span>` : ''}</div>
          <ul>${r.why.map(w => `<li>${w}</li>`).join('')}</ul></div>
          <div class="eta"><b>${Math.ceil(r.eta)}</b> <span>min</span><br>
          <button class="btn sm ${i === 0 ? 'gold' : 'ghost'}" style="margin-top:4px" data-assign="${r.brigade.id}" data-rank="${i}">Belle</button></div></div>`).join('')
        : `<div class="alert warn">${UI.ic('triangle-warning')}<span>Häzir boş brigada ýok. Çagyryş derejesi boýunça nobatda saklanýar.</span></div>`;
      const onRoad = recs.some(r => r.why[0].startsWith('Ýol boýunça'));
      html += `<div class="small muted">${UI.ic(onRoad ? 'route' : 'info')} ${onRoad ? 'ETA köçeler boýunça (OSRM, OpenStreetMap)' : 'ETA çaklama: aralyk × ýol koeffisiýenti (köçe ugry ýüklenýär…)'}; ${Dispatch.trafficLabel(Store.hourNow()).toLowerCase()} hasaba alnan.</div></div>`;
    } else if (c.brigadeId && active) {
      const b = Store.brigade(c.brigadeId);
      const k = Store.moveProgress(b);
      html += `<div class="sec"><h3>${UI.ic('truck-medical')} Brigada</h3><div class="kv">
        <div>Brigada</div><div><b>${b.id}</b> · ${Data.BRIGADE_TYPES[b.type].label}</div>
        <div>Ýagdaýy</div><div><span class="st-dot ${b.status}">${UI.BRIGADE_STATUS[b.status]}</span></div>
        <div>ETA</div><div id="etaLeft">${etaText(c, b)}</div>
        ${c.routeKm ? `<div>Ugur</div><div>${UI.ic('route')} ${c.routeKm} km · ${c.routeSource === 'OSRM' ? 'köçeler boýunça' : 'göni çyzyk (internetsiz)'}</div>` : ''}</div>
        ${k != null ? `<div class="progress" style="margin-top:10px"><div id="etaBar" style="width:${Math.round(k * 100)}%"></div></div>` : ''}</div>`;
    }
    $('callMain').innerHTML = html;

    $('callChatSec').classList.toggle('hidden', !active);
    renderChat(c);

    $('callFoot').innerHTML = `<div class="sec"><h3>${UI.ic('time-past')} Wakalaryň yzygiderligi</h3><div class="timeline">${c.timeline.map(e => `<div><span>${UI.fmtTime(e.t)}</span>${UI.esc(e.text)}</div>`).join('')}</div></div>`
      + (active ? `<div class="sec"><button class="btn ${cancelArmed ? 'red' : 'ghost'} block" id="btnCancelCall">${cancelArmed ? 'Tassykla: çagyryşy ýatyr' : 'Çagyryşy ýatyr (ýalňyş / gaýtalanan)'}</button></div>` : '');
  }

  function etaText(c, b) {
    if (c.status === 'yolda' && b.move) return '≈ ' + Math.ceil(c.etaMin * (1 - Store.moveProgress(b))) + ' min galdy';
    if (c.status === 'bellenildi') return '≈ ' + Math.ceil(c.etaMin) + ' min (brigada tassyklamaly)';
    if (c.status === 'yerinde') return 'Ýerinde · jogap wagty ≈ ' + c.responseMin + ' min';
    if (c.status === 'hassahana') return 'Hassahana äkidilýär';
    return '—';
  }

  $('callMain').onclick = e => {
    const c = selectedCall(); if (!c) return;
    const a = e.target.closest('[data-assign]');
    if (a) { Store.Actions.assign(c.id, a.dataset.assign, +a.dataset.rank, roadFor(c, a.dataset.assign)); return; }
    const p = e.target.closest('[data-prio]');
    if (p && +p.dataset.prio !== c.triage.priority) { Store.Actions.overridePriority(c.id, +p.dataset.prio); return; }
    if (e.target.closest('#revealPhone')) { phoneShown[c.id] = true; Store.Actions.revealPhone(c.id); }
  };
  $('callFoot').onclick = e => {
    if (e.target.id !== 'btnCancelCall') return;
    if (!cancelArmed) { cancelArmed = true; renderCall(Store.get()); setTimeout(() => { cancelArmed = false; renderCall(Store.get()); }, 3000); return; }
    cancelArmed = false; Store.Actions.cancel(selectedId, 'dispetçer');
  };

  // ---- Söhbetdeşlik ----
  const DQ = ['Brigada ýolda, rahatlanyň', 'Hassa dem alýarmy?', 'Döşüne basmagy dowam ediň', 'Girelgä çykyp garşylaň'];
  $('dQuick').innerHTML = DQ.map(q => `<button>${q}</button>`).join('');
  $('dQuick').onclick = e => { if (e.target.tagName === 'BUTTON' && selectedId) Store.Actions.message(selectedId, 'dispetcer', e.target.textContent); };
  function sendChat() { if (selectedId) Store.Actions.message(selectedId, 'dispetcer', $('dChatIn').value); $('dChatIn').value = ''; }
  $('dChatSend').onclick = sendChat;
  $('dChatIn').onkeydown = e => { if (e.key === 'Enter') sendChat(); };
  function renderChat(c) {
    $('dChatLog').innerHTML = c.messages.length
      ? c.messages.map(m => `<div class="msg ${m.from === 'dispetcer' ? 'me' : 'them'}"><small>${m.from === 'dispetcer' ? 'Dispetçer' : 'Raýat'} · ${UI.fmtTime(m.t)}</small>${UI.esc(m.text)}</div>`).join('')
      : '<div class="muted small" style="text-align:center;padding:8px">Häzirlikçe habar ýok</div>';
    $('dChatLog').scrollTop = 1e6;
  }

  // ---- Statistika ----
  function renderStats(state) {
    const today = state.calls;
    const done = today.filter(c => c.responseMin != null);
    const avg = arr => arr.length ? (arr.reduce((s, x) => s + x, 0) / arr.length) : 0;
    const H = state.history;
    const byHour = Array.from({ length: 24 }, (_, h) => H.filter(x => x.hour === h).length);
    const maxH = Math.max(...byHour);
    const byCat = Object.entries(Triage.CATEGORIES).map(([k, c]) => [UI.ic(c.icon) + ' ' + c.label, H.filter(x => x.category === k).length]).sort((a, b) => b[1] - a[1]);
    const maxC = byCat[0][1];
    const byPrio = [1, 2, 3].map(p => {
      const xs = H.filter(x => x.priority === p);
      const within = xs.filter(x => x.responseMin <= Triage.LEVELS[p].targetMin).length;
      return { p, n: xs.length, avg: avg(xs.map(x => x.responseMin)), pct: xs.length ? Math.round(within / xs.length * 100) : 0 };
    });
    $('t-stats').innerHTML = `
      <div class="sec"><h3>${UI.ic('pulse')} Şu gün · janly</h3><div class="kpis">
        <div class="kpi"><b>${today.length}</b><span>Jemi çagyryş</span></div>
        <div class="kpi"><b>${today.filter(c => UI.ACTIVE.includes(c.status)).length}</b><span>Işjeň</span></div>
        <div class="kpi"><b>${done.length ? avg(done.map(c => c.responseMin)).toFixed(1) : '—'}</b><span>Ortaça jogap wagty (min)</span></div>
        <div class="kpi"><b>${today.filter(c => c.source === 'SMS').length}</b><span>SMS arkaly (internetsiz)</span></div>
      </div></div>
      <div class="sec"><h3>${UI.ic('chart-histogram')} Sagatlar boýunça · soňky 7 gün <span class="tag">sintetik</span></h3>
        <div class="bars" role="img" aria-label="Sagatlar boýunça çagyryş sany">${byHour.map((n, h) => `<div class="${n === maxH ? 'peak' : ''}" style="height:${Math.max(2, n / maxH * 100)}%" data-tip="${String(h).padStart(2, '0')}:00 · ${n} çagyryş"></div>`).join('')}</div>
        <div class="bars-x"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00</span></div>
        <p class="small muted" style="margin:8px 0 0">Iň köp: <b style="color:var(--ink)">${String(byHour.indexOf(maxH)).padStart(2, '0')}:00</b> (${maxH} çagyryş). Nobatçylyk tertibini düzende şuny göz öňünde tutuň.</p></div>
      <div class="sec"><h3>${UI.ic('bullseye-arrow')} Maksat wagtyna laýyklyk</h3>
        ${byPrio.map(x => `<div class="hbar"><span>${UI.priorityBadge({ priority: x.p, level: Triage.LEVELS[x.p] })} ≤${Triage.LEVELS[x.p].targetMin} min</span><div class="tr"><div style="width:${x.pct}%;background:${Triage.LEVELS[x.p].color}"></div></div><b>${x.pct}%</b></div>
          <div class="small muted" style="margin:-2px 0 6px">${x.n} çagyryş · ortaça ${x.avg.toFixed(1)} min</div>`).join('')}
        <p class="small muted">Maksat wagtlary şertli görkezijiler bolup, Saglygy goraýyş ministrliginiň kadalaryna laýyklykda sazlanmaly.</p></div>
      <div class="sec"><h3>${UI.ic('list-check')} Kategoriýalar boýunça</h3>
        ${byCat.map(([l, n]) => `<div class="hbar"><span>${l}</span><div class="tr"><div style="width:${n / maxC * 100}%"></div></div><b>${n}</b></div>`).join('')}</div>
      <div class="sec"><button class="btn block" id="btnCsv">${UI.ic('file-csv')} Hasabaty ýükle (CSV, anonim)</button></div>`;
    $('btnCsv').onclick = exportCsv;
  }

  function exportCsv() {
    const st = Store.get();
    const rows = [['gornus', 'gun', 'sagat', 'kategoriya', 'dereje', 'jogap_wagty_min']];
    st.history.forEach(h => rows.push(['taryh', h.day, h.hour, h.category, h.priority, h.responseMin]));
    st.calls.forEach(c => rows.push(['su_gun', 0, new Date(c.createdAt).getHours(), c.answers.category, c.triage.priority, c.responseMin == null ? '' : c.responseMin]));
    const blob = new Blob(['﻿' + rows.map(r => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'altyn-sagat-hasabat.csv'; a.click();
  }

  // ---- Audit žurnaly ----
  function renderAudit(state) {
    $('t-audit').innerHTML = `<div class="sec"><div class="alert info">${UI.ic('shield-check')}<span>Kimiň, haçan we näme edendigi žurnala ýazylýar. Telefon belgisiniň açylmagy hem bellenýär.</span></div></div>
      <table class="audit">${state.audit.map(a => `<tr><td>${UI.fmtTime(a.t)}</td><td><div class="act">${UI.esc(a.action)}</div><div class="ref">${UI.ic('user')} ${UI.esc(a.actor)}${a.ref ? ' · ' + UI.esc(a.ref) : ''}</div></td></tr>`).join('') || `<tr><td colspan="2"><div class="empty"><span class="ico navy">${UI.ic('shield-check')}</span>Žurnal boş</div></td></tr>`}</table>`;
  }

  // ---- SMS kabul etmek ----
  $('smsExample').onclick = () => { const p = Data.randomCityPoint(); $('smsIn').value = Sms.encode({ pos: p, answers: { category: 'insult', conscious: true, breathing: true, heavyBleeding: false, ageGroup: 'garry' }, textOnly: false }); };
  $('smsAccept').onclick = () => {
    const d = Sms.decode($('smsIn').value);
    if (!d) { $('smsMsg').innerHTML = `<div class="alert warn">${UI.ic('triangle-warning')}<span>SMS formaty nädogry.</span></div>`; return; }
    const id = Store.Actions.createCall({ ...d, posSource: 'SMS', source: 'SMS' });
    $('smsIn').value = ''; $('smsMsg').innerHTML = `<div class="alert ok">${UI.ic('check-circle')}<span>${id} çagyryşy döredildi.</span></div>`;
    select(id);
  };

  // ---- Synag çagyryşy we täzeden başlamak ----
  $('btnSim').onclick = () => {
    const cats = Object.keys(Triage.CATEGORIES);
    const r = () => Math.random();
    const answers = {
      category: cats[Math.floor(r() * cats.length)],
      conscious: r() < 0.85 ? true : r() < 0.5 ? false : null,
      breathing: r() < 0.9 ? true : null,
      heavyBleeding: r() < 0.1,
      ageGroup: ['bebek', 'caga', 'uly', 'uly', 'uly', 'garry', 'garry'][Math.floor(r() * 7)],
    };
    Store.Actions.createCall({ answers, pos: Data.randomCityPoint(), posSource: 'DEMO', textOnly: r() < 0.15, source: r() < 0.2 ? 'SMS' : 'APP' });
  };
  let resetArmed = false;
  $('btnReset').onclick = () => {
    const RESET = UI.ic('rotate-right') + ' Täzeden';
    if (!resetArmed) { resetArmed = true; $('btnReset').innerHTML = UI.ic('exclamation') + ' Tassykla?'; setTimeout(() => { resetArmed = false; $('btnReset').innerHTML = RESET; }, 3000); return; }
    resetArmed = false; $('btnReset').innerHTML = RESET; selectedId = null; Store.Actions.reset();
  };

  // ---- Bölümler ----
  let tab = 'call';
  function switchTab(t) {
    tab = t;
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
    ['call', 'stats', 'audit', 'sms'].forEach(x => $('t-' + x).classList.toggle('hidden', x !== t));
    renderAll(Store.get());
  }
  $('tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) switchTab(b.dataset.t); };

  // ---- Esasy görkeziş ----
  function renderAll(state) {
    const newest = state.calls.filter(c => c.status === 'taze').sort((a, b) => b.createdAt - a.createdAt)[0];
    if (lastCount != null && state.calls.length > lastCount && newest) {
      beep();
      const cur = selectedId && Store.call(selectedId);
      if (!cur || !UI.ACTIVE.includes(cur.status) || cur.status !== 'taze' && cur.brigadeId) { selectedId = newest.id; if (tab !== 'call') { lastCount = state.calls.length; switchTab('call'); return; } }
    }
    lastCount = state.calls.length;
    if (!selectedId && newest) selectedId = newest.id;
    if (selectedId && !Store.call(selectedId)) selectedId = null;
    renderChips(state); renderQueue(state); syncMap(state);
    if (tab === 'call') renderCall(state);
    if (tab === 'stats') renderStats(state);
    if (tab === 'audit') renderAudit(state);
  }

  Store.subscribe(renderAll);
  const tickClock = () => { $('clock').textContent = UI.fmtTime(Date.now()); };
  tickClock();
  setInterval(() => {
    tickClock();
    moveTick();
    document.querySelectorAll('[data-ago]').forEach(el => { el.textContent = UI.ago(+el.dataset.ago); });
    const c = selectedCall();
    if (c && c.brigadeId && $('etaLeft')) {
      const b = Store.brigade(c.brigadeId);
      $('etaLeft').textContent = etaText(c, b);
      const k = Store.moveProgress(b);
      if ($('etaBar') && k != null) $('etaBar').style.width = Math.round(k * 100) + '%';
    }
  }, 500);
})();
