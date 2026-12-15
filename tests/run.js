// Altyn Sagat — esasy logikanyň synaglary (node tests/run.js)
const assert = require('assert');
const Triage = require('../js/triage.js');
const Dispatch = require('../js/dispatch.js');
const Sms = require('../js/sms.js');
const Routing = require('../js/routing.js');

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + e.message); }
}

console.log('Triage (ileri tutma derejesi)');
test('dem almaýan hassa — 1-nji dereje (gyzyl) we reanimasiýa', () => {
  const r = Triage.assess({ category: 'beyleki', conscious: false, breathing: false, heavyBleeding: false, ageGroup: 'uly' });
  assert.strictEqual(r.priority, 1);
  assert.strictEqual(r.needsResus, true);
});
test('ýürek agyrysy — 1-nji dereje', () => {
  const r = Triage.assess({ category: 'yurek', conscious: true, breathing: true, heavyBleeding: false, ageGroup: 'uly' });
  assert.strictEqual(r.priority, 1);
});
test('güýçli gan akma — 1-nji dereje', () => {
  const r = Triage.assess({ category: 'sikes', conscious: true, breathing: true, heavyBleeding: true, ageGroup: 'uly' });
  assert.strictEqual(r.priority, 1);
});
test('ýeňil şikes — 2-nji dereje', () => {
  const r = Triage.assess({ category: 'sikes', conscious: true, breathing: true, heavyBleeding: false, ageGroup: 'uly' });
  assert.strictEqual(r.priority, 2);
});
test('gyzzyrma, uly adam — 3-nji dereje', () => {
  const r = Triage.assess({ category: 'gyzzyrma', conscious: true, breathing: true, heavyBleeding: false, ageGroup: 'uly' });
  assert.strictEqual(r.priority, 3);
});
test('gyzzyrma, garry adam — 2-nji derejä galdyrylýar', () => {
  const r = Triage.assess({ category: 'gyzzyrma', conscious: true, breathing: true, heavyBleeding: false, ageGroup: 'garry' });
  assert.strictEqual(r.priority, 2);
});
test('bäbek, şikes — 1-nji derejä galdyrylýar we pediatrik', () => {
  const r = Triage.assess({ category: 'sikes', conscious: true, breathing: true, heavyBleeding: false, ageGroup: 'bebek' });
  assert.strictEqual(r.priority, 1);
  assert.strictEqual(r.pediatric, true);
});
test('näbelli jogaplar howpsuz tarapa — derejäni peseltmeýär', () => {
  const r = Triage.assess({ category: 'yurek', conscious: null, breathing: null, heavyBleeding: false, ageGroup: 'uly' });
  assert.strictEqual(r.priority, 1);
});
test('her netijede düşündiriş (sebäpler) bar', () => {
  const r = Triage.assess({ category: 'gyzzyrma', conscious: true, breathing: true, heavyBleeding: false, ageGroup: 'uly' });
  assert.ok(r.reasons.length > 0);
});

console.log('Dispatch (brigada saýlamak)');
const call = { pos: { lat: 37.95, lng: 58.38 }, triage: { priority: 1, needsResus: true, pediatric: false } };
const brigades = [
  { id: 'A', type: 'U', status: 'bos', pos: { lat: 37.951, lng: 58.381 } },
  { id: 'B', type: 'R', status: 'bos', pos: { lat: 37.96, lng: 58.39 } },
  { id: 'C', type: 'R', status: 'yolda', pos: { lat: 37.95, lng: 58.38 } },
];
test('haversine: 1 gradus giňlik ~111 km', () => {
  const d = Dispatch.haversineKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 });
  assert.ok(Math.abs(d - 111.2) < 0.5, d);
});
test('diňe boş brigadalar hödürlenýär', () => {
  const recs = Dispatch.recommend(call, brigades, 12);
  assert.ok(recs.every(r => r.brigade.id !== 'C'));
});
test('reanimasiýa gerek bolsa, R brigadasy biraz uzakda bolsa-da öňde', () => {
  const recs = Dispatch.recommend(call, brigades, 12);
  assert.strictEqual(recs[0].brigade.id, 'B');
});
test('reanimasiýa gerek däl bolsa, iň ýakyn umumy brigada öňde', () => {
  const easy = { pos: call.pos, triage: { priority: 3, needsResus: false, pediatric: false } };
  const recs = Dispatch.recommend(easy, brigades, 12);
  assert.strictEqual(recs[0].brigade.id, 'A');
});
test('dykyz sagatda ETA uzalýar', () => {
  const a = Dispatch.etaMinutes({ lat: 37.9, lng: 58.3 }, { lat: 37.95, lng: 58.38 }, 12);
  const b = Dispatch.etaMinutes({ lat: 37.9, lng: 58.3 }, { lat: 37.95, lng: 58.38 }, 8);
  assert.ok(b > a);
});
test('boş brigada ýok bolsa — boş sanaw', () => {
  assert.deepStrictEqual(Dispatch.recommend(call, [brigades[2]], 12), []);
});

