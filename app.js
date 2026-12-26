"use strict";
const $ = id=>document.getElementById(id);
const groups = [
  ["就學與戶籍", "level year school major city resident score incomeStatus citizen mode"],
  ["成績與獎懲", "passed conduct clean rank annualConduct"],
  ["經濟與身分", "hardship special indigenous disability income eligible otherAward funded"],
  ["青領與海外留學", "youth plan masterRoute doctorate"]
];
const statusNames = {all:"全部",match:"初步相符",maybe:"待確認",no:"條件不符",closed:"已截止",saved:"收藏"};
const saved = new Set(), ready = new Set(), expanded = new Set();
const storageKey = "taiwan-grants-watch.profile.v1";
const profile = $("profile");
const alerts = Object.fromEntries(Array.from(document.querySelectorAll("[data-review]"),el=>[el.dataset.review,el.textContent]));
const demo = {level:"ba", year:"2", school:"private", city:"臺中市", resident:"yes", score:"85", conduct:"82", passed:"yes", incomeStatus:"low", citizen:"yes", mode:"day", otherAward:"no", funded:"no"};
let filterBy="all";

function create(tag,text,cls) {
  const n=document.createElement(tag);
  if(text!==undefined) n.textContent=text;
  if(cls) n.className=cls;
  return n;
}
function action(label,cls,fn) {
  const btn=create("button",label,cls);
  btn.type="button";
  btn.onclick=fn;
  return btn;
}
function setupForm() {
  for(const [index,[name,keys]] of groups.entries()){
    const group=create("details",undefined,"group");
    group.open=index===0;
    const inputs=create("div",undefined,"inputs");
    group.append(create("summary",name),inputs);
    for(const key of keys.split(" ")){
      const [caption,choices]=fields[key];
      const label=create("label",caption,caption.length>7||["income","disability","eligible","plan"].includes(key)?"wide":"");
      const control=create(typeof choices==="number"?"input":"select");
      control.name=key;
      control.id="f-"+key;
      if(control.tagName==="SELECT"){
        control.add(new Option("未填",""));
        const ids=key==="year"?["first","later","2","3","4","5","extra"]:Object.keys(choices);
        for(const id of ids) control.add(new Option(choices[id],id));
      }else{
        Object.assign(control,{type:"number",min:"0",max:String(choices),step:"any",placeholder:"0–100",inputMode:"decimal"});
      }
      label.append(control);
      inputs.append(label);
    }
    if(index===0) group.append(create("p","學校與系所僅細分臺科大及電機系所。其他學校請選校別。","sub"));
    if(index===2) group.append(create("p","所得採計人口因方案而異。若無法確定，請將所得留白。","sub"));
    profile.append(group);
  }
  profile.onsubmit=e=>e.preventDefault();
}
function profileData(){
  return validProfile(Object.fromEntries(new FormData(profile)));
}
function fill(data){
  profile.reset();
  for(const [key,value] of Object.entries(validProfile(data))) $("f-"+key).value=value;
}
function persist(){
  if(!$("remember").checked) return;
  try{
    localStorage.setItem(storageKey,JSON.stringify({profile:profileData(),saved:[...saved],ready:[...ready]}));
    $("privacyText").textContent="已保存在目前瀏覽器。取消勾選即可刪除。";
  }catch{
    $("privacyText").textContent="此環境無法儲存，請勿依賴記憶功能。";
  }
}
function forget(){
  $("remember").checked=false;
  try{
    localStorage.removeItem(storageKey);
    $("privacyText").textContent="目前不儲存。共用裝置請勿勾選。";
  }catch{
    $("privacyText").textContent="無法存取儲存區。若曾記住資料，請另清除瀏覽器的網站資料。";
  }
}
function restore(){
  try{
    const raw=localStorage.getItem(storageKey);
    if(!raw) return;
    const data=JSON.parse(raw);
    if(!data.profile||!Array.isArray(data.saved)||!Array.isArray(data.ready)) throw Error();
    fill(data.profile);
    for(const id of data.saved) if(typeof id==="string") saved.add(id);
    for(const id of data.ready) if(typeof id==="string") ready.add(id);
    $("remember").checked=true;
    $("privacyText").textContent="已讀取本機資料。取消勾選即可刪除。";
  }catch{
    $("privacyText").textContent="儲存區無法讀取，暫以不儲存模式使用。";
  }
}
function taipeiNow(){
  const parts=Object.fromEntries(new Intl.DateTimeFormat("en-GB",{
    timeZone:"Asia/Taipei",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"
  }).formatToParts(new Date()).map(t=>[t.type,t.value]));
  return parts.year+"-"+parts.month+"-"+parts.day+" "+parts.hour+":"+parts.minute;
}
function evidence(row) {
  const reason=create("div",undefined,"reason");
  for(const [label,items,cls] of [["未達條件",row.fail,"bad"],["已符合",row.pass,"yes"],["待確認",row.missing,"missing"]]){
    if(!items.length) continue;
    const line=create("p",undefined,cls);
    line.append(create("b",label),items.join("、"));
    if(cls==="missing"&&row.needs.length){
      const key=row.needs[0];
      line.append(action("補填條件","fill",()=>{
        const field=$("f-"+key);
        field.closest("details").open=true;
        field.focus({preventScroll:true});
        field.scrollIntoView({block:"center"});
      }));
    }
    reason.append(line);
  }
  return reason;
}
function external(href,label){
  const a=create("a",label+" ↗");
  a.href=href;
  a.target="_blank";
  a.rel="noopener noreferrer";
  return a;
}
function card(row){
  const box=create("article",undefined,"grant "+row.status);
  box.id="grant-"+row.id;
  const bar=create("div",undefined,"bar");
  bar.append(create("span",statusNames[row.status],"badge"),row.agency);
  const save=action(saved.has(row.id)?"★ 已收藏":"☆ 收藏","saved",()=>{
    if(saved.has(row.id)) saved.delete(row.id); else saved.add(row.id);
    persist();
    render();
    const next=$(box.id)?.querySelector(".saved")||$("resultTitle");
    next.focus({preventScroll:true});
  });
  save.setAttribute("aria-pressed",String(saved.has(row.id)));
  save.setAttribute("aria-label",save.textContent+" "+row.title);
  let period=row.period;
  if(row.warning) period="公告有異動或未能核對，請先確認當期收件時間";
  else if(row.start) period=(row.upcoming?"尚未開始 · ":"")+row.start+" 至 "+row.end+"　"+period;
  box.append(bar,save,create("h3",row.title),create("div",row.amount,"money"),create("p",period,"period"),evidence(row));
  const foot=create("div",undefined,"programFoot");
  const more=create("div",undefined,"more");
  more.id="docs-"+row.id;
  const button=action("","",()=>{
    if(expanded.has(row.id)) expanded.delete(row.id); else expanded.add(row.id);
    update();
  });
  button.setAttribute("aria-controls",more.id);
  function update(){
    const count=row.docs.filter((_,i)=>ready.has(row.id+":"+i)).length;
    more.hidden=!expanded.has(row.id);
    button.setAttribute("aria-expanded",String(!more.hidden));
    button.textContent=(more.hidden?"＋ ":"− ")+"文件與注意事項　"+count+" / "+row.docs.length;
  }
  foot.append(button,external(row.url,"官方原文"));
  const list=create("div",undefined,"checklist");
  for(const [i,doc] of row.docs.entries()){
    const key=row.id+":"+i;
    const label=create("label"), check=create("input");
    check.type="checkbox";
    check.checked=ready.has(key);
    check.onchange=()=>{
      if(check.checked) ready.add(key); else ready.delete(key);
      update(); persist();
    };
    label.append(check,create("span",doc));
    list.append(label);
  }
  more.append(create("strong","申請前逐項確認"),list,create("p",row.note));
  if(row.id.startsWith("ind-"))more.append(external("https://www.gov.tw/News_Content_2_370175","申辦與文件說明"));
  update();
  box.append(foot,more);
  return box;
}
function render(){
  const data=profileData(), now=taipeiNow();
  const invalid=profile.querySelector(":invalid");
  $("invalid").hidden=!invalid;
  $("invalid").textContent=invalid?"成績請填 0 到 100。無效欄位將視為未填。":"";
  const normalize=text=>text.toLowerCase().replaceAll("台","臺");
  const text=normalize($("search").value.trim());
  const rows=evaluate(data,now,alerts).filter(row=>
    normalize([row.title,row.agency,row.amount,row.note,...row.pass,...row.fail,...row.missing].join(" ")).includes(text));
  const rank={match:0, maybe:1, no:2, closed:3};
  rows.sort((a,b)=>rank[a.status]-rank[b.status] || b.pass.length-a.pass.length || a.missing.length-b.missing.length ||
    (a.end||"z").localeCompare(b.end||"z"));
  const inTab=(r,key)=>key==="all"||(key==="saved"?saved.has(r.id):key===r.status);
  for(const btn of $("filters").children){
    btn.setAttribute("aria-pressed",String(btn.dataset.key===filterBy));
    btn.querySelector("b").textContent=rows.filter(item=>inTab(item,btn.dataset.key)).length;
  }
  const shown=rows.filter(row=>inTab(row,filterBy));
  const count=Object.keys(data).length;
  $("summary").textContent=(count?"已填 "+count+" 項條件":"可先試填範例，或自行輸入條件")+"　·　顯示 "+shown.length+" 項　·　初篩不保證錄取或正在收件";
  const list=$("cards");
  list.replaceChildren(...shown.map(card));
  if(!shown.length){
    const empty=create("div",undefined,"empty");
    empty.append(create("strong",filterBy==="saved"&&!text?"尚未收藏方案":"目前沒有符合篩選的方案"),
      create("p","可查看全部方案與尚待確認的條件。"),action("顯示全部","",()=>{resetFilter();$("resultTitle").focus()}));
    list.append(empty);
  }
}
function resetFilter(){
  filterBy="all"; $("search").value=""; render();
}
function switchTab(board){
  $("matches").hidden=board;
  $("notices").hidden=!board;
  $("toMatch").setAttribute("aria-pressed",String(!board));
  $("toNotices").setAttribute("aria-pressed",String(board));
}
for(const [key,label] of Object.entries(statusNames)){
  const btn=action(label,"",()=>{filterBy=key;render()});
  btn.dataset.key=key;
  btn.append(create("b"));
  $("filters").append(btn);
}
$("toMatch").onclick=()=>switchTab(false);
$("toNotices").onclick=()=>switchTab(true);
$("search").oninput=render;
$("remember").onchange=e=>e.target.checked?persist():forget();
$("jump").onclick=()=>{ $("resultTitle").focus(); $("results").scrollIntoView() };
$("clear").onclick=()=>{
  if((saved.size||ready.size||Object.keys(profileData()).length||$("remember").checked) &&
     !confirm("清除所有條件、收藏、文件勾選與本機記錄？")) return;
  forget(); profile.reset(); saved.clear(); ready.clear(); expanded.clear(); resetFilter();
};
$("example").onclick=()=>{
  if(Object.keys(profileData()).length && !confirm("以虛構範例取代目前條件？已儲存的個人資料不會被覆寫。"))return;
  $("remember").checked=false;
  $("privacyText").textContent="範例未儲存。重新載入可取回先前記住的條件。";
  fill(demo); resetFilter();
};
profile.oninput=()=>{render();persist()};
setupForm(); restore(); render();
