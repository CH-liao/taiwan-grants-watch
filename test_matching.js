const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluateRules: evaluate, evaluate: published, validProfile, schoolOptions, majorOptions, majorAliases, inScope, fields } = require('./matching.js');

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

test('校級與院系獎助逐筆對應校系名錄、學校官方來源與合法的表單選項', () => {
  const schools = require('./schools.js');
  const seen = new Set();
  for (const g of require('./grants.js')) {
    assert.match(g.id, /^[a-z0-9-]+$/);
    assert.ok(schools[g.school], g.id);
    const url = new URL(g.url);
    assert.equal(url.protocol, 'https:');
    assert.ok(url.hostname.endsWith(".edu.tw") || ["nccudf.org.tw","www.aat.org.tw","www.gfc.org.tw"].includes(url.hostname), g.id);
    const key = g.school + g.title;
    assert.ok(!seen.has(key), key);
    seen.add(key);
    for (const key of ['amount','period','note']) assert.ok(g[key]?.trim(), g.id);
    assert.equal(Boolean(g.department), Boolean(g.majors?.length), g.id);
    for (const major of g.majors || []) {
      assert.ok(schools[g.school].majors[major], g.id);
      if (g.levels) assert.ok(g.levels.some(level => majorOptions(g.school,level)[major]), g.id);
    }
    for (const [key,values] of Object.entries({level:g.levels, year:g.years, incomeStatus:g.incomeStatus,
      city:g.cities, mode:g.mode && [g.mode]})) {
      for (const value of values || []) assert.ok(fields[key][1][value], g.id);
    }
    for (const [school,names] of Object.entries(g.alsoAt || {}))
      for (const name of names) assert.ok(schools[school]?.majors[name],g.id+" "+name);
    for (const [level,years] of Object.entries(g.yearsByLevel || {})) {
      assert.ok(fields.level[1][level],g.id);
      assert.ok(years.every(year=>fields.year[1][year]),g.id);
    }
    if (g.start) assert.ok(g.end && g.start<=g.end,g.id);
    if (g.end) assert.match(g.end, /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/);
  }
});

test('同校系的學業及操行門檻，其他學校與尚未選校的狀態', () => {
  const p={school:'u1003',major:'歷史學系',level:'ba',score:75,conduct:80};
  assert.equal(status('scu-h-ho',p),'match');
  for (const change of [{score:74.9},{conduct:79.5},{school:'u0003'},{major:'法律學系'}])
    assert.equal(status('scu-h-ho',{...p,...change}),'no');
  for (const change of [{major:''},{school:'private'},{school:''},{score:''}])
    assert.equal(status('scu-h-ho',{...p,...change}),'maybe');
  assert.equal(status('scu-h-chen',{...p,score:88}),'maybe');
});

test('隱藏其他校系時仍保留校級與政府方案，未填系所時保留全校院系', () => {
  const rows=evaluate({},today);
  const has=(id,scope,school='u0022',major='電機工程系')=>
    inScope(rows.find(row=>row.id===id),scope,school,major);
  assert.ok(has('ee','department') && has('ntust','school') && has('private','all'));
  assert.ok(has('ntust-ceecs-emi','department') && !has('ntust-me-emi-115-1','department'));
  assert.ok(!has('scu-h-ho','all') && !has('ee','school') && !has('ntust','public'));
  assert.ok(has('scu-h-ho','department','u1003','') && has('scu-h-ho','all',null));
});

