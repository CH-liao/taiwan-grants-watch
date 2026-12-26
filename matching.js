"use strict";

const directory = typeof module==="undefined" ? schools : require("./schools.js");
const grants = typeof module==="undefined" ? campusGrants : require("./grants.js");
const listings = typeof module==="undefined" ? intakes : require("./intakes.js");
const levelCodes = {ba:"b",master:"m",phd:"d",junior:"j",early:"e",high:"h"};
const schoolTypes = {national:"其他國立學校",private:"私立學校",local:"直轄市或縣市立學校"};
const schoolLists = new Map();
function schoolOptions(level="") {
  if (!schoolLists.has(level)) {
    const options={};
    for (const [id,school] of Object.entries(directory)) {
      if (level && !Object.values(school.majors).some(codes=>codes.includes(levelCodes[level]))) continue;
      options[id]=school.name+(id.startsWith("h")?" · "+school.city:"");
    }
    schoolLists.set(level,{...options,...schoolTypes});
  }
  return schoolLists.get(level);
}

function majorOptions(school,level="") {
  const options={};
  const entries=Object.hasOwn(directory,school)?[directory[school]]:Object.values(directory);
  for (const entry of entries) {
    if (Object.hasOwn(schoolTypes,school) && entry.type!==school) continue;
    for (const [name,codes] of Object.entries(entry.majors)) {
      if (!level || codes.includes(levelCodes[level])) options[name]=name;
    }
  }
  options.other="其他系所或科別";
  return options;
}

function majorAliases(school, major, level="") {
  const aliases=directory[school]?.aliases?.[major] || {};
  return Object.keys(aliases).filter(alias=>!level || aliases[alias].includes(levelCodes[level]));
}

// Option keys double as the accepted values for locally restored profiles.
const yesNo = {yes:"是", no:"否"};
const cities = "臺北市 新北市 桃園市 臺中市 臺南市 高雄市 基隆市 新竹市 嘉義市 新竹縣 苗栗縣 彰化縣 南投縣 雲林縣 嘉義縣 屏東縣 宜蘭縣 花蓮縣 臺東縣 澎湖縣 金門縣 連江縣".split(" ");
const fields = {
  level:["目前學制", {ba:"學士班",junior:"二專或五專後二年",master:"碩士班",phd:"博士班",high:"高中職",early:"五專前三年"}],
  year:["目前年級", {first:"一上",later:"一下",2:"二年級",3:"三年級",4:"四年級",5:"五年級以上",extra:"延修"}],
  school:["國內學校", schoolOptions],
  major:["就讀系所／科別", majorOptions],
  city:["戶籍縣市",Object.fromEntries(cities.map(c=>[c,c]))],
  resident:["設籍已滿半年",yesNo],
  score:["上學期平均",100],
  incomeStatus:["政府認定家戶身分",{low:"低收入戶",mid:"中低收入戶",none:"皆非"}],
  citizen:["中華民國國籍",yesNo],
  mode:["修業方式",{day:"日間一般生",evening:"進修部",work:"在職專班"}],
  passed:["上學期各科皆及格",yesNo],
  conduct:["上學期操行分數",100],
  clean:["上學期無曠課、記過，且警告未達三支",yesNo],
  rank:["上學年班排前 30%",yesNo],
  annualConduct:["上學年操行 ≥ 80 或 A−，且未受申誡或警告以上處分",yesNo],
  hardship:["有導師開立的家境清寒或家庭變故證明",yesNo],
  special:["特殊境遇家庭子女或孫子女（具有效證明）",yesNo],
  indigenous:["具原住民身分",yesNo],
  disability:["身障證明、手冊或鑑定",{self:"學生本人",parent:"父母或法定監護人",assessment:"僅有法定特教身障鑑定證明",none:"皆非"}],
  income:["家庭年所得區間（新臺幣）",{a:"50 萬元以下",b:"逾 50 萬至 70 萬元",c:"逾 70 萬至 90 萬元",d:"逾 90 萬至 220 萬元",e:"逾 220 萬元"}],
  eligible:["勵學獎學金的經濟不利資格",{a:"A 類｜具指定學雜費減免資格",b:"B 類｜符合助學金資格或校方認定經濟不利",none:"皆不符合"}],
  otherAward:["已領其他公部門獎學金",yesNo],
  funded:["享政府公費或校方全額負擔學雜費及食宿",yesNo],
  youth116:["應屆高中職畢（肄）業、有探索需求，於 2027/7/31 的年齡",{under:"符合且未滿 22 歲",border:"符合且滿 22 歲未滿 23 歲",no:"已逾 22 歲或不符合前述身分"}],
  youthExcluded:["116 學年就讀指定產學攜手專班，或屬計畫排除的公職、公營人員（含已錄取未到職）",yesNo],
  plan:["海外留學規劃",{phd:"海外實體博士班",master:"海外實體碩士班",none:"無此規劃"}],
  masterRoute:["符合簡章碩士班例外（學群、國別或指定身分）",yesNo],
  doctorate:["支領前已取得博士學位",yesNo]
};

