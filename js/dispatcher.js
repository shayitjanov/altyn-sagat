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
      Store.get().history.forEach(h => L.circle([h.lat, h.lng], { radius: 260, stroke: false, fillColor: h.priority === 1 ? '#d62839' : '#f4a300', fillOpacity: 0.12 }).addTo(heatLayer));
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
      if (b.move) L.polyline([[p.lat, p.lng], [b.move.to.lat, b.move.to.lng]], { color: '#d62839', weight: 3, dashArray: '6 6' }).addTo(layers.lines);
    });
    layers.rec.clearLayers();
    const c = selectedCall();
    const recs = recommendationsFor(c);
    if (c && recs[0]) {
      const p = recs[0].brigade.pos;
      L.polyline([[p.lat, p.lng], [c.pos.lat, c.pos.lng]], { color: '#e0a100', weight: 4, opacity: .9, dashArray: '2 8' }).addTo(layers.rec);
    }
  }

  // ---- Kömekçiler ----
  const selectedCall = () => selectedId && Store.call(selectedId);
  function recommendationsFor(c) {
    if (!c || c.status !== 'taze') return [];
    return Dispatch.recommend(c, Store.get().brigades.map(b => ({ ...b, pos: Store.brigadePos(b) })), Store.hourNow());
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
    $('chips').innerHTML = `
      <span class="chip">Täze: <b>${active.filter(c => c.status === 'taze').length}</b></span>
      <span class="chip">Işjeň: <b>${active.length}</b></span>
      <span class="chip">Boş brigada: <b>${free}/${state.brigades.length}</b></span>
      <span class="chip xs">🚦 ${Dispatch.trafficLabel(h)}</span>
      <span class="chip xs">👤 ${UI.esc(S.actor())}</span>
      <span class="chip xs" style="background:rgba(224,161,0,.25)">Sintetik maglumatlar</span>`;
  }

  // ---- Nobat ----
  function renderQueue(state) {
    const showDone = $('showDone').checked;
    const list = sortCalls(state.calls).filter(c => showDone || UI.ACTIVE.includes(c.status));
    $('queue').innerHTML = list.length ? list.map(c => {
      const cat = Triage.CATEGORIES[c.answers.category] || Triage.CATEGORIES.beyleki;
      return `<div class="queue-item p${c.triage.priority} ${c.id === selectedId ? 'sel' : ''} ${UI.ACTIVE.includes(c.status) ? '' : 'done'}" data-id="${c.id}">
        <div class="t1"><span>${cat.icon} ${c.id}</span>${UI.priorityBadge(c.triage)}</div>
        <div class="t2">${cat.label}</div>
        <div class="t2"><span>⏱ <span data-ago="${c.createdAt}">${UI.ago(c.createdAt)}</span></span>·<span>${UI.CALL_STATUS[c.status]}</span>
          ${c.source === 'SMS' ? '<span class="tag sms">SMS</span>' : ''}${c.textOnly ? '<span class="tag txt">🧏 TEKST</span>' : ''}${c.anonymized ? '<span class="tag anon">anonim</span>' : ''}</div>
      </div>`;
    }).join('') : '<div class="empty">Işjeň çagyryş ýok.<br><br>Raýat programmasyndan SOS iberiň ýa-da «＋ Synag çagyryşy» basyň.</div>';
  }
  $('queue').onclick = e => { const it = e.target.closest('.queue-item'); if (it) select(it.dataset.id); };
  $('showDone').onchange = () => renderQueue(Store.get());

  // ---- Çagyryşyň jikme-jiklikleri ----
  let cancelArmed = false, phoneShown = {};
  function yn(v) { return v === true ? 'Hawa' : v === false ? '<b style="color:var(--red)">Ýok</b>' : '<span class="muted">Näbelli</span>'; }

  function renderCall(state) {
    const c = selectedCall();
    if (!c) {
      $('callMain').innerHTML = '<div class="empty">Çep tarapdaky nobatdan ýa-da kartadan çagyryş saýlaň.</div>';
      $('callChatSec').classList.add('hidden'); $('callFoot').innerHTML = '';
      return;
    }
    const t = c.triage, cat = Triage.CATEGORIES[c.answers.category] || Triage.CATEGORIES.beyleki;
    const active = UI.ACTIVE.includes(c.status);
    let html = `<div class="sec">
      <div class="prio-box p${t.priority}"><div class="grow"><b>${t.level.label}</b><div class="small">${c.id} · ${UI.CALL_STATUS[c.status]}${t.overridden ? ' · dispetçer üýtgetdi' : ''}</div></div><div style="font-size:30px">${cat.icon}</div></div>
      <div class="small" style="margin-top:8px"><b>Näme üçin bu dereje?</b> <span class="muted">(ulgamyň teklibi — karary siz berýärsiňiz)</span></div>
      <ul class="why">${t.reasons.map(r => `<li>${UI.esc(r)}</li>`).join('')}</ul>
      ${active ? `<div class="row small" style="margin-top:8px">Derejäni üýtget:
        ${[1, 2, 3].map(p => `<button class="btn sm ${p === t.priority ? 'gold' : 'ghost'}" data-prio="${p}">${Triage.LEVELS[p].short}</button>`).join('')}</div>` : ''}
    </div>`;
    if (c.textOnly && active) html += `<div class="sec" style="padding-bottom:0"><div class="alert txt">🧏 Raýatyň eşidiş/sözleýiş kynçylygy bar — JAŇ ETMÄŇ, aşakda ýazyşyň.</div></div>`;
    if (c.posSource === 'SMS' && active) html += `<div class="sec" style="padding-bottom:0"><div class="alert info">✉ Çagyryş internetsiz SMS arkaly geldi.</div></div>`;

    const masked = c.phone ? c.phone.replace(/(\+993 \d\d) \d\d \d\d/, '$1 •• ••') : '— (aýryldy)';
    html += `<div class="sec"><h3>Maglumatlar</h3><div class="kv">
      <div>Kategoriýa</div><div>${cat.icon} ${cat.label}</div>
      <div>Huşy</div><div>${yn(c.answers.conscious)}</div>
      <div>Dem alşy</div><div>${yn(c.answers.breathing)}</div>
      <div>Gan akma</div><div>${c.answers.heavyBleeding ? '<b style="color:var(--red)">Güýçli</b>' : 'Ýok'}</div>
      <div>Ýaşy</div><div>${(Triage.AGE_GROUPS[c.answers.ageGroup] || {}).label || '—'}</div>
      ${c.note ? `<div>Bellik</div><div>${UI.esc(c.note)}</div>` : ''}
      <div>Ýerleşiş</div><div>${c.pos.lat.toFixed(5)}, ${c.pos.lng.toFixed(5)} <span class="tag">${c.posSource}</span></div>
      <div>Telefon</div><div>${phoneShown[c.id] && c.phone ? UI.esc(c.phone) : masked} ${c.phone && !phoneShown[c.id] ? '<button class="btn sm ghost" id="revealPhone">Görkez</button>' : ''}</div>
      <div>Wagty</div><div>${UI.fmtTime(c.createdAt)} (<span data-ago="${c.createdAt}">${UI.ago(c.createdAt)}</span> öň)</div>
    </div></div>`;

    if (c.status === 'taze') {
      const recs = recommendationsFor(c);
      html += `<div class="sec"><h3>🚑 Teklip edilýän brigadalar</h3>`;
      html += recs.length ? recs.map((r, i) => `<div class="rec ${i === 0 ? 'best' : ''}">
          <div class="grow"><div class="nm">${i === 0 ? '★ ' : ''}${r.brigade.id} · ${Data.BRIGADE_TYPES[r.brigade.type].label}</div>
          <ul>${r.why.map(w => `<li>${w}</li>`).join('')}</ul></div>
          <div style="text-align:center"><div style="font-size:20px;font-weight:800;color:var(--navy)">${Math.ceil(r.eta)}<span class="small"> min</span></div>
          <button class="btn sm ${i === 0 ? 'gold' : ''}" data-assign="${r.brigade.id}" data-rank="${i}">Belle</button></div></div>`).join('')
        : '<div class="alert warn">Häzir boş brigada ýok. Çagyryş derejesi boýunça nobatda saklanýar.</div>';
      html += `<div class="small muted">ETA: aralyk × ýol koeffisiýenti, ${Dispatch.trafficLabel(Store.hourNow()).toLowerCase()} hasaba alnan.</div></div>`;
    } else if (c.brigadeId && active) {
      const b = Store.brigade(c.brigadeId);
      const k = Store.moveProgress(b);
      html += `<div class="sec"><h3>Brigada</h3><div class="kv">
        <div>Brigada</div><div><b>${b.id}</b> · ${Data.BRIGADE_TYPES[b.type].label}</div>
        <div>Ýagdaýy</div><div>${UI.BRIGADE_STATUS[b.status]}</div>
        <div>ETA</div><div id="etaLeft">${etaText(c, b)}</div></div>
        ${k != null ? `<div class="progress" style="margin-top:8px"><div id="etaBar" style="width:${Math.round(k * 100)}%"></div></div>` : ''}</div>`;
    }
    $('callMain').innerHTML = html;

    $('callChatSec').classList.toggle('hidden', !active);
    renderChat(c);

    $('callFoot').innerHTML = `<div class="sec"><h3>Wakalaryň yzygiderligi</h3><div class="timeline">${c.timeline.map(e => `<div><span>${UI.fmtTime(e.t)}</span>${UI.esc(e.text)}</div>`).join('')}</div></div>`
      + (active ? `<div class="sec"><button class="btn ghost block" id="btnCancelCall">${cancelArmed ? 'Tassykla: çagyryşy ýatyr' : 'Çagyryşy ýatyr (ýalňyş / gaýtalanan)'}</button></div>` : '');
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
    if (a) { Store.Actions.assign(c.id, a.dataset.assign, +a.dataset.rank); return; }
    const p = e.target.closest('[data-prio]');
    if (p && +p.dataset.prio !== c.triage.priority) { Store.Actions.overridePriority(c.id, +p.dataset.prio); return; }
    if (e.target.id === 'revealPhone') { phoneShown[c.id] = true; Store.Actions.revealPhone(c.id); }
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
      : '<div class="muted small" style="text-align:center">Habar ýok</div>';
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
    const byCat = Object.entries(Triage.CATEGORIES).map(([k, c]) => [c.icon + ' ' + c.label, H.filter(x => x.category === k).length]).sort((a, b) => b[1] - a[1]);
    const maxC = byCat[0][1];
    const byPrio = [1, 2, 3].map(p => {
      const xs = H.filter(x => x.priority === p);
      const within = xs.filter(x => x.responseMin <= Triage.LEVELS[p].targetMin).length;
      return { p, n: xs.length, avg: avg(xs.map(x => x.responseMin)), pct: xs.length ? Math.round(within / xs.length * 100) : 0 };
    });
    $('t-stats').innerHTML = `
      <div class="sec"><h3>Şu gün (janly)</h3><div class="kpis">
        <div class="kpi"><b>${today.length}</b><span>Jemi çagyryş</span></div>
        <div class="kpi"><b>${today.filter(c => UI.ACTIVE.includes(c.status)).length}</b><span>Işjeň</span></div>
        <div class="kpi"><b>${done.length ? avg(done.map(c => c.responseMin)).toFixed(1) : '—'}</b><span>Ortaça jogap wagty (min)</span></div>
        <div class="kpi"><b>${today.filter(c => c.source === 'SMS').length}</b><span>SMS arkaly (internetsiz)</span></div>
      </div></div>
      <div class="sec"><h3>Soňky 7 gün · sagatlar boýunça <span class="tag">sintetik</span></h3>
        <div class="bars">${byHour.map((n, h) => `<div class="${n === maxH ? 'peak' : ''}" style="height:${Math.max(2, n / maxH * 100)}%" title="${h}:00 — ${n} çagyryş"></div>`).join('')}</div>
        <div class="bars-x"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
        <p class="small muted">Iň köp çagyryş: ${byHour.indexOf(maxH)}:00 — brigadalaryň nobatçylyk tertibini meýilleşdirmek üçin.</p></div>
      <div class="sec"><h3>Ileri tutma derejesi we maksat wagty</h3>
        ${byPrio.map(x => `<div class="hbar"><span>${UI.priorityBadge({ priority: x.p, level: Triage.LEVELS[x.p] })} ≤${Triage.LEVELS[x.p].targetMin} min</span><div class="tr"><div style="width:${x.pct}%;background:${Triage.LEVELS[x.p].color}"></div></div><b>${x.pct}%</b></div>
          <div class="small muted" style="margin:-2px 0 6px">${x.n} çagyryş · ortaça ${x.avg.toFixed(1)} min</div>`).join('')}
        <p class="small muted">Maksat wagtlary şertli görkezijiler bolup, Saglygy goraýyş ministrliginiň kadalaryna laýyklykda sazlanmaly.</p></div>
      <div class="sec"><h3>Kategoriýalar boýunça</h3>
        ${byCat.map(([l, n]) => `<div class="hbar"><span>${l}</span><div class="tr"><div style="width:${n / maxC * 100}%"></div></div><b>${n}</b></div>`).join('')}</div>
      <div class="sec"><button class="btn block" id="btnCsv">⬇ Hasabaty ýükle (CSV, anonim)</button></div>`;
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
    $('t-audit').innerHTML = `<div class="sec small muted">Her bir hereket — kim, haçan we näme edendigi — üýtgedip bolmaýan žurnala ýazylýar. Şahsy maglumata (telefon) elýeterlilik hem bellenýär.</div>
      <table class="audit">${state.audit.map(a => `<tr><td>${UI.fmtTime(a.t)}</td><td><b>${UI.esc(a.actor)}</b><br>${UI.esc(a.action)}<br><span class="muted">${UI.esc(a.ref || '')}</span></td></tr>`).join('') || '<tr><td colspan="2" class="empty">Žurnal boş</td></tr>'}</table>`;
  }

  // ---- SMS kabul etmek ----
  $('smsExample').onclick = () => { const p = Data.randomCityPoint(); $('smsIn').value = Sms.encode({ pos: p, answers: { category: 'insult', conscious: true, breathing: true, heavyBleeding: false, ageGroup: 'garry' }, textOnly: false }); };
  $('smsAccept').onclick = () => {
    const d = Sms.decode($('smsIn').value);
    if (!d) { $('smsMsg').innerHTML = '<div class="alert warn">SMS formaty nädogry.</div>'; return; }
    const id = Store.Actions.createCall({ ...d, posSource: 'SMS', source: 'SMS' });
    $('smsIn').value = ''; $('smsMsg').innerHTML = `<div class="alert info">✔ ${id} çagyryşy döredildi.</div>`;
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
    if (!resetArmed) { resetArmed = true; $('btnReset').textContent = 'Tassykla?'; setTimeout(() => { resetArmed = false; $('btnReset').textContent = '⟲ Täzeden'; }, 3000); return; }
    resetArmed = false; $('btnReset').textContent = '⟲ Täzeden'; selectedId = null; Store.Actions.reset();
  };

  // ---- Bölümler ----
  let tab = 'call';
  function switchTab(t) {
    tab = t;
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
    ['call', 'stats', 'audit', 'sms'].forEach(x => $('t-' + x).classList.toggle('hidden', x !== t));
    renderAll(Store.get());
  }
  $('tabs').onclick = e => { if (e.target.dataset.t) switchTab(e.target.dataset.t); };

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
  setInterval(() => {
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