test('獎助戶籍、學制、身分、分組年級與校內截止時間逐項判斷', () => {
  const p={school:'u1002',major:'化學系',level:'ba'};
  assert.equal(status('fju-ch-he',{...p,city:'花蓮縣'}),'match');
  assert.equal(status('fju-ch-he',{...p,city:'臺北市'}),'no');
  assert.equal(status('tmu-feng',{incomeStatus:'none'}),'no');
  assert.equal(status('tmu-feng',{citizen:'no'}),'no');
  assert.equal(status('tmu-feng',{level:'master'}),'no');
  assert.equal(status('cycu-che-yin',{level:'ba',year:'later'}),'no');
  assert.equal(status('cycu-che-yin',{level:'master',year:'later'}),'maybe');
  assert.equal(status('ntust-me-emi-115-1',{},'2027-01-15 16:59'),'maybe');
  assert.equal(status('ntust-me-emi-115-1',{},'2027-01-15 17:00'),'closed');
  assert.equal(status('ntust-ct-emi-115-1',{},'2027-01-15 17:00'),'maybe');
  assert.equal(status('ntust-ct-emi-115-1',{},'2027-01-16 00:00'),'closed');
});

test('私校學雜費減免區分公私立及未知國籍', () => {
  const profile = { school: 'private', level: 'ba', year: '2', citizen: 'yes' };
  assert.equal(status('private', profile), 'match');
  assert.equal(status('private', { ...profile, school: 'national' }), 'no');
  assert.equal(status('private', { ...profile, citizen: '' }), 'maybe');
});

test('學校選單依高中職及大專學制篩選，未填學制仍可找大學', () => {
  const high = schoolOptions('high'), ba = schoolOptions('ba');
  assert.ok(Object.keys(high).some(id => id.startsWith('h')));
  assert.ok(!Object.keys(ba).some(id => id.startsWith('h')));
  assert.equal(high.u0022, undefined);
  assert.match(ba.u0022, /國立臺灣科技大學/);
  assert.match(schoolOptions('').u0003, /國立臺灣大學/);
});

test('同名高中職以縣市區分，附設國中部不在科別中', () => {
  const high = schoolOptions('high');
  const names = Object.values(high).filter(name=>name.startsWith('市立新莊高中'));
  assert.deepEqual(names.sort(), ['市立新莊高中 · 新北市','市立新莊高中 · 高雄市']);
  assert.equal(majorOptions('', 'high')['國中部'], undefined);
  assert.ok(majorOptions('h353301', 'high')['普通科']);
});

test('舊版臺科大電機條件可還原到實際校系，無效的校碼不可冒用', () => {
  const old = {level:'ba', school:'ntust', major:'ee'};
  assert.deepEqual(validProfile(old), {level:'ba', school:'u0022', major:'電機工程系'});
  assert.deepEqual(validProfile({...old, school:'constructor'}), {level:'ba'});
});

test('臺科大學士與碩士系所分開顯示', () => {
  const ba = majorOptions('u0022', 'ba'), master = majorOptions('u0022', 'master');
  assert.ok(ba['電機工程系'] && ba['資訊工程系']);
  assert.equal(ba['電機工程系碩士班'], undefined);
  assert.ok(master['電機工程系碩士班']);
});

test('還原資料時保留有效系所，捨棄不屬於所選學校或學制的系所', () => {
  const p = {level:'master', school:'u0022', major:'電機工程系碩士班'};
  assert.deepEqual(validProfile(p), p);
  assert.equal(validProfile({...p, level:'ba'}).major, undefined);
  const other = majorOptions('u1002', 'master');
  const major = Object.keys(majorOptions(p.school, p.level)).find(name => !Object.hasOwn(other, name));
  assert.ok(major);
  assert.equal(validProfile({...p, school:'u1002', major}).major, undefined);
  assert.equal(validProfile({...p, major:'constructor'}).major, undefined);
});

test('具體校名套用各自校別的減免條件', () => {
  const p = {level:'ba', year:'2', citizen:'yes', incomeStatus:'low'};
  assert.equal(status('private', {...p, school:'u1002'}), 'match');
  assert.equal(status('private', {...p, school:'u0003'}), 'no');
  assert.equal(status('private', {...p, school:'u3002'}), 'no');
  assert.equal(status('low', {...p, school:'u0003'}), 'match');
  assert.equal(status('low', {...p, school:'u3002'}), 'no');
});

