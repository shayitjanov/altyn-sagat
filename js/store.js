/*
 * Altyn Sagat — Umumy ýagdaý (state) we ekranlaryň arasynda wagtynda sinhronlaşdyrmak.
 *
 * Prototipde maglumatlar brauzeriň localStorage-ynda saklanýar we BroadcastChannel arkaly
 * ähli açyk ekranlara (raýat, dispetçer, brigada) pursatda ýetirilýär.
 * Hakyky ulgamda bu gatlak şifrlenen serwer (API + WebSocket) bilen çalşyrylýar.
 */
(function (root) {
  const KEY = 'altyn-sagat-v1';
  const MS_PER_MIN = 2000;          // Demo: 1 minut ýol = 2 sekunt
  const channel = ('BroadcastChannel' in root) ? new BroadcastChannel('altyn-sagat') : null;
  const subs = [];

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.version === 1) return s;
    } catch (e) { /* täzeden döredilýär */ }
    const s = Data.initialState();
    localStorage.setItem(KEY, JSON.stringify(s));
    return s;
  }

  let state = load();
  const notify = () => subs.forEach(f => f(state));

  if (channel) channel.onmessage = () => { state = load(); notify(); };
  else root.addEventListener('storage', e => { if (e.key === KEY) { state = load(); notify(); } });

  // ---- Sessiýa we rollar (rola esaslanan elýeterlilik) ----
  // Her sahypanyň öz roly bar (demo ekranynda birnäçe rol bir wagtda açyk bolup biler)
  let pageRole = 'rayat', pageActor = 'Raýat';
  const Session = {
    role() { return pageRole; },
    actor() { return pageActor; },
    setPage(role, actor) { pageRole = role; pageActor = actor; },
    isAuthed(role) { return sessionStorage.getItem('as-auth-' + role) === '1'; },
    login(role) { sessionStorage.setItem('as-auth-' + role, '1'); },
    logout(role) { sessionStorage.removeItem('as-auth-' + role); },
    isDemo() { return new URLSearchParams(location.search).has('demo'); },
  };

  function update(fn, audit) {
    state = load();
    const result = fn(state);
    if (typeof audit === 'function') audit = audit(result);
    if (audit) {
      state.audit.unshift({ t: Date.now(), role: Session.role(), actor: Session.actor(), ...audit });
      state.audit = state.audit.slice(0, 400);
    }
    localStorage.setItem(KEY, JSON.stringify(state));
    if (channel) channel.postMessage('changed');
    notify();
    return result;
  }

  const hourNow = () => new Date().getHours();
  const findCall = (s, id) => s.calls.find(c => c.id === id);
  const findBrigade = (s, id) => s.brigades.find(b => b.id === id);

  const WAITING = 1e12; // ugur gelýänçä brigada ýerinde garaşýar

  function moveProgress(b, now = Date.now()) {
    if (!b.move) return null;
    return Math.max(0, Math.min(1, (now - b.move.startAt) / b.move.durMs));
  }
  function brigadePos(b, now = Date.now()) {
    if (!b.move) return b.pos;
    const k = moveProgress(b, now);
    return b.move.path ? Routing.along(b.move.path, k) : Dispatch.lerp(b.move.from, b.move.to, k);
  }
  // Hereket: ilki ugur soralýar (köçeler boýunça), soň brigada şol ugur bilen gidýär
  function startMove(b, to, etaMin) {
    const from = brigadePos(b);
    b.move = { from, to: { ...to }, path: [from, { ...to }], startAt: Date.now() + WAITING, durMs: Math.max(3000, etaMin * MS_PER_MIN), etaMin, token: Math.random().toString(36).slice(2) };
    return { from, to: b.move.to, token: b.move.token };
  }
  function stopMove(b) { b.pos = brigadePos(b); b.move = null; }

  async function followRoad(callId, brigadeId, mv, leg) {
    const r = await Routing.route(mv.from, mv.to, hourNow());
    update(s => {
      const b = findBrigade(s, brigadeId), c = findCall(s, callId);
      if (!b || !b.move || b.move.token !== mv.token) return;   // eýýäm üýtgedilen
      b.move.path = r.path; b.move.etaMin = r.min;
      b.move.durMs = Math.max(3000, r.min * MS_PER_MIN); b.move.startAt = Date.now();
      b.move.km = r.km; b.move.source = r.source;
      if (leg === 'call') { c.etaMin = r.min; c.routeKm = r.km; c.routeSource = r.source; }
      c.timeline.push({ t: Date.now(), text: (r.source === 'OSRM' ? 'Ugur köçeler boýunça: ' : 'Ugur (internetsiz, göni çyzyk): ') + r.km + ' km, ≈ ' + Math.ceil(r.min) + ' min' });
    });
  }

  // ---- Çagyryşyň ömür tapgyrlary ----
  const Actions = {
    createCall({ answers, pos, posSource, textOnly, source, phone, note }) {
      return update(s => {
        s.seq += 1;
        const id = 'AS-' + String(s.seq).padStart(4, '0');
        s.calls.push({
          id, createdAt: Date.now(), status: 'taze', source: source || 'APP',
          answers, triage: Triage.assess(answers), pos, posSource: posSource || 'GPS',
          textOnly: !!textOnly, phone: phone || Data.randomPhone(), note: (note || '').slice(0, 200),
          brigadeId: null, hospitalId: null, messages: [], timeline: [{ t: Date.now(), text: 'Çagyryş kabul edildi (' + (source || 'APP') + ')' }],
        });
        return id;
      }, id => ({ action: 'Täze çagyryş döredildi', ref: id }));
    },

    assign(callId, brigadeId, rank, road) {
      update(s => {
        const c = findCall(s, callId), b = findBrigade(s, brigadeId);
        if (!c || !b || b.status !== 'bos') return;
        c.status = 'bellenildi'; c.brigadeId = b.id; c.assignedAt = Date.now();
        c.etaMin = road ? road.min : Dispatch.etaMinutes(brigadePos(b), c.pos, hourNow());
        c.timeline.push({ t: Date.now(), text: b.id + ' brigadasy bellenildi (ETA ' + c.etaMin.toFixed(1) + ' min)' });
        b.status = 'bellenildi'; b.callId = c.id;
      }, { action: rank === 0 ? 'Brigada bellenildi (ulgamyň 1-nji teklibi)' : 'Brigada bellenildi (dispetçeriň öz saýlawy, teklip #' + (rank + 1) + ')', ref: callId + ' → ' + brigadeId });
    },

    overridePriority(callId, priority) {
      update(s => {
        const c = findCall(s, callId);
        c.triage.priority = priority; c.triage.level = Triage.LEVELS[priority];
        c.triage.overridden = true;
        c.timeline.push({ t: Date.now(), text: 'Dispetçer derejäni üýtgetdi → ' + Triage.LEVELS[priority].short });
      }, { action: 'Dereje el bilen üýtgedildi → ' + priority, ref: callId });
    },

    revealPhone(callId) {
      update(() => {}, { action: 'Telefon belgisi açyldy (şahsy maglumat)', ref: callId });
    },

    depart(callId) {
      const r = update(s => {
        const c = findCall(s, callId), b = findBrigade(s, c.brigadeId);
        const mv = startMove(b, c.pos, c.etaMin);
        b.status = 'yolda'; c.status = 'yolda'; c.departAt = Date.now();
        c.timeline.push({ t: Date.now(), text: b.id + ' ýola çykdy' });
        return { mv, brigadeId: b.id };
      }, { action: 'Brigada ýola çykdy', ref: callId });
      followRoad(callId, r.brigadeId, r.mv, 'call');
    },

    arrive(callId) {
      update(s => {
        const c = findCall(s, callId), b = findBrigade(s, c.brigadeId);
        b.move = null; b.pos = { ...c.pos };
        b.status = 'yerinde'; c.status = 'yerinde'; c.arrivedAt = Date.now();
        // Jogap wagty: dispetçeriň karar wagty (hakyky) + ýol wagty (model)
        c.responseMin = Math.round(((c.assignedAt - c.createdAt) / 60000 + c.etaMin) * 10) / 10;
        c.timeline.push({ t: Date.now(), text: b.id + ' ýerine ýetdi (jogap wagty ≈ ' + c.responseMin + ' min)' });
      }, { action: 'Brigada ýerine ýetdi', ref: callId });
    },

    transport(callId, hospitalId) {
      const r = update(s => {
        const c = findCall(s, callId), b = findBrigade(s, c.brigadeId);
        const h = s.hospitals.find(x => x.id === hospitalId);
        c.hospitalId = h.id;
        const mv = startMove(b, h.pos, Dispatch.etaMinutes(b.pos, h.pos, hourNow()));
        b.status = 'hassahana'; c.status = 'hassahana';
        c.timeline.push({ t: Date.now(), text: 'Hassa ' + h.name + ' äkidilýär. Hassahana öňünden habar berildi (ýagdaý: ' + c.triage.level.short + ')' });
        return { mv, brigadeId: b.id };
      }, { action: 'Hassa hassahana äkidilýär', ref: callId + ' → ' + hospitalId });
      followRoad(callId, r.brigadeId, r.mv, 'hospital');
    },

    complete(callId) {
      update(s => {
        const c = findCall(s, callId), b = findBrigade(s, c.brigadeId);
        if (b) { stopMove(b); if (c.hospitalId) b.pos = { ...s.hospitals.find(h => h.id === c.hospitalId).pos }; b.status = 'bos'; b.callId = null; }
        c.status = 'tamamlandy'; c.completedAt = Date.now();
        // Maglumatlary goramak: tamamlanan çagyryşda şahsy maglumatlar aýrylýar
        c.phone = null; c.note = '';
        c.messages = [];
        c.pos = { lat: Math.round(c.pos.lat * 1000) / 1000, lng: Math.round(c.pos.lng * 1000) / 1000 };
        c.anonymized = true;
        c.timeline.push({ t: Date.now(), text: 'Tamamlandy. Şahsy maglumatlar awtomatik aýryldy' });
      }, { action: 'Çagyryş tamamlandy we anonimleşdirildi', ref: callId });
    },

    cancel(callId, by) {
      update(s => {
        const c = findCall(s, callId);
        const b = c.brigadeId && findBrigade(s, c.brigadeId);
        if (b) { stopMove(b); b.status = 'bos'; b.callId = null; }
        c.status = 'yatyryldy'; c.phone = null; c.messages = []; c.anonymized = true;
        c.timeline.push({ t: Date.now(), text: 'Ýatyryldy (' + by + ')' });
      }, { action: 'Çagyryş ýatyryldy (' + by + ')', ref: callId });
    },

    message(callId, from, text) {
      text = String(text).trim().slice(0, 300);
      if (!text) return;
      update(s => { findCall(s, callId).messages.push({ t: Date.now(), from, text }); });
    },

    reset() {
      localStorage.removeItem(KEY);
      state = load();
      if (channel) channel.postMessage('changed');
      notify();
    },
  };

  root.Store = {
    MS_PER_MIN,
    get: () => state,
    subscribe(fn) { subs.push(fn); fn(state); },
    Session, Actions, brigadePos, moveProgress, hourNow,
    call: id => findCall(state, id),
    brigade: id => findBrigade(state, id),
  };
})(window);
