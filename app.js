"use strict";
const $ = id=>document.getElementById(id);
const groups = [
  ["就學與戶籍", "level year school major city resident score incomeStatus citizen mode"],
  ["成績與獎懲", "passed conduct clean rank annualConduct"],
  ["經濟與身分", "hardship special indigenous disability income eligible otherAward funded"],
  ["青領與海外留學", "youth116 youthExcluded plan masterRoute doctorate"]
];
const statusNames = {all:"全部",match:"初步相符",maybe:"待確認",no:"條件不符",closed:"已截止",saved:"收藏"};
const saved = new Set(), ready = new Set(), expanded = new Set();
const storageKey = "taiwan-grants-watch.profile.v1";
const profile = $("profile");
const alerts = Object.fromEntries(Array.from(document.querySelectorAll("[data-review]"),el=>[el.dataset.review,el.textContent]));
const demo = {level:"ba", year:"2", school:"private", city:"臺中市", resident:"yes", score:"85", conduct:"82", passed:"yes", incomeStatus:"low", citizen:"yes", mode:"day", otherAward:"no", funded:"no"};
let filterBy="all";
const catalog=evaluate({},taipeiNow());
const campuses=new Set(catalog.map(row=>row.school).filter(Boolean));
const batchSize=12;
let limit=batchSize;
$("edition").append(create("strong",campuses.size)," 所大專校院　／　",create("strong",catalog.length)," 項獎助方案");
let lastReference;
function showReferences(school,major){
  const key=school+"/"+major;
  if(key===lastReference) return;
  lastReference=key;
  const campus=campusSites[school], panel=$("campusLinks");
  panel.hidden=!campus;
  panel.open=false;
  if(!campus) return;
  const name=major && major!=="other"?major:"";
  const site=campus.sites[name];
  const notices=departmentNotices[site]||[];
  $("linksTitle").textContent=notices.length?"另查系網公告與獎助連結（"+notices.length+"）":name?"另查系所獎助公告":"另查校網公告，選系可查系所連結";
  const links=$("references");
  links.replaceChildren();
  if(site) links.append(external(site,"系所網站"));
  const query="site:"+campus.domain+" "+name+" 獎助學金 OR 獎學金";
  links.append(external("https://www.google.com/search?q="+encodeURIComponent(query),"用 Google 搜尋校網"));
  $("postings").replaceChildren(...notices.map(([label,url])=>{
    const li=create("li");
    li.append(external(url,label));
    return li;
  }));
}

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
function showChoice(key,value,label) {
  const control=$("f-"+key);
  control.value=value || "";
  control.textContent=label || (key==="school"?"搜尋學校或選校別":"搜尋系所或科別");
  control.setAttribute("aria-label",fields[key][0]+"，"+control.textContent);
}
function updateChoices(school,major) {
  const level=$("f-level").value;
  const names=schoolOptions(level);
  if(school && !Object.hasOwn(names,school)) school=major="";
  const majors=major && majorOptions(school,level);
  if(major && !Object.hasOwn(majors,major)) major="";
  showChoice("school",school,names[school]);
  showChoice("major",major,major && majors[major]);
  const notice=directory[school]?.notes?.[major];
  $("majorHint").textContent=notice ? notice+"。資格請依原簡章及入學年度確認。"
    : "選校後可用系名、學程或招生分組搜尋。";
}
function choose(key) {
  const dialog=$("picker"), input=$("pickerQuery"), list=$("pickerList");
  const school=$("f-school").value, level=$("f-level").value;
  const pickingSchool=key==="school";
  const choices=pickingSchool?schoolOptions(level):majorOptions(school,level);
  const fallback=pickingSchool?schoolTypes:{other:choices.other};
  const normalize=text=>text.normalize("NFKC").toLowerCase().replaceAll("台","臺").replace(/\s/g,"");
  const rows=Object.keys(choices).filter(id=>!Object.hasOwn(fallback,id)).map(id=>{
    const item=pickingSchool?directory[id]:null;
    const name=item?item.name:choices[id];
    const aliases=pickingSchool?[]:majorAliases(school,id,level);
    return {id,name,city:item?.city,search:normalize(name),aliases:aliases.map(normalize)};
  });
  function select(id) {
    const previous=$("f-major").value;
    if(pickingSchool) {
      updateChoices(id,school && school!==id?"":previous);
      $("mine").checked=true;
    }
    else updateChoices(school,id);
    dialog.close();
    render(); persist();
  }
  function filter() {
    const q=normalize(input.value);
    const exact=[], related=[], short=[];
    for(const row of rows) {
      if(row.search.includes(q) || row.city?.includes(q)) exact.push(row);
      else if(row.aliases.some(a=>a.includes(q))) related.push(row);
      else if(q.length>=2 && q.length<=5) {
        let i=0;
        for(const c of row.search) if(c===q[i]) i++;
        if(i===q.length) short.push(row);
      }
    }
    const matches=exact.concat(related,short);
    $("pickerCount").textContent=(level?fields.level[1][level]:"全部學制")+" · "+matches.length+(pickingSchool?" 所學校":" 個系所／科別");
    list.replaceChildren();
    list.scrollTop=0;
    let start=0;
    function more() {
      for(const row of matches.slice(start,start+60)) {
        const button=action(row.name,"",()=>select(row.id));
        const count=catalog.filter(g=>pickingSchool
          ? g.school && inScope(g,"all",row.id)
          : school && directory[school] && inScope(g,"department",school,row.id)).length;
        const note=pickingSchool?"":directory[school]?.notes?.[row.id];
        const alias=q && !row.search.includes(q) && row.aliases.some(a=>a.includes(q));
        const detail=[row.city,note || (alias?"系組名稱相符":""),count?"收錄 "+count+" 項":""].filter(Boolean).join(" · ");
        if(detail) button.append(create("small",detail));
        button.setAttribute("aria-pressed",String(row.id===$("f-"+key).value));
        list.append(button);
      }
      start+=60;
      if(start<matches.length) list.append(action("顯示更多","textBtn",event=>{
        event.currentTarget.remove();
        const firstNew=start;
        more();
        list.children[firstNew].focus({preventScroll:true});
      }));
    }
    more();
    if(!matches.length) list.append(create("p","查無結果，請試試簡短的關鍵字，或改用下方選項。","sub"));
  }
  $("pickerTitle").textContent=pickingSchool?"選擇學校":directory[school]?.name || "選擇系所或科別";
  input.value="";
  input.placeholder=pickingSchool?"輸入校名、簡稱或縣市":"輸入系所名稱，例如資工、電機";
  input.setAttribute("aria-label",pickingSchool?"搜尋學校":"搜尋系所或科別");
  input.oninput=filter;
  input.onkeydown=e=>{
    if(e.isComposing) return;
    if(e.key==="ArrowDown") { e.preventDefault(); list.querySelector("button")?.focus(); }
    if(e.key==="Enter" && list.children.length===1) list.querySelector("button")?.click();
  };
  $("fallbacks").replaceChildren(...Object.entries(fallback).map(([id,name])=>action(name,"",()=>select(id))));
  $("pickerClear").onclick=()=>select("");
  $("pickerCancel").onclick=()=>dialog.close();
  filter();
  dialog.showModal();
}
function setupForm() {
  for(const [index,[name,keys]] of groups.entries()){
    const group=create("details",undefined,"group");
    group.open=index===0;
    const inputs=create("div",undefined,"inputs");
    group.append(create("summary",name),inputs);
    for(const key of keys.split(" ")){
      const [caption,choices]=fields[key];
      if(key==="school" || key==="major"){
        const label=create("label",caption,"wide");
        const button=action("","picker",()=>choose(key));
        button.id="f-"+key;
        button.setAttribute("aria-haspopup","dialog");
        label.append(button);
        inputs.append(label);
        if(key==="major"){
          const hint=create("p","","schoolHint");
          hint.id="majorHint";
          hint.setAttribute("aria-live","polite");
          button.setAttribute("aria-describedby",hint.id);
          inputs.append(hint);
        }
        continue;
      }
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
    if(index===2) group.append(create("p","所得採計人口因方案而異。若無法確定，請將所得留白。","sub"));
    profile.append(group);
  }
  profile.onsubmit=e=>e.preventDefault();
  updateChoices("","");
}
function profileData(){
  return validProfile({...Object.fromEntries(new FormData(profile)),school:$("f-school").value,major:$("f-major").value});
}
function fill(data){
  profile.reset();
  const {school,major,...rest}=validProfile(data);
  for(const [key,value] of Object.entries(rest)) $("f-"+key).value=value;
  updateChoices(school,major);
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
  const save=action(saved.has(row.id)?"已收藏":"收藏","saved",()=>{
    if(saved.has(row.id)) saved.delete(row.id); else saved.add(row.id);
    persist();
    render(true);
    const next=$(box.id)?.querySelector(".saved")||$("resultTitle");
    next.focus({preventScroll:true});
  });
  const mark=document.createElementNS("http://www.w3.org/2000/svg","svg");
  mark.setAttribute("width","14");
  mark.setAttribute("height","17");
  mark.setAttribute("aria-hidden","true");
  mark.setAttribute("fill","none");
  const path=document.createElementNS(mark.namespaceURI,"path");
  path.setAttribute("d","M1 1h12v14L7 11l-6 4Z");
  path.setAttribute("stroke","currentColor");
  path.setAttribute("stroke-width","1.5");
  mark.append(path);
  save.prepend(mark);
  save.setAttribute("aria-pressed",String(saved.has(row.id)));
  save.setAttribute("aria-label",save.textContent+" "+row.title);
  let period=row.period;
  if(row.warning) period="公告有異動或未能核對，請先確認當期收件時間";
  else if(row.start) period=(row.upcoming?"尚未開始 · ":"")+row.start+" 至 "+row.end+"　"+period;
  const title=create("div",undefined,"titleRow");
  title.append(create("h3",row.title),create("div",row.amount,"money"));
  box.append(bar,save,title,create("p",period,"period"));
  const foot=create("div",undefined,"programFoot");
  const more=create("div",undefined,"more");
  more.id="docs-"+row.id;
  const button=action("","",()=>{
    if(expanded.has(row.id)) expanded.delete(row.id); else expanded.add(row.id);
    update();
  });
  button.setAttribute("aria-controls",more.id);
  const docKey=(row.referral ? row.id+":"+row.referral : row.id)+":";
  function update(){
    const count=row.docs.filter((_,i)=>ready.has(docKey+i)).length;
    more.hidden=!expanded.has(row.id);
    button.setAttribute("aria-expanded",String(!more.hidden));
    button.textContent=(more.hidden?"＋ ":"− ")+"資格與文件"+(count?"　"+count+" / "+row.docs.length:"");
  }
  foot.append(button,external(row.url,"官方原文"));
  const list=create("div",undefined,"checklist");
  for(const [i,doc] of row.docs.entries()){
    const key=docKey+i;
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
  more.append(evidence(row),create("strong","申請前逐項確認"),list,create("p",row.note));
  if(row.id==="youth")more.append(external("https://www.yda.gov.tw/upload/plan/file/809a306e-c8f5-4bc3-b67c-89b6f9d525de.pdf#page=1","116 年計畫第四點"),"　",external("https://ycnp.yda.gov.tw/default/index/faq.basic","青年署申請問答"),"　",external("https://www.moe.gov.tw/News_Content.aspx?n=9E7AC85F1954DDA8&s=B95AA0796C21905F","教育部新聞稿"));
  if(row.id==="ttcs-aid")more.append(external("https://drive.google.com/drive/folders/1bsZ7vYfDyUW1Q_DvT299rjuT3d6JBabx","南神申請表"),"　",external("https://drive.google.com/drive/folders/1PQLf5nV4CKFfmNcf7FcS9eCmCpgWIjfg","115 學年教育部來函及計畫"));
  if(row.id==="ut-chen")more.append(external("https://service.utaipei.edu.tw/var/file/34/1034/img/1295/159774019.pdf","陳校長榮華獎學金實施要點"));
  if(row.id.startsWith("ces-"))more.append(external("https://www.ces.edu.tw/wp-content/uploads/2026/10/獎助學金表格（115上）.pdf","115 上申請表"),"　",external("https://www.ces.edu.tw/wp-content/uploads/2026/06/中華福音神學研究學院神學生實習助學金與獎助學金設置要點1150508行.pdf#page=2","設置要點第五條"));
  if(row.id.startsWith("ind-"))more.append(external("https://www.gov.tw/News_Content_2_370175","申辦與文件說明"));
  update();
  box.append(foot,more);
  return box;
}
function render(keepLimit=false){
  if(!keepLimit) limit=batchSize;
  const data=profileData(), now=taipeiNow();
  const invalid=profile.querySelector(":invalid");
  $("invalid").hidden=!invalid;
  $("invalid").textContent=invalid?"成績請填 0 到 100。無效欄位將視為未填。":"";
  const normalize=text=>text.toLowerCase().replaceAll("台","臺");
  const text=normalize($("search").value.trim());
  const school=directory[data.school];
  showReferences(data.school,data.major);
  $("limitSchool").hidden=!school;
  const mine=school && $("mine").checked;
  const countFor=scope=>catalog.filter(row=>inScope(row,scope,data.school,data.major)).length;
  $("coverage").textContent=school
    ? school.name+" · "+(campuses.has(data.school)
      ? "校級 "+countFor("school")+" 項 · "+(data.major?"所選系所":"全校院系")+" "+countFor("department")+" 項"
      : "尚未收錄這所學校的獎助，仍可查政府方案。")
    : "";
  const scope=$("scope").value;
  const rows=evaluate(data,now,alerts).filter(row=>
    inScope(row,scope,mine?data.school:null,data.major) &&
    (!text || normalize([row.title,row.agency,...(row.majors||[]),row.amount,row.note,...row.pass,...row.fail,...row.missing].join(" ")).includes(text)));
  const rank={match:0, maybe:1, no:2, closed:3};
  function priority(row){
    if(!school) return row.end?1:0;
    if(!row.school) return 1;
    if(row.school!==data.school) return 0;
    return row.majors?.includes(data.major)?3:2;
  }
  rows.sort((a,b)=>rank[a.status]-rank[b.status] || priority(b)-priority(a) ||
    (a.end||"z").localeCompare(b.end||"z") || b.pass.length-a.pass.length || a.missing.length-b.missing.length);
  const inTab=(r,key)=>key==="all"||(key==="saved"?saved.has(r.id):key===r.status);
  for(const btn of $("filters").children){
    btn.setAttribute("aria-pressed",String(btn.dataset.key===filterBy));
    btn.querySelector("b").textContent=rows.filter(item=>inTab(item,btn.dataset.key)).length;
  }
  const shown=rows.filter(row=>inTab(row,filterBy));
  $("rowCount").textContent=shown.length+" 項";
  $("summary").textContent=(Object.keys(data).length?"選「資格與文件」看比對結果。":"選填學校與系所，可縮小查詢範圍。")+"申請前請核對當期公告。";
  const list=$("cards");
  list.replaceChildren(...shown.slice(0,limit).map(card));
  const more=$("moreGrants");
  more.hidden=shown.length<=limit;
  more.textContent="顯示更多方案（還有 "+Math.max(0,shown.length-limit)+" 項）";
  more.onclick=()=>{
    const first=limit;
    limit+=batchSize;
    render(true);
    list.children[first].querySelector(".saved").focus({preventScroll:true});
  };
  if(!shown.length){
    const empty=create("div",undefined,"empty");
    empty.append(create("strong",filterBy==="saved"&&!saved.size?"尚未收藏方案":"目前沒有符合篩選的方案"),
      create("p","可取消篩選，查看所有學校和政府方案。"),action("顯示全部","",()=>{resetFilter(false);$("resultTitle").focus()}));
    list.append(empty);
  }
}
function resetFilter(mine=true){
  filterBy="all"; $("search").value=""; $("scope").value="all"; $("mine").checked=mine; render();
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
$("search").oninput=()=>render();
$("scope").onchange=()=>render();
$("mine").onchange=()=>render();
$("remember").onchange=e=>e.target.checked?persist():forget();
$("jump").onclick=()=>{ $("resultTitle").focus(); $("results").scrollIntoView() };
$("clear").onclick=()=>{
  if((saved.size||ready.size||Object.keys(profileData()).length||$("remember").checked) &&
     !confirm("清除所有條件、收藏、文件勾選與本機記錄？")) return;
  forget(); fill({}); saved.clear(); ready.clear(); expanded.clear(); resetFilter();
};
$("example").onclick=()=>{
  if(Object.keys(profileData()).length && !confirm("以虛構範例取代目前條件？已儲存的個人資料不會被覆寫。"))return;
  $("remember").checked=false;
  $("privacyText").textContent="範例未儲存。重新載入可取回先前記住的條件。";
  fill(demo); resetFilter();
};
profile.oninput=e=>{
  if(e.target.name==="level") updateChoices($("f-school").value,$("f-major").value);
  render(); persist();
};
setupForm(); restore(); render();