test('臺科大電機獎學金辨識正式系名，排除其他系所與私校', () => {
  const p = {school:'u0022', level:'ba', major:'電機工程系', mode:'day', score:'70', conduct:'80'};
  assert.equal(status('ee', p), 'match');
  assert.equal(status('ee', {...p, level:'master', major:'電機工程系碩士班'}), 'match');
  assert.equal(status('ee', {...p, major:'資訊工程系'}), 'no');
  assert.equal(status('ee', {...p, school:'u1002'}), 'no');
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

test('歷史資料涵蓋每所大專，系網連結只對應名錄內的校系且不計入方案', () => {
  const schools = require('./schools.js');
  const { campusSites, departmentNotices } = require('./resources.js');
  const colleges = Object.keys(schools).filter(id => id.startsWith('u'));
  const rows = evaluate({}, today);
  assert.equal(colleges.length, 149);
  assert.deepEqual(new Set(Object.keys(campusSites)), new Set(colleges));
  assert.deepEqual(new Set(rows.filter(r => r.school && !r.department).map(r => r.school)), new Set(colleges));
  assert.equal(rows.length, require('./grants.js').length + 14);
  const sites = new Set();
  for (const [id, {domain, sites: majors}] of Object.entries(campusSites)) {
    assert.match(domain, /^[a-z0-9.-]+\.edu\.tw$/i);
    for (const [major, url] of Object.entries(majors)) {
      assert.ok(schools[id].majors[major], id + major);
      const {hostname, protocol} = new URL(url);
      assert.ok(hostname === domain || hostname.endsWith('.' + domain), url);
      assert.match(protocol, /^https?:$/);
      sites.add(url);
    }
  }
  for (const [site, links] of Object.entries(departmentNotices)) {
    assert.ok(sites.has(site), site);
    for (const [label, url] of links) {
      assert.ok(label.trim());
      assert.equal(new URL(url).protocol, 'https:');
      assert.match(new URL(url).hostname, /\.edu\.tw$/);
    }
  }
});

test('空中大學區分學士和專科，宗教研修學院可選研究所', () => {
  assert.ok(majorOptions('u0A01','ba')['人文學系']);
  assert.ok(!majorOptions('u0A01','ba')['行政管理科']);
  assert.ok(majorOptions('u0A01','junior')['行政管理科']);
  assert.ok(schoolOptions('master').u1R10);
  assert.ok(!schoolOptions('ba').u1R10);
  assert.equal(status('private',{school:'u0A01',level:'ba',year:'2',citizen:'yes'}),'no');
});

function award(id,profile={},at=today) {
  return evaluate(profile,at).find(row=>row.id===id);
}

test('青領年齡邊界、排除身分與前版答案', () => {
  const p={city:"新竹市",youth116:"under",youthExcluded:"no"};
  assert.equal(status("youth",p),"match");
  assert.equal(status("youth",{...p,youth116:"border"}),"maybe");
  assert.equal(status("youth",{...p,youthExcluded:"yes"}),"no");
  assert.equal(status("youth",{city:p.city,youth:"yes"}),"maybe");
  assert.equal(status("youth",p,"2027-03-02 12:00"),"closed");
  assert.match(award("study").period,/補件/);
});

test('校級和系所推薦途徑不套用其他學校的收件期限', () => {
  const p={school:"u0022",level:"ba",major:"電機工程系"};
  const relief=award("ntust-management-alumni",p);
  assert.equal(relief.status,"maybe");
  assert.ok(inScope(relief,"department",p.school,p.major));
  assert.match(relief.missing.join(" "),/特殊個案/);
  assert.equal(status(relief.id,{school:"u0003"}),"no");
  const mech=award("dept-1052-94-1",{school:"u0003",major:"機械工程學系",level:"ba"},"2026-10-28 09:00");
  assert.equal(mech.status,"maybe");
  assert.equal(mech.end,"2026-10-31");
  assert.ok(inScope(mech,"department","u0003","機械工程學系"));
  assert.equal(status(mech.id,{school:"u1052"}),"closed");
  assert.equal(status("uni0001-pol-yi",{school:"u0001",major:"外交學系",level:"ba"}),"no");
  assert.equal(status("uni0001-pol-yi",{school:"u0001",major:"外交學系",level:"master"}),"maybe");
});

test('五專財金科二、三年級與日間、在職、延修限制', () => {
  const p={school:"u0051",major:"財務金融科",level:"early"};
  for (const year of ["2","3"]) {
    const row=award("ntub-fin-chen",{...p,year});
    assert.equal(row.status,"closed");
    assert.deepEqual(row.fail,[]);
    assert.match(row.docs.join(" "),/回饋義務同意書/);
    assert.equal(status(row.id,{...p,year},"2026-10-29 18:00"),"maybe");
  }
  assert.ok(award("ntub-fin-chen",{...p,year:"first"}).fail.length);
  const at="2026-11-20 16:59";
  assert.equal(status("nchu-coop",{mode:"work"},at),"no");
  assert.equal(status("nchu-coop",{year:"extra"},at),"no");
  assert.equal(status("nchu-coop",{mode:"evening"},at),"maybe");
  assert.equal(status("nchu-coop",{},"2026-11-20 17:00"),"closed");
  for (const year of ["extra","5"]) assert.ok(award("nchu-socal",{year}).fail.length);
  assert.equal(award("nchu-socal").end,"2026-08-14 17:00");
  assert.deepEqual(award("nchu-lin",{year:"first",score:55}).fail,[]);
  for (const id of ["merit","ind-aid","ind-award","tainan","nantou"])
    assert.equal(status(id,{school:"u0A01",level:"ba"}),"no",id);
  assert.match(award("ind-award",{year:"first",level:"ba"}).missing.join(" "),/二技/);
});

test('系所的分年級、續領與在職條件', () => {
  const hsu=(major,year)=>status("tcu-hsu",{school:"u1027",level:"ba",major,year});
  assert.equal(hsu("藥學系","3"),"maybe");
  assert.equal(hsu("藥學系","4"),"no");
  assert.equal(hsu("醫學系","5"),"maybe");
  assert.equal(status("ntnu-phy-next",{level:"master",year:"first"}),"maybe");
  assert.equal(status("ntnu-phy-next",{level:"master",year:"2"}),"no");
  assert.equal(status("ntu-ento-li",{level:"ba",year:"first"}),"no");
  assert.equal(status("ntu-ento-li",{level:"phd",year:"first"}),"maybe");
  assert.equal(status("ntust-huang-che-wu",{level:"master",mode:"work"}),"no");
  assert.equal(status("ncnu-cll",{level:"master",mode:"work"}),"no");
  assert.equal(status("tw-u1002-1",{level:"ba",year:"extra"}),"no");
  assert.equal(status("tw-u1292-2",{school:"u1292",level:"junior",year:"extra"},"2026-10-30 16:00"),"no");
  assert.equal(status("tw-u1292-2",{school:"u0003",major:"護理學系",level:"ba"}),"closed");
  assert.equal(status("cycu-env-env",{level:"ba",year:"2"}),"no");
  assert.equal(status("cycu-env-hui",{level:"ba",year:"3",score:72}),"maybe");
});

test('主辦單位收件途徑、名額、幣別及上限', () => {
  const rows=Object.fromEntries(evaluate({},today).map(row=>[row.id,row]));
  for (const id of ["nccu-mba-taishan","nccu-mba-wu"]) {
    assert.match(rows[id].note,/系所/);
    assert.equal(status(id,{level:"ba"}),"no");
  }
  assert.match(rows["nccu-mba-wu"].docs.join(" "),/推薦函/);
  const amounts={"nchu-lin":/15,000/,"nchu-paper":/SSCI.*75,000/,"ndhu-phys-chuanzhi":/最高 10,000.*每案 5,000/,
    "niu-nr-forest":/8,000/,"nuu-ee-hsu":/最高 20,000/,"thu-bio-ma":/工讀/,
    "thu-bio-new":/10,000/,"thu-bio-paul":/1,500 美元.*6,000 美元/,
    "cycu-env-env":/15,000/,"cycu-env-hui":/25,000/};
  for(const [id,pattern] of Object.entries(amounts)) assert.match(rows[id].amount,pattern,id);
});

test('115 學年跨校推薦分開標示校內收件和基金會郵戳日', () => {
  const id='dept-1006-89-2';
  for (const [school,major] of [['u0003','公共事務研究所'],['u0013','政治學系'],['u1001','行政管理暨政策學系'],['u0017','公共行政暨政策學系'],['u1003','政治學系']]) {
    const p={school,major,level:'master'};
    const row=award(id,p,'2026-09-10 08:00');
    assert.equal(row.referral,school);
    assert.equal(row.status,'maybe');
    assert.equal(row.end,'2026-09-30');
    assert.match(row.note,/9\/23.*9\/24/);
    assert.equal(status(id,p,'2026-10-01 00:00'),'closed');
  }
  assert.ok(!inScope(award(id),'department','u0015','電機與機械科技學系技職行政管理碩士在職專班'));
});

test('當期收件、在職專班及衝突學制依各校文件處理', () => {
  const nchu={school:'u0006',major:'資料科學與資訊計算研究所',level:'master'};
  for(const id of ['nchu-math-jen','nchu-math-root']){
    assert.equal(status(id,nchu,'2026-09-18 16:59'),'maybe');
    assert.equal(status(id,nchu,'2026-09-18 17:00'),'closed');
  }
  const p={school:'u1R07',level:'master',citizen:'yes'};
  assert.equal(status('ttcs-aid',{...p,mode:'work'}),'no');
  assert.equal(status('ttcs-aid',{...p,mode:'day',score:50}),'maybe');
  assert.equal(status('ut-chen',{school:'u3002',level:'master'},'2026-09-10 12:00'),'maybe');
  assert.equal(status('cycu-env-forest',{school:'u1004',level:'ba',year:'3'},'2026-09-20 12:00'),'no');
  assert.match(award('ces-hong').amount,/學年共 10 萬/);
});

test('聯大及南應大失效連結改列歷年資料、系辦或同名公告清單', () => {
  const {departmentNotices}=require('./resources.js');
  const links=Object.values(departmentNotices).flat();
  for(const [award,reason,path] of [['台伸營造','109 學年','447873861.pdf#page=7'],['冠軍建材','系辦','5357.php'],['同一戶子女獎學金','公告清單','56-1.php?Lang=zh-tw']]){
    assert.ok(links.some(([label,url])=>label.includes(award)&&label.includes(reason)&&url.endsWith(path)));
  }
  for(const [,url] of links){
    const {hostname,pathname}=new URL(url);
    if(hostname==='arch.nuu.edu.tw'){
      assert.ok(!pathname.startsWith('/p/412-1085-5326.') && !pathname.startsWith('/p/412-1085-5327.'),url);
    }else if(hostname==='admissions.tut.edu.tw'){
      assert.ok(!pathname.startsWith('/p/404-1084-46144.'),url);
    }
  }
});

test('學程和系科依學制顯示，歷年班別保留異動提示', () => {
  const schools = require('./schools.js');
  const examples = [
    ['u0001','人工智慧應用學士學位學程','ba'],
    ['u0002','先進光源科技碩士學位學程','master'],
    ['u0002','永續經營與氣候政策研究所','master'],
    ['u0002','永續科技碩士學位學程','master'],
    ['u1027','觀光餐旅科','early'],
    ['u1027','觀光餐旅科','junior'],
    ['u1027','觀光餐旅系','master'],
    ['u1056','營建與空間設計系','master'],
    ['u1065','烘焙管理系','ba'],
    ['u0053','跨域互動設計學士學位學程','ba'],
  ];
  for (const [school,major,level] of examples) {
    assert.equal(majorOptions(school,level)[major],major);
    assert.equal(validProfile({school,major,level}).major,major);
  }
  assert.ok(!majorOptions('u1027','ba')['觀光餐旅科']);
  assert.ok(!majorOptions('u1056','ba')['營建與空間設計系']);
  assert.ok(!majorOptions('u0002','ba')['永續科技碩士學位學程']);
  assert.match(schools.u0002.notes['先進光源科技博士學位學程'],/裁撤/);
  assert.doesNotMatch(schools.u0002.notes['先進光源科技碩士學位學程'],/裁撤/);
  assert.equal(majorOptions('u0005','ba')['統計學系'],'統計學系');
  assert.equal(majorOptions('u0005','ba')['統計與資料科學學系'],'統計與資料科學學系');
});

test('系組別名限定學校和學制，沿用原系所的選項值', () => {
  assert.deepEqual(majorAliases('u0022','高階科技研發碩士在職學位學程','master'),['高階科技研發碩士學位學程']);
  assert.ok(majorAliases('u0022','設計系','ba').includes('設計系工業設計組'));
  assert.deepEqual(majorAliases('u0003','設計系','ba'),[]);
  assert.ok(majorAliases('u0003','農業經濟學系','ba').includes('農業經濟學系A組'));
  assert.deepEqual(majorAliases('u0003','農業經濟學系','master'),[]);
  assert.ok(!majorOptions('u0022','ba')['設計系工業設計組']);
  for (const [id, school] of Object.entries(require('./schools.js'))) {
    for (const [name,aliases] of Object.entries(school.aliases || {})) {
      assert.ok(school.majors[name],id+name);
      for (const [alias,codes] of Object.entries(aliases)) {
        assert.ok(alias !== name && codes && [...codes].every(code=>school.majors[name].includes(code)),id+alias);
      }
    }
    for (const key of Object.keys(school.notes || {})) assert.ok(school.majors[key],id+key);
  }
});

test('本期發布清單排除過期與待查方案，常態項目標明受理範圍', () => {
  const live=published({},today);
  const ids=new Set(live.map(r=>r.id));
  assert.deepEqual(ids,new Set(Object.keys(require('./intakes.js'))));
  assert.equal(live.length,60);
  assert.deepEqual(['dated','term','rolling'].map(k=>live.filter(r=>r.kind===k).length),[13,7,40]);
  assert.ok(live.every(r=>r.period && r.url && r.docs.length && r.status!=='closed'));
  assert.ok(evaluate({},today).filter(r=>r.status==='closed').every(r=>!ids.has(r.id)));
  assert.ok(!ids.has('merit') && !ids.has('uni0009-math-huang'));
  assert.match(live.find(r=>r.id==='ntu-fl-xifu').period,/僅急難類.*6 個月/);
  assert.equal(live.find(r=>r.id==='study').upcoming,true);
});

test('到期即從比對結果移除，包含跨校推薦、異動提醒及學期下架日', () => {
  const nursing={level:'ba',school:'u0003',major:'護理學系'};
  const find=(id,time,profile={})=>published(profile,time,{study:'原文異動'}).find(r=>r.id===id);
  assert.equal(find('tw-u1085-2','2026-12-31 23:59',nursing).referral,'u0003');
  assert.equal(find('tw-u1085-2','2027-01-01 00:00',nursing),undefined);
  assert.ok(find('study','2027-02-03 11:59').warning);
  assert.equal(find('study','2027-02-03 12:00'),undefined);
  assert.ok(find('dept0030-art-life','2027-02-15 09:00'));
  assert.equal(find('dept0030-art-life','2027-02-23 00:00'),undefined);
  assert.ok(published({},'2027-08-01 00:00').every(r=>r.kind==='rolling'));
});