function validProfile(raw) {
  const profile = {};
  for (const [key,[,options]] of Object.entries(fields)) {
    let value = String(raw?.[key] ?? "").trim();
    if (!value) continue;
    if (key==="school") {
      if (value==="ntust") value="u0022";
      if (Object.hasOwn(schoolOptions(profile.level),value)) profile.school=value;
    } else if (key==="major") {
      if (raw.school && !profile.school) continue;
      if (value==="ee") value=({master:"電機工程系碩士班",phd:"電機工程系博士班"})[profile.level] || "電機工程系";
      if (Object.hasOwn(majorOptions(profile.school,profile.level),value)) profile.major=value;
    } else if (typeof options === "number") {
      if (/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) && Number(value)<=options) profile[key]=value;
    } else if (Object.hasOwn(options,value)) profile[key]=value;
  }
  return profile;
}

// A forwarding department's deadline and course restrictions apply only at that institution.
function otherRoute(row,school,major) {
  if(!directory[school] || !school.startsWith("u") || row.school===school) return false;
  const matches=name=>row.alsoAt?.[school]?.includes(name) ||
    row.externalScope?.some(term=>name.includes(term));
  if (!row.alsoAt && !row.externalScope) return false;
  return major ? Boolean(matches(major)) : Object.keys(directory[school].majors).some(matches);
}

function inScope(row,scope,school,major) {
  const source=row.department?"department":row.school?"school":"public";
  if (scope!=="all" && scope!==source) return false;
  if (!row.school || !directory[school]) return true;
  return otherRoute(row,school,major) ||
    (row.school===school && (!row.majors || !major || !!row.crossMajor || row.majors.includes(major)));
}

function ended(end, now) {
  return end && (end.length===10 ? now.slice(0,10)>end : now>=end);
}

function evaluate(raw, now, updates={}) {
  return evaluateRules(raw,now,updates,listings);
}

