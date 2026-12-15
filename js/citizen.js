/* Altyn Sagat — Raýat (çagyryş edýän) programmasy */
(function () {
  const $ = id => document.getElementById(id);
  const screens = ['s-home', 's-cat', 's-q', 's-sms', 's-track'];
  const show = id => screens.forEach(s => $(s).classList.toggle('hidden', s !== id));
  const MY = 'as-mycall';

  let pos = null, posSource = 'GPS';
  let answers = {};

  // ---- Ýerleşiş ----
  function useDemoPoint(reason) {
    pos = Data.randomCityPoint(); posSource = 'DEMO';
    $('locText').innerHTML = `Demo ýerleşiş (Aşgabat): ${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)}<br><span class="muted small">${reason}</span>`;
  }
  function locate() {
    if (Store.Session.isDemo() || !navigator.geolocation) return useDemoPoint('Synag režimi');
    navigator.geolocation.getCurrentPosition(p => {
      const g = { lat: p.coords.latitude, lng: p.coords.longitude };
      if (!Data.inCity(g)) return useDemoPoint('GPS Aşgabatdan daşarda — synag üçin şäher içinden nokat saýlandy');
      pos = g; posSource = 'GPS';
      $('locText').innerHTML = `GPS: ${g.lat.toFixed(5)}, ${g.lng.toFixed(5)} <span class="muted small">(±${Math.round(p.coords.accuracy)} m)</span>`;
    }, () => useDemoPoint('GPS rugsady berilmedi'), { timeout: 5000, enableHighAccuracy: true });
  }

  // ---- Internet ýagdaýy ----
  function offline() { return $('optOffline').checked || !navigator.onLine; }
  function netLabel() { $('netState').textContent = offline() ? '● Internetsiz' : '● Onlaýn'; }
  $('optOffline').onchange = netLabel;
  addEventListener('online', netLabel); addEventListener('offline', netLabel);

  // ---- Kategoriýalar ----
  $('catGrid').innerHTML = Object.entries(Triage.CATEGORIES).map(([k, c]) =>
    `<button class="cat" data-k="${k}"><span class="ic">${c.icon}</span>${c.label}</button>`).join('');
  $('catGrid').onclick = e => {
    const b = e.target.closest('.cat'); if (!b) return;
    answers = { category: b.dataset.k, conscious: null, breathing: null, heavyBleeding: false, ageGroup: 'uly' };
    $('qTitle').textContent = Triage.CATEGORIES[b.dataset.k].icon + ' ' + Triage.CATEGORIES[b.dataset.k].label;
    document.querySelectorAll('#s-q .opt').forEach(o => o.classList.remove('sel'));
    document.querySelector('[data-k=ageGroup] [data-v=uly]').classList.add('sel');
    document.querySelector('[data-k=heavyBleeding] [data-v="0"]').classList.add('sel');
    show('s-q');
  };
  $('btnFast').onclick = () => {
    answers = { category: 'beyleki', conscious: null, breathing: null, heavyBleeding: false, ageGroup: 'uly' };
    send();
  };

  // ---- Soraglar ----
  document.querySelector('[data-k=ageGroup]').innerHTML = Object.entries(Triage.AGE_GROUPS).map(([k, a]) =>
    `<button class="opt" data-v="${k}"><span class="ic">${a.icon}</span>${a.label.replace(/ \(.*\)/, '')}</button>`).join('');
  document.querySelectorAll('#s-q .opts').forEach(group => {
    group.onclick = e => {
      const o = e.target.closest('.opt'); if (!o) return;
      group.querySelectorAll('.opt').forEach(x => x.classList.remove('sel'));
      o.classList.add('sel');
      const k = group.dataset.k, v = o.dataset.v;
      answers[k] = k === 'ageGroup' ? v : k === 'heavyBleeding' ? v === '1' : (v === '' ? null : v === '1');
    };
  });
  $('btnSend').onclick = send;

  function send() {
    if (!pos) useDemoPoint('Ýerleşiş kesgitlenmedi');
    const payload = { answers, pos, posSource, textOnly: $('optText').checked, note: $('note').value };
    if (offline()) {
      const sms = Sms.encode(payload);
      $('smsText').textContent = sms;
      $('smsLink').href = 'sms:03?body=' + encodeURIComponent(sms);
      show('s-sms');
      return;
    }
    const id = Store.Actions.createCall({ ...payload, source: 'APP' });
    sessionStorage.setItem(MY, id);
    render(Store.get());
  }

  $('btnSmsSim').onclick = () => {
    const d = Sms.decode($('smsText').textContent);
    const id = Store.Actions.createCall({ ...d, posSource: 'SMS', source: 'SMS', note: $('note').value });
    sessionStorage.setItem(MY, id);
    render(Store.get());
  };

  $('btnSos').onclick = () => { if (!pos) locate(); show('s-cat'); };

  // ---- Söhbetdeşlik ----
  const QUICK = ['Ýagdaýy ýaramazlaşdy', 'Hassa dem alýar', 'Men girelgede garaşýaryn', 'Gapy açyk'];
  $('quick').innerHTML = QUICK.map(q => `<button>${q}</button>`).join('');
  $('quick').onclick = e => { if (e.target.tagName === 'BUTTON') Store.Actions.message(myId(), 'rayat', e.target.textContent); };
  function sendChat() { Store.Actions.message(myId(), 'rayat', $('chatIn').value); $('chatIn').value = ''; }
  $('chatSend').onclick = sendChat;
  $('chatIn').onkeydown = e => { if (e.key === 'Enter') sendChat(); };

  // ---- Ýatyrmak (iki ädimli tassyklama) ----
  let cancelArmed = false;
  $('btnCancel').onclick = () => {
    const c = Store.call(myId());
    if (!c || !UI.ACTIVE.includes(c.status)) { resetHome(); return; }
    if (!cancelArmed) { cancelArmed = true; $('btnCancel').textContent = 'Tassyklamak üçin ýene bir gezek basyň'; setTimeout(() => { cancelArmed = false; render(Store.get()); }, 3000); return; }
    Store.Actions.cancel(myId(), 'raýat');
  };

  const myId = () => sessionStorage.getItem(MY);

  function resetHome() {
    sessionStorage.removeItem(MY);
    answers = {}; $('note').value = ''; $('optText').checked = false; $('optOffline').checked = false;
    netLabel(); locate(); show('s-home');
  }

  // ---- Yzarlamak ekrany ----
  function render(state) {
    const c = myId() && state.calls.find(x => x.id === myId());
    if (!c) return;
    show('s-track');
    $('trackId').textContent = c.id + (c.source === 'SMS' ? ' · SMS' : '');
    const order = ['taze', 'bellenildi', 'yolda', 'yerinde', 'hassahana', 'tamamlandy'];
    const idx = order.indexOf(c.status);
    const steps = [
      ['Çagyryşyňyz dispetçere ýetdi', 0],
      ['Brigada bellenildi' + (c.brigadeId ? ' — ' + c.brigadeId : ''), 1],
      ['Brigada ýolda', 2],
      ['Brigada ýetdi', 3],
    ];
    $('steps').innerHTML = c.status === 'yatyryldy'
      ? '<div class="alert warn">Çagyryş ýatyryldy.</div>'
      : steps.map(([t, i]) => `<div class="step ${idx > i ? 'done' : idx === i ? 'now' : ''}"><div class="b">${idx > i ? '✓' : i + 1}</div>${t}</div>`).join('')
        + (c.status === 'hassahana' ? '<div class="alert info">Hassa hassahana äkidilýär.</div>' : '')
        + (c.status === 'tamamlandy' ? '<div class="alert info">Kömek berildi. Sag boluň! Şahsy maglumatlaryňyz ulgamdan aýryldy.</div>' : '');

    $('textAlert').innerHTML = c.textOnly ? '<div class="alert txt">🧏 Diňe tekst režimi: dispetçer size jaň etmez, şu ýerde ýazar.</div>' : '';
    $('chatLog').innerHTML = c.messages.length
      ? c.messages.map(m => `<div class="msg ${m.from === 'rayat' ? 'me' : 'them'}"><small>${m.from === 'rayat' ? 'Siz' : 'Dispetçer'} · ${UI.fmtTime(m.t)}</small>${UI.esc(m.text)}</div>`).join('')
      : '<div class="muted small" style="text-align:center">Habar ýok</div>';
    $('chatLog').scrollTop = 1e6;

    const active = UI.ACTIVE.includes(c.status);
    document.querySelector('#s-track .chat').classList.toggle('hidden', !active);
    $('aid').innerHTML = active && c.status !== 'hassahana'
      ? UI.firstAid(c.answers).map(a => `<div class="aid"><h3>🩺 ${a.title}</h3><ol>${a.steps.map(s => `<li>${s}</li>`).join('')}</ol></div>`).join('')
        + '<p class="small muted">Bu umumy ilkinji kömek maslahatlary bolup, dispetçeriň görkezmelerini çalyşmaýar.</p>'
      : '';
    $('btnCancel').textContent = active ? 'Çagyryşy ýatyr' : 'Täze çagyryş';
    $('btnCancel').className = active ? 'btn ghost block' : 'btn block';
    tick();
  }

  function tick() {
    const c = myId() && Store.call(myId());
    if (!c) return;
    let html = '';
    if (c.status === 'yolda') {
      const b = Store.brigade(c.brigadeId);
      const k = Store.moveProgress(b) || 0;
      const left = Math.max(0, c.etaMin * (1 - k));
      html = `<div class="eta-big">Brigada ${c.brigadeId} ýolda<b>≈ ${Math.ceil(left)} min</b><span class="small">ýetmegine galan wagt</span></div>`;
    } else if (c.status === 'bellenildi') {
      html = `<div class="eta-big">Brigada ${c.brigadeId} bellenildi<b>≈ ${Math.ceil(c.etaMin)} min</b><span class="small">çaklanýan wagt</span></div>`;
    } else if (c.status === 'taze') {
      html = `<div class="eta-big">Dispetçer seredýär<b>${UI.ago(c.createdAt)}</b><span class="small">çagyryşdan bäri</span></div>`;
    }
    $('etaBox').innerHTML = html;
  }

  locate(); netLabel();
  Store.subscribe(render);
  setInterval(tick, 1000);
})();