const hospitals = [
  { id: 'H1', profile: 'umumy', pos: { lat: 37.935, lng: 58.375 } },
  { id: 'H2', profile: 'caga', pos: { lat: 37.965, lng: 58.33 } },
  { id: 'H3', profile: 'yurek', pos: { lat: 37.955, lng: 58.41 } },
];
test('ýürek hassasy şäheriň beýleki çetinde bolsa-da ýürek merkezine', () => {
  const c = { pos: { lat: 37.945, lng: 58.29 }, answers: { category: 'yurek' }, triage: { pediatric: false } };
  assert.strictEqual(Dispatch.recommendHospital(c, hospitals).id, 'H3');
});
test('çaga — çagalar hassahanasyna, uly adam — hiç haçan çagalar hassahanasyna däl', () => {
  const pos = { lat: 37.965, lng: 58.331 };
  assert.strictEqual(Dispatch.recommendHospital({ pos, answers: { category: 'sikes' }, triage: { pediatric: true } }, hospitals).id, 'H2');
  assert.notStrictEqual(Dispatch.recommendHospital({ pos, answers: { category: 'sikes' }, triage: { pediatric: false } }, hospitals).id, 'H2');
});

console.log('Routing (köçeler boýunça hereket)');
const L = [{ lat: 0, lng: 0 }, { lat: 0, lng: 1 }, { lat: 1, lng: 1 }]; // "L" görnüşli ýol: 2 deň bölek
test('ugruň ortasy — burç nokadynda (göni çyzykda däl)', () => {
  const m = Routing.along(L, 0.5);
  assert.ok(Math.abs(m.lat) < 1e-6 && Math.abs(m.lng - 1) < 1e-6, JSON.stringify(m));
});
test('ugruň başy we soňy', () => {
  assert.deepStrictEqual(Routing.along(L, 0), L[0]);
  assert.deepStrictEqual(Routing.along(L, 1), L[2]);
});
test('galan ýol häzirki nokatdan başlaýar we soňky nokatda gutarýar', () => {
  const r = Routing.remaining(L, 0.25);
  assert.ok(Math.abs(r[0].lng - 0.5) < 1e-3);
  assert.deepStrictEqual(r[r.length - 1], L[2]);
});
test('internet ýok bolsa göni çyzyk ätiýaçlygy', () => {
  const s = Routing.straight({ lat: 37.9, lng: 58.3 }, { lat: 37.95, lng: 58.38 }, 12);
  assert.strictEqual(s.source, 'LINE'); assert.strictEqual(s.path.length, 2); assert.ok(s.min > 0);
});
test('recommend: ýol wagty berlen bolsa şony ulanýar', () => {
  const recs = Dispatch.recommend(call, brigades, 12, { A: { min: 30, km: 20 }, B: { min: 4, km: 2 } });
  assert.strictEqual(recs[0].brigade.id, 'B');
  assert.strictEqual(recs.find(r => r.brigade.id === 'A').eta, 30);
});

console.log('SMS (internetsiz çagyryş)');
test('kodlamak we yzyna açmak birmeňzeş netije berýär', () => {
  const c = { pos: { lat: 37.95123, lng: 58.38012 }, answers: { category: 'yurek', conscious: false, breathing: true, heavyBleeding: false, ageGroup: 'garry' }, textOnly: true };
  const s = Sms.encode(c);
  const d = Sms.decode(s);
  assert.strictEqual(d.answers.category, 'yurek');
  assert.strictEqual(d.answers.conscious, false);
  assert.strictEqual(d.answers.breathing, true);
  assert.strictEqual(d.answers.ageGroup, 'garry');
  assert.strictEqual(d.textOnly, true);
  assert.ok(Math.abs(d.pos.lat - 37.95123) < 1e-4);
});
test('SMS 160 belgiden gysga', () => {
  const s = Sms.encode({ pos: { lat: 37.95123, lng: 58.38012 }, answers: { category: 'insult', conscious: null, breathing: null, heavyBleeding: true, ageGroup: 'uly' }, textOnly: false });
  assert.ok(s.length < 160, s.length);
});
test('nädogry SMS — null', () => {
  assert.strictEqual(Sms.decode('salam'), null);
});

console.log(`\n${passed} geçdi, ${failed} şowsuz`);
process.exit(failed ? 1 : 0);
