const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluate, validProfile } = require('./matching.js');

const today = '2026-12-26 14:30';

function status(id, profile, at = today) {
  const row = evaluate(profile, at).find(item => item.id === id);
  assert.ok(row, `找不到方案 ${id}`);
  return row.status;
}

test('空白資料不會判定符合，每個方案都有原文與文件說明', () => {
  const rows = evaluate({}, today);
  assert.ok(rows.length);
  assert.equal(new Set(rows.map(row => row.id)).size, rows.length);
  for (const row of rows) {
    assert.ok(['maybe', 'no', 'closed'].includes(row.status), row.id);
    assert.match(row.title, /\S/);
    assert.match(row.url, /^https?:\/\/[^/\s]+/);
    assert.ok(Array.isArray(row.docs) && row.docs.length, row.id);
    for (const doc of row.docs) assert.match(doc, /\S/);
    for (const field of ['pass', 'missing', 'fail']) {
      assert.ok(Array.isArray(row[field]), `${row.id} ${field}`);
    }
  }
});

test('私校學雜費減免區分公私立及未知國籍', () => {
  const profile = { school: 'private', level: 'ba', year: '2', citizen: 'yes' };
  assert.equal(status('private', profile), 'match');
  assert.equal(status('private', { ...profile, school: 'national' }), 'no');
  assert.equal(status('private', { ...profile, citizen: '' }), 'maybe');
});

test('臺中市獎學金檢查成績邊界、設籍、兼領與清寒資格', () => {
  const profile = {
    level: 'ba', city: '臺中市', resident: 'yes', score: '80',
    passed: 'yes', incomeStatus: 'low', otherAward: 'no',
  };
  assert.equal(status('taichung', profile), 'match');
  for (const change of [{ score: '79.9' }, { score: '0' }, { otherAward: 'yes' }, { resident: 'no' }]) {
    assert.equal(status('taichung', { ...profile, ...change }), 'no', JSON.stringify(change));
  }
  assert.notEqual(status('taichung', { ...profile, score: '101' }), 'match');
  const { score, ...withoutScore } = profile;
  assert.notEqual(status('taichung', withoutScore), 'match');
  assert.equal(status('taichung', { ...profile, incomeStatus: 'none', hardship: 'yes' }), 'match');
});

test('勵學獎學金不能用單學期分數取代前一學年班級排名', () => {
  assert.notEqual(status('merit', { level: 'ba', year: '2', citizen: 'yes', incomeStatus: 'low', score: '100' }), 'match');
});

test('原住民一般助學金與獎學金分別以 60 和 70 分為門檻', () => {
  for (const score of ['59.9', '60', '65', '69.9', '70']) {
    const profile = { level: 'ba', year: '2', indigenous: 'yes', score, funded: 'no', mode:'day', city:'臺中市' };
    assert.equal(status('ind-aid', profile) === 'match', Number(score) >= 60, `助學金 ${score}`);
    assert.equal(status('ind-award', profile) === 'match', Number(score) >= 70, `獎學金 ${score}`);
  }
});

test('以首次申請的中午截止時間判斷，補件期限不延長收件', () => {
  assert.notEqual(status('study', {}, '2027-02-03 11:59'), 'closed');
  assert.equal(status('study', {}, '2027-02-03 12:00'), 'closed');
  assert.equal(status('study', {}, '2027-02-03 12:01'), 'closed');
  assert.equal(status('youth', {}, '2027-03-02 12:01'), 'closed');
  assert.equal(status('ntust', {}, '2026-10-08 23:59'), 'maybe');
  assert.equal(status('ntust', {}, '2026-10-09 00:00'), 'closed');
});

test('載入時忽略不支援的欄位、無效選項及超出範圍的成績', () => {
  assert.deepEqual(validProfile({score:'-2', conduct:'101', year:'constructor', extra:true, level:'ba'}), {level:'ba'});
  assert.deepEqual(validProfile({score:0, conduct:'99.9'}), {score:'0', conduct:'99.9'});
});

test('臺南市依學制採用不同門檻，並檢查出勤與所得替代條件', () => {
  const p = {city:'臺南市', resident:'yes', year:'2', mode:'day', score:'75', income:'a',
    otherAward:'no', funded:'no', clean:'yes'};
  assert.equal(status('tainan', p), 'maybe');
  assert.equal(status('tainan', {...p, level:'ba'}), 'no');
  assert.equal(status('tainan', {...p, level:'high'}), 'match');
  assert.equal(status('tainan', {...p, level:'high', clean:'no'}), 'no');
  assert.equal(status('tainan', {...p, level:'high', income:'c'}), 'maybe');
  assert.equal(status('tainan', {...p, level:'high', income:'c', special:'yes'}), 'match');
});

test('原住民助學金保留蘭嶼例外與新生採計方式的確認空間', () => {
  const p = {level:'ba', year:'2', indigenous:'yes', score:'55', funded:'no', mode:'day'};
  assert.equal(status('ind-aid', p), 'maybe');
  assert.equal(status('ind-aid', {...p, city:'臺東縣'}), 'maybe');
  assert.equal(status('ind-aid', {...p, city:'臺南市'}), 'no');
  assert.equal(status('ind-award', {...p, score:'92', year:'first'}), 'maybe');
});

test('臺科大電機獎學金同時比對學校、系所、學業及操行', () => {
  const p = {level:'master', school:'ntust', major:'ee', mode:'day', score:'70', conduct:'80'};
  assert.equal(status('ee', p), 'match');
  for (const change of [{major:'other'}, {school:'national'}, {conduct:'79'}, {score:'69'}]) {
    assert.equal(status('ee', {...p, ...change}), 'no');
  }
});

test('留學甄試分開標示尚未開始、碩士例外與公告異動', () => {
  const p = {plan:'master', citizen:'yes', city:'嘉義市', doctorate:'no'};
  assert.equal(status('study', p), 'maybe');
  assert.equal(status('study', {...p, masterRoute:'no'}), 'no');
  const candidate = {...p, masterRoute:'yes'};
  const row = updates => evaluate(candidate, today, updates).find(item => item.id === 'study');
  assert.equal(row().status, 'match');
  assert.equal(row().upcoming, true);
  assert.equal(row({study:'簡章有變更'}).status, 'maybe');
  assert.ok(row({study:'簡章有變更'}).missing.includes('簡章有變更'));
});