// The full archive remains available for regression tests and manual rechecks.
function evaluateRules(raw, now, updates={}, published=null) {
  const p=validProfile(raw);
  // Unknown is distinct from a negative answer, including inside alternative routes.
  const is=(key,...options)=>p[key]===undefined ? null : options.includes(p[key]);
  const yes=key=>is(key,"yes"), no=key=>is(key,"no");
  const atLeast=(key,min)=>p[key]===undefined ? null : Number(p[key])>=min;
  const any=(...values)=>values.includes(true) ? true : values.includes(null) ? null : false;
  const check=(key,text,value=yes(key))=>({key,text,value});
  const remaining=(...keys)=>keys.find(key=>!p[key]);
  const benefitCheck=check(remaining("otherAward","funded"),"另查政府獎學金及公費兼領限制",no("funded")&&no("otherAward")?true:null);
  const firstTerm=p.year==="first";
  const grade=n=>check("score","上學期平均至少 "+n+" 分",atLeast("score",n));
  const aidScore=atLeast("score",60);
  const exception=(!p.city||p.city==="臺東縣") && aidScore===false;
  const campus=check("level","大專或研究所在學",is("level","junior","ba","master","phd"));
  const openUniversity=["u0A01","u3A01"].includes(p.school);
  const openExclusion=openUniversity?[check("school","不適用空中大學",false)]:[];
  const college=check("level","二專、五專後二年或學士班",is("level","junior","ba"));
  const ordinary=check("year","修業年限內",is("year","first","later","2","3","4","5"));
  const afterFirst=check("year","非一年級上學期",is("year","later","2","3","4","5","extra"));
  const schoolType=directory[p.school]?.type || p.school;
  const privateHigh=schoolType==="private" && (p.level==="high" || p.school.startsWith("h"));
  const localSchool=check("school","國立或教育部主管私校",!schoolType || privateHigh ? null : schoolType!=="local");
  const highPlus=check("level","高中職或大專以上",p.level ? true : null);
  const citizen=check("citizen","具中華民國國籍");
  const registered=check("city","在臺設有戶籍",p.city ? true : null);
  const cityChecks=city=>[check("city","設籍"+city,is("city",city)),check("resident","設籍滿 6 個月")];
  const means=check("incomeStatus","低收或中低收入戶",is("incomeStatus","low","mid"));
  const poor=check("hardship","具導師清寒或變故證明");
  const cleanAward=check("otherAward","未領其他公部門獎學金",no("otherAward"));
  const selfPaid=check("funded","非公費或校方全額供給",no("funded"));
  const regular=check("mode","日間或進修學制，非在職專班",is("mode","day","evening"));
  const nativeScore=n=>firstTerm ? check(null,"一般新生核對高三上下學期成績；二技新生另向校方確認原校專科成績採計",null) : grade(n);
  const behavior=check("conduct","上學期操行至少 80 分",atLeast("conduct",80));
  const enrolled=id=>check("school",directory[id].name+"在學",
    id!=="u0022" && p.school===directory[id].type ? null : is("school",id));
  const ntust=enrolled("u0022");
  const eeMajors=Object.keys(directory.u0022.majors).filter(name=>/^電機工程系($|碩士班|博士班|_)/.test(name));
  const majorCheck=(name,majors)=>check("major",name,is("major",...majors));
  const ee=majorCheck("電機工程系所",eeMajors);
  const native=check("indigenous","具原住民身分");
  const cip="https://law.cip.gov.tw/LawContent.aspx?id=FL029068&media=print";
  const cipDocs=["線上填表後列印、簽名或蓋章","含班排及班級人數的上學期成績單，一般新生備高三上下學期成績，二技新生依校方規定備專科成績","查驗不到身分時補戶籍或低收、中低收入戶證明"];
  const cipNote="獎、助學金限領一項，依名額審查。排除在職專班、推廣教育、空大等要點第 2 點所列學制。新生應另核對採計方式。";
  const tuitionNote="同類政府減免原則擇一，重讀、轉學或雙重學籍請先向學校核對。";
  const tuitionTime="依校方學雜費減免收件期";
  const household="詳記事戶口名簿或近 3 個月內詳記事戶籍證明";
  const programs=[
    // archive:start
    {
      id:"merit",title:"大專校院清寒優秀學生勵學獎學金",agency:"教育部",amount:"A 類每月 8,000 元 · B 類每月 10,000 元",
      url:"https://edu.law.moe.gov.tw/LawContent.aspx?id=GL002414",
      rules:[citizen,check("school","非宗教研修學院、空大或軍警校院",p.school?!openUniversity&&!p.school.startsWith("u1R"):null),check("level","專科或學士班",is("level","early","junior","ba")),check("year","二年級以上，非延修",is("year","2","3","4","5")),regular,
        check("eligible","具 A 類或 B 類經濟不利資格",is("eligible","a","b")),check("rank","上學年班排前 30% 以內"),check("annualConduct","上學年操行與獎懲達標"),
        benefitCheck],
      period:"由學校審查，請查校內通知",docs:["先向學校確認是否須補交經濟資格與成績佐證"],
      note:"A 類含特定學雜費減免資格，B 類含不利處境助學資格或校方認定。校方可提高標準。宗教研修、空大及軍警校院不適用。同質政府獎學金與公費有兼領限制。"
    },
    // archive:end
    {
      id:"private",title:"私立大專校院學雜費差額減免",agency:"教育部",amount:"每學期最高 17,500 元",
      url:"https://www.edu.tw/helpdreams/cp.aspx?Create=1&n=12DCCAD47B49E27F",
      rules:[college,citizen,ordinary,check("school","國內私立學校",schoolType ? schoolType==="private" : null)],
      period:"註冊時由學校直接減免",docs:["核對繳費單上的減免金額，通常免申請"],
      note:"進修學制按學分費 50% 計算，統一收費者比照日間學制。"+tuitionNote
    },
    {
      id:"low",title:"低收入戶與中低收入戶學雜費減免",agency:"教育部",amount:"低收全免 · 中低收減免 60%",
      url:"https://edu.law.moe.gov.tw/LawContent.aspx?id=GL000545",
      rules:[highPlus,localSchool,ordinary,means],period:tuitionTime,
      docs:["校方申請表","低收或中低收入戶證明，未檢附時由校方電子查驗"],
      note:"依戶籍地政府認定，重修與補修費用除外。"+tuitionNote
    },
    {
      id:"special",title:"特殊境遇家庭子女、孫子女學雜費減免",agency:"教育部",amount:"專科以上減免 60%",
      url:"https://edu.law.moe.gov.tw/LawContent.aspx?id=GL001194",
      rules:[highPlus,localSchool,ordinary,check("special","具有效特殊境遇家庭子女或孫子女資格")],period:tuitionTime,
      docs:["校方申請書",household,"有效的特殊境遇家庭身分證明"],
      note:"高中職依辦法第 5 條另計，重修及補修除外。單親身分不能直接代替證明。"+tuitionNote
    },
    {
      id:"disability",title:"身心障礙學生及身障人士子女就學費用減免",agency:"教育部",amount:"按程度減免 40%、70% 或全額",
      url:"https://edu.law.moe.gov.tw/LawContent.aspx?id=FL009158",
      rules:[highPlus,check("disability","本人或家屬身障資格、法定特教鑑定",is("disability","self","parent","assessment")),
        check("income","最近一年家庭所得不逾 220 萬元",is("income","a","b","c","d")),
        ...(p.disability==="parent"?[ordinary,...(is("level","master","phd")?[regular]:[])]:[])],
      period:tuitionTime,docs:["學校申請表",household,"身障證明、手冊或法定鑑定證明，依規定辦理電子查驗"],
      note:"所得含分離課稅所得，計入人員依婚姻與家庭情形認定。本人和子女的延修及重補修規定不同，僅持法定特教鑑定證明者按輕度標準，請核對第 11 條。"+tuitionNote
    },
    // archive:start
    {
      id:"ind-award",title:"大專校院原住民學生獎學金",agency:"原民會",amount:"每學期 32,000 元",url:cip,
      rules:[college,...openExclusion,ordinary,native,nativeScore(70),selfPaid,regular],
      period:"本期收件日請查原民會及校內公告",docs:cipDocs,note:cipNote
    },
    {
      id:"ind-aid",title:"大專校院原住民學生助學金",agency:"原民會",amount:"一般 20,000 元 · 低收 30,000 元",url:cip,
      rules:[college,...openExclusion,ordinary,native,firstTerm?nativeScore(60):check(exception?remaining("city"):"score","上學期平均至少 60 分，蘭嶼雅美族另有例外",exception?null:aidScore),selfPaid,regular],
      period:"本期收件日請查原民會及校內公告",docs:cipDocs,
      note:"設籍蘭嶼鄉且具雅美族身分者另有一般助學金例外。中低收助學金 20,000 元，原則須服務 24 小時。"+cipNote
    },
    {
      id:"taichung",title:"中等以上學校勤學優秀學生獎學金",agency:"臺中市",amount:"大專組每學期原則 3,000 元",
      url:"https://law.taichung.gov.tw/LawContent.aspx?id=GL000891",
      rules:[highPlus,...cityChecks("臺中市"),grade(80),check("passed","上學期各科及格"),cleanAward,
        check(remaining("incomeStatus","hardship"),"低收、中低收或導師證明清寒",any(means.value,poor.value))],
      period:"學校彙送 2/20–3/20、9/15–10/15",docs:["申請書","戶口名簿或戶籍謄本影本","校方查證造冊或導師證明","學校蓋章的上學期百分制成績單影本"],
      note:"不受理個人直送，請提早向學校申請。研究所亦屬大專組，五專前三年屬高中組，每名原則 2,000 元。"
    },
    {
      id:"tainan",title:"臺南市清寒優秀學生獎學金",agency:"臺南市",amount:"大專組每學期原則 5,000 元",
      url:"https://law01.tainan.gov.tw/glrsnewsout/LawContent.aspx?id=FL061007&media=print",
      rules:[...openExclusion,check("level","高中職、專科或學士",is("level","ba","junior","high","early")),...cityChecks("臺南市"),afterFirst,ordinary,
        check("mode","日間一般生",is("mode","day")),p.level?grade(is("level","early","high")?75:80):check("level","依學制核對 75 或 80 分門檻",atLeast("score",75)===false?false:null),
        check(remaining("incomeStatus","special","income"),"低收、中低收、特殊境遇或家庭年所得不逾 50 萬",any(means.value,yes("special"),is("income","a"))),
        check("clean","上學期無曠課、記過，且警告未達三支"),benefitCheck],
      period:"學校彙送 3/1–3/31、9/15–10/15",docs:["申請書與戶籍證明","前學期成績、出勤與獎懲紀錄","在學證明或學生證影本","經濟身分證明或最近年度所得資料清單"],
      note:"高中職及五專前三年原則 3,000 元。實習、進修部與公費生等不適用。曾受警告、獲其他獎項者，請確認第 3、9 點及當期校規。"
    },
    {
      id:"nantou",title:"南投縣清寒優秀學生獎學金（大專以上組）",agency:"南投縣",amount:"每學期 3,000 元",
      url:"https://glrs.nantou.gov.tw/LawContent.aspx?id=GL000436&media=print",
      rules:[campus,...openExclusion,...cityChecks("南投縣"),afterFirst,regular,grade(80),behavior,cleanAward,
        check("funded","非公費生",no("funded")||null),check(remaining("incomeStatus","hardship"),"低收或導師證明清寒",any(is("incomeStatus","low"),poor.value))],
      period:"每學期由學校初審，請查校內期限",docs:["申請書","戶籍謄本或戶口名簿影本","成績單與學生證影本","低收入戶或導師證明，身障者另查應附資料"],
      note:"此處只比對大專以上組，含碩博士。排除空大、在職進修、推廣學分班、實習生與學分費補助學生。"
    },
    {
      id:"ee",title:"電機系所陳朝旺先生獎學金",agency:"臺科大",amount:"每名 20,000 元",
      school:"u0022",department:"電機工程系所",majors:eeMajors,
      url:"https://sa.ntust.edu.tw/Scholarship_doc/A106-02Method.pdf",
      rules:[ntust,ee,campus,check("mode","一般生",is("mode","day")),grade(70),behavior],
      period:"每學期查學務處公告，當期名額待核對",docs:["申請書及自傳","前一學期成績單","依組別附清寒或競賽等證明"],
      note:"依 111 年 11 月修正版，經費用完即止。包括碩、博士，學業也可採 GPA 2.44，系統只比對百分制。"
    },
    {
      id:"ntust",title:"115 學年度不利處境助學金",agency:"臺科大",amount:"依學制與所得級距核定",
      school:"u0022",
      url:"https://student.ntust.edu.tw/p/405-1053-82565,c8425.php?Lang=zh-tw",
      rules:[ntust,check("level","學士或碩博士",is("level","ba","master","phd")),citizen,registered,ordinary,...(is("level","master","phd")?[regular]:[]),...(is("level","ba","master")?[check("year","大學及碩士限四年內",is("year","first","later","2","3","4"))]:[]),check("income","年所得符合學制門檻",is("level","ba")?is("income","a","b","c"):is("level","master","phd")?is("income","a","b"):null)],
      period:"本期 2026/09/01–10/08，郵寄看郵戳",end:"2026-10-08",
      docs:["列印並簽名的申請表","本人及關係人詳記事戶籍資料，採戶口名簿時另附未異動查詢結果","有外籍關係人或上學期未修課者請核對附件"],
      note:"本期學士年所得上限 90 萬，研究所 70 萬。另查利息、不動產、前學期 GP 1.7、新生例外及重複補助限制。不可套用到下學年。"
    },
    // archive:end
    {
      id:"youth",title:"116 年青年生涯領航計畫",agency:"青年署",amount:"計畫補助最高 28.5 萬元",
      url:"https://ycnp.yda.gov.tw/default/index/announcement.detail?sn=51",
      rules:[registered,check("youth116","應屆高中職畢（肄）業、有探索需求，2027/7/31 年齡未逾 22 歲",p.youth116==="border"?null:is("youth116","under")),
        check("youthExcluded","不屬指定專班及公職、公營事業排除身分",no("youthExcluded"))],
      start:"2026-12-01 12:00",end:"2027-03-02 12:00",period:"請至青領計畫官網註冊",
      docs:["確認身分及當期資格，系統驗證未通過須附證明","線上提交兩年體驗學習企劃及切結書","申請截止日前未滿 18 歲者，附法定代理人簽署的同意書"],
      note:"計畫第四點、青年署問答及教育部新聞稿寫「未逾 22 歲」，報名公告寫「未滿 22 歲」。2027/7/31 已滿 22 歲而未滿 23 歲者，請向青年署確認。排除 116 學年度將就讀教育部核定技專校院產學攜手合作計畫專班者，以及受有俸給的文武職公務員及公營事業機構純勞工以外人員（含已錄取未到職）。"
    },
    {
      id:"study",title:"116 年教育部留學獎學金甄試",agency:"教育部",amount:"一般生每年 16,000 美元",
      url:"https://ws.moe.edu.tw/001/Upload/7/relfile/10012/108485/0f85cc5b-af23-487c-a423-0ba49a17be20.pdf#page=3",
      rules:[citizen,registered,check("plan","擬讀海外實體碩博士班",is("plan","phd","master")),
        ...(p.plan==="master"?[check("masterRoute","符合簡章規定的碩士班例外")]:[]),check("doctorate","支領前尚無博士學位",no("doctorate"))],
      start:"2027-01-11 08:30",end:"2027-02-03 12:00",period:"3/1 08:30 至 3/12 17:00 僅限合規入學許可補件",
      docs:["繳費證明及親簽報名表","學歷或考試資格證明","入學許可、在學證明或規定切結書","系所排名佐證及大學以上成績單","依簡章第七點補齊各類別其餘資料"],
      note:"一般生原則限博士。碩士須符藝術、建築規劃設計、特定新南向國家或指定身分等例外。另查簡章第五點的年齡、學歷、入學與公費限制，排除中國大陸及港澳。"
    }
  ];

  const oneOf=(key,values)=>check(key,values.map(v=>fields[key][1][v]).join("或"),is(key,...values));
  if (published) {
    for (const item of programs) Object.assign(item,published[item.id]);
  }
  for (const original of grants) {
    if (published && !published[original.id]) continue;
    const g=published?{...original,...published[original.id]}:original;
    const school=directory[g.school];
    if(otherRoute(g,p.school,p.major)){
      programs.push({id:g.id,kind:g.kind,title:g.title,url:g.url,school:g.school,department:g.department,
        alsoAt:g.alsoAt,externalScope:g.externalScope,referral:p.school,agency:school.name+"轉知 · 跨校資格另核",
        amount:g.amount,start:g.outsideStart,end:g.outsideEnd,note:g.outsideNote||g.note,
        period:(g.outsideEnd && !g.outsideStart?"主辦方本梯截止 "+g.outsideEnd+"，":"")+"請向就讀學校確認推薦與收件期限",
        docs:["向本校系辦核對適用班別、推薦程序與本期應備文件"],
        rules:[...(g.outsideLevels?[oneOf("level",g.outsideLevels)]:[]),
          check(null,"原公告另列其他學校或相關系組。請查本校適用資格，原校內部期限及遴選條件不套用。",null)]});
      continue;
    }
    const rules=[enrolled(g.school),g.levels?oneOf("level",g.levels):
      p.level==="early"?check(null,"請確認是否開放五專前三年",null):campus];
    if (g.crossMajor && !g.majors.includes(p.major)) {
      rules.push(check("major",g.crossMajor,null));
    } else if (g.majors) rules.push(majorCheck(g.department,g.majors));
    if (g.majorLevels?.[p.major]) rules.push(oneOf("level",g.majorLevels[p.major]));
    const year=g.majorYears?.[p.major];
    if (year) rules.push(year==="5" && p.year==="5"
      ? check(null,"僅限五年級，六年級以上不適用",null) : oneOf("year",[year]));
    if (g.undergradListing && p.level!=="ba") rules.push(check("level","系網列於大學部，其他學制請先洽系辦核對",null));
    if (g.excludeWork===true || (g.excludeWork && g.excludeWork===p.level)) rules.push(regular);
    if (g.graduateMode && is("level","master","phd")) rules.push(oneOf("mode",[g.graduateMode]));
    if (g.years) rules.push(oneOf("year",g.years));
    if (g.yearsByLevel) {
      const years=g.yearsByLevel[p.level];
      if (years) rules.push(oneOf("year",years));
      else if (!p.level) rules.push(check("level","依學制核對年級",null));
    }
    if (g.mode) rules.push(oneOf("mode",[g.mode]));
    if (g.incomeStatus) rules.push(oneOf("incomeStatus",g.incomeStatus));
    if (g.cities) rules.push(check("city","設籍"+g.cities.join("或"),is("city",...g.cities)));
    if (g.citizen) rules.push(citizen);
    if (g.minScore) rules.push(grade(g.scoreByLevel?.[p.level] ?? g.minScore));
    if (g.minConduct) rules.push(check("conduct","上學期操行至少 "+g.minConduct+" 分",atLeast("conduct",g.minConduct)));
    if (g.manual) rules.push(check(null,g.manual,null));
    programs.push({...g,agency:g.agency || school.name+" · "+(g.department||"校級"),rules});
  }
  const visible=published ? programs.filter(item=>published[item.id] &&
    !ended(item.end,now) && !ended(published[item.id].through,now)) : programs;
  return visible.map(item=>{
    const {rules,...row}=item;
    const pass=[], missing=[], fail=[], needs=[];
    for (const rule of rules) {
      if (rule.value===true) pass.push(rule.text);
      else if (rule.value===false) fail.push(rule.text);
      else { missing.push(rule.text); if(rule.key && !p[rule.key]) needs.push(rule.key); }
    }
    if (p.level==="early" && is("year","4","5")) {
      missing.push("學校、學制或年級不一致，請修正");
    }
    if (!row.school && openUniversity && !fail.length && rules.some(rule=>rule.key==="level")) {
      missing.push("空中大學學籍及修課限制請依個別辦法核對");
    }
    const alert=updates[item.id];
    if (alert) { missing.push(alert); row.warning=alert; }
    const closed=ended(row.end,now);
    const status=closed && !alert?"closed":fail.length?"no":missing.length?"maybe":"match";
    return {...row,status,pass,missing,fail,needs,upcoming:Boolean(row.start && now<row.start)};
  });
}

if(typeof module!=="undefined") module.exports={evaluate,evaluateRules,fields,validProfile,schoolOptions,majorOptions,majorAliases,inScope};
