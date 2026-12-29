'use strict';
const $=s=>document.querySelector(s),main=$('#app'),sheet=$('#sheet');
const pad=n=>String(n).padStart(2,'0');
const key=(d=new Date())=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const date=k=>new Date(k+'T12:00:00');
function plus(k,i){const d=date(k);d.setDate(d.getDate()+i);return key(d)}
const diff=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000;
const md=k=>Number(k.slice(5,7))+'月'+Number(k.slice(-2))+'日';
const week=k=>'日一二三四五六'[date(k).getDay()];
const meals=['早餐','午餐','晚餐','加餐'],labels=['正常饮食日','轻断食日','暂停中','尚未开始'];
const storage='alternateDayJournal.v1',paths={
 cal:'<rect x="3" y="5" width="18" height="16" rx="4"/><path d="M8 3v4m8-4v4M3 10h18m-13 5h1m5 0h1"/>',
 arrow:'<path d="m9 5 7 7-7 7"/>',check:'<path d="m5 12 5 5 9-10"/>',
 edit:'<path d="m4 16 12-12q2-2 4 0t0 4L8 20l-5 1Zm10-10 4 4"/>',
 scale:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M7 9q5-4 10 0l-2 4H9L7 9Zm5 4 1-4"/>',
 rotate:'<path d="M4 9a8 8 0 0 1 14-2l2 3m0-5v5h-5m5 5a8 8 0 0 1-14 2l-2-3m0 5v-5h5"/>',
 plus:'<path d="M5 12h14M12 5v14"/>'
};
const icon=n=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+paths[n]+'</svg>';
const escapeText=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let today=key(),chosen=today,page='day',month=today.slice(0,7),toastId;
let state={plans:[{from:today,kind:0}],records:{},exceptions:{}},locked=false;
function say(text){
 clearTimeout(toastId);$('#toast').textContent=text;$('#toast').hidden=false;
 toastId=setTimeout(()=>$('#toast').hidden=true,2600);
}
function read(){
 try{
  const s=localStorage.getItem(storage);
  if(s)state=JSON.parse(s);
  else localStorage.setItem(storage,JSON.stringify(state));
 }catch{locked=true;say('存储暂不可用，请检查浏览器设置')}
}
function write(next){
 try{
  if(locked)throw Error();
  localStorage.setItem(storage,JSON.stringify(next));state=next;return true;
 }catch{
  const message='保存失败，请检查浏览器存储空间。';
  if(sheet.open)$('#error').textContent=message;else say(message);
  return false;
 }
}
// Compute parity from local calendar labels, independent of UTC offset changes.
function planFor(k){
 const p=state.plans.filter(x=>x.from<=k).at(-1);
 if(!p)return {kind:3,day:0};
 const offset=diff(k,p.from),base=p.kind===2?2:(p.kind+offset)%2;
 return {kind:base===1&&state.exceptions[k]?0:base,base,day:offset+1};
}
const record=k=>state.records[k]||{meals:{}};
const count=k=>Object.keys(record(k).meals).length;
function saveRecord(k,r){
 const records={...state.records};
 if(Object.keys(r.meals).length||r.weight||r.note)records[k]=r;else delete records[k];
 return write({...state,records});
}
function header(name,action){
 return '<header><h1>'+name+'</h1>'+action+'</header>';
}
const backToday='<button class="chip" data-page="day">回到今天</button>';
function weekBar(){
 let start=plus(today,-2);
 if(chosen<start||chosen>plus(start,6))start=plus(chosen,-3);
 return '<div class="week">'+Array.from({length:7},(_,i)=>{
  const k=plus(start,i),kind=planFor(k).kind;
  return `<button data-day="${k}" aria-label="${md(k)} ${labels[kind]}" aria-pressed="${k===chosen}"><small>${k===today?'今天':week(k)}</small><b>${Number(k.slice(8))}</b><i class="dot t${kind}"></i></button>`;
 }).join('')+'</div>';
}
function day(){
 const k=chosen,r=record(k),p=planFor(k),next=planFor(plus(k,1)),future=k>today;
 const entries=Object.values(r.meals),filled=entries.filter(m=>m.kcal!==''),sum=filled.reduce((n,e)=>n+Number(e.kcal),0);
 const title=k===today?'今日':md(k);
 const note=p.kind===1?'身体不舒服时，可以改为正常饮食。':'';
 const tag=p.kind===2?'已暂停循环':p.kind===3?'计划之外':'第 '+p.day+' 天';
 const more=p.base===1?'<button class="adjust" id="exception">'+(p.kind?'改为正常饮食':'恢复原计划')+'</button>':
  '<button class="adjust" data-page="plan">调整计划 '+icon('arrow')+'</button>';
 const total=entries.length?(filled.length?'已填 '+sum+' 千卡':'热量未填')+(entries.length>filled.length&&filled.length?' · '+(entries.length-filled.length)+' 餐未填':''):'点餐名填详情，点圆圈打卡';
 const description=next.kind===3?'计划从 '+md(state.plans[0].from)+' 开始':(k===today?'明天':'次日')+' · '+labels[next.kind];
 return header('隔日轻断食',k===today?'<button class="chip" data-page="month">'+icon('cal')+md(k)+'</button>':backToday)+weekBar()+
 `<section class="hero t${p.kind}">
 <img alt="" src="./${p.kind===1?'pear':'peach'}.svg">
 <div class="eyebrow">${icon('rotate')} ${tag}</div>
 <h2>${labels[p.kind]}</h2><p>${description}</p>${more}
 </section>
 ${future?'<section class="card future"><b>'+md(k)+' · 周'+week(k)+'</b><p>这一天还没到，届时可以记录餐食和体重。</p><button data-page="day" class="primary">回到今天</button></section>':
 `<div class="heading"><h3>${title}饮食${entries.length?'<em>'+entries.length+' 餐</em>':''}</h3><span>${total}</span></div>
 <section class="card food">${meals.map((name,i)=>{
  const m=r.meals[i];
  return `<div class="meal">
  <button data-edit="${i}" class="details" aria-label="${name}详情"><span class="dish d${i}"></span>
  <span class="text"><b>${name}</b>${m?'<small>'+m.time+(m.food?' · '+escapeText(m.food):'')+'</small>':''}</span>
  ${m&&m.kcal!==''?'<span class="kcal">'+m.kcal+' 千卡</span>':icon('edit')}</button>
  <button class="tick" data-tick="${i}" aria-pressed="${!!m}" aria-label="${name}${m?'撤销':'打卡'}"><span>${icon('check')}</span></button>
  </div>`
 }).join('')}</section>
 <button class="card bodyRow" id="body"><span class="weightIcon">${icon('scale')}</span><span class="text"><b>${r.weight?r.weight+' 斤':'体重与感受'}</b>${r.note?'<small>'+escapeText(r.note)+'</small>':''}</span><span>${r.weight||r.note?'编辑':'记录'}${icon('arrow')}</span></button>
 ${note?'<p class="hint">'+note+'</p>':''}`}`;
}
function calendar(){
 const first=month+'-01',before=(date(first).getDay()+6)%7;
 const keys=Array.from({length:new Date(+month.slice(0,4),+month.slice(5),0).getDate()},(_,i)=>plus(first,i));
 const logs=keys.filter(k=>state.records[k]),weights=logs.filter(k=>record(k).weight);
 const dates=keys.map(k=>{
  const kind=planFor(k).kind;
  return `<button data-day="${k}" class="t${kind} ${k===today?'now':''}" aria-label="${md(k)} ${labels[kind]} ${count(k)}餐">${Number(k.slice(8))}${state.records[k]?icon('check'):''}</button>`;
 }).join('');
 return header('打卡日历',backToday)+`<section class="card calendar">
 <div class="between"><button data-shift="-1" aria-label="上个月">${icon('arrow')}</button><b>${month.slice(0,4)} 年 ${Number(month.slice(5))} 月</b><button data-shift="1" aria-label="下个月">${icon('arrow')}</button></div>
 <div class="grid">${[...'一二三四五六日'].map(w=>'<small>'+w+'</small>').join('')}${'<i></i>'.repeat(before)}${dates}</div>
 <div class="legend"><i class="dot t0"></i>正常饮食<i class="dot t1"></i>轻断食<i class="dot t2"></i>无计划${icon('check')}有记录</div>
 </section>
 <div class="heading"><h3>本月记录</h3><span>${logs.length} 天 · ${logs.reduce((n,k)=>n+count(k),0)} 餐</span></div>
 <section class="card logs">${logs.length?[...logs].reverse().map(k=>`<button data-day="${k}"><b>${md(k)}</b><small>${count(k)?count(k)+' 餐':'仅日记'}</small><span>${record(k).weight?record(k).weight+' 斤':''}${icon('arrow')}</span></button>`).join(''):'<p>本月还没有记录，点日期可以补记。</p>'}</section>
 ${weights.length>1?'<p class="hint">本月首末体重　'+record(weights[0]).weight+' 斤 → '+record(weights.at(-1)).weight+' 斤</p>':''}`;
}
function settings(){
 const current=planFor(today),pending=state.plans.find(x=>x.from>today);
 const start=pending?.from||today,kind=pending?.kind??(current.base===1?1:0);
 return header('循环计划',backToday)+`<form id="settings">
 <section class="card settings">
 <label class="between">起始日期<input id="start" type="date" min="${today}" required value="${start}"></label>
 <fieldset><legend>第一天怎么安排？</legend><div class="choices">${labels.slice(0,2).map((x,i)=>`<label><input type="radio" name="kind" value="${i}" ${kind===i?'checked':''}><span>${x}</span></label>`).join('')}</div></fieldset>
 <div id="preview"></div>
 <p class="fine">起始日前的记录保留。保存后从所选日期重新交替，替换此后的临时调整。</p>
 <button class="primary" type="submit">${current.kind===2?'恢复并保存计划':'保存计划'}</button>
 ${current.kind!==2||pending?'<button type="button" class="pause" id="pause">从今天起暂停循环</button>':''}
 </section></form>
 <section class="card info"><h3>使用提示</h3><p>正常饮食日和轻断食日逐日交替。轻断食日也可以记录每一餐，不要求空腹或达到特定热量。</p>
 <p>如有头晕、乏力或强烈饥饿感，请暂停并正常进食。未成年人、孕哺期及有进食障碍史的人群不宜自行尝试。糖尿病患者或正在用药者请先咨询医生。</p>
 <a target="_blank" rel="noopener noreferrer" href="https://www.mayoclinic.org/healthy-lifestyle/nutrition-and-healthy-eating/expert-answers/intermittent-fasting/faq-20441303">查看梅奥诊所的说明 ↗</a></section>
 <p class="fine disclosure">记录只保存在本设备当前浏览器或主屏幕应用中。清除网站数据或删除应用可能导致记录丢失。</p>`;
}
function preview(){
 const start=$('#start').value,kind=+$('input[name=kind]:checked').value;
 $('#preview').innerHTML=start&&start>=today?Array.from({length:4},(_,i)=>`<div class="t${(kind+i)%2}"><small>${md(plus(start,i))}</small>${(kind+i)%2?'轻断食':'正常'}</div>`).join(''):'';
}
function setPlan(from,kind){
 const initial=!state.configured&&state.plans.length===1&&state.plans[0].from===today&&!state.records[today];
 const plans=initial?[]:state.plans.filter(p=>p.from<from);
 plans.push({from,kind});
 const exceptions=Object.fromEntries(Object.entries(state.exceptions).filter(([k])=>!initial&&k<from));
 if(write({...state,plans,exceptions,configured:true})){
  go('day');say(kind===2?'已暂停，仍可记录饮食':md(from)+'起按新计划交替');
 }
}
const hhmm=()=>{const d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes())};
function edit(i){
 const k=chosen,r=record(k),body=i===undefined,m=r.meals[i];
 if(k>today)return;
 const initial=m?.time??(k===today?hhmm():['08:00','12:00','18:30','15:30'][i]);
 sheet.innerHTML=`<form id="entry">
 <div class="between"><h2 id="caption">${body?'体重与感受':meals[i]+'记录'}</h2><button type="button" id="close">取消</button></div>
 <p class="fine">${md(k)} · 周${week(k)}　${labels[planFor(k).kind]}</p>
 ${body?`<label class="line">体重（斤）<input name="weight" type="number" min="0.1" step="0.1" inputmode="decimal" value="${r.weight||''}" placeholder="选填"></label>
 <label>今天感觉怎么样？<textarea name="note" rows="3" placeholder="例如，下午有点饿，提前吃了晚饭" maxlength="200">${escapeText(r.note)}</textarea></label>`:
 `<label class="line">用餐时间<input name="time" required type="time" value="${initial}"></label>
 <label class="line">热量（千卡）<input type="number" inputmode="numeric" min="0" step="1" name="kcal" value="${m?.kcal??''}" placeholder="选填"></label>
 <label>吃了什么？<textarea name="food" rows="2" maxlength="160" placeholder="选填，记下食物和份量">${escapeText(m?.food)}</textarea></label>`}
 <p id="error" role="alert"></p>
 <button class="primary" type="submit">${!body&&!m?'保存并打卡':'保存'}</button>
 ${body?(r.note||r.weight?'<button id="remove" type="button" class="remove">删除体重和感受</button>':''):(m?'<button type="button" class="remove" id="remove">撤销这餐打卡</button>':'')}
 </form>`;
 $('#close').onclick=()=>sheet.close();
 function finish(result){
  if(saveRecord(k,result)){sheet.close();render();say('已更新'+md(k)+'的记录')}
 }
 if($('#remove'))$('#remove').onclick=()=>{
  if(!confirm(body?'删除这一天的体重与感受？':'撤销这餐并删除餐食详情？'))return;
  if(body)finish({meals:r.meals});
  else{const copy={...r.meals};delete copy[i];finish({...r,meals:copy})}
 };
 $('#entry').onsubmit=e=>{
  e.preventDefault();
  const fields=Object.fromEntries(new FormData(e.currentTarget));
  if(body){
   fields.note=fields.note.trim();
   if(!fields.note&&!fields.weight){$('#error').textContent='请填写体重或感受。';return}
   finish({...r,...fields});
  }else{
   if(k===key()&&fields.time>hhmm()){$('#error').textContent='还没到这个时间，请选择实际用餐时间。';return}
   fields.food=fields.food.trim();
   finish({...r,meals:{...r.meals,[i]:fields}});
  }
 };
 sheet.showModal();
}
function toggle(i){
 const k=chosen,r=record(k),data={...r.meals};
 if(k>today)return;
 if(data[i]){
  if((data[i].food||data[i].kcal!=='')&&!confirm('这餐有详细记录，确定一起撤销吗？'))return;
  delete data[i];
 }else{
  if(k<today){edit(i);return}
  data[i]={time:hhmm(),kcal:'',food:''};
 }
 if(saveRecord(k,{...r,meals:data})){
  render();
  say(meals[i]+(data[i]?'已打卡 · '+data[i].time:'已撤销'));
 }
}
function render(){
 main.innerHTML=({day,month:calendar,plan:settings})[page]();
 document.querySelectorAll('nav button').forEach(b=>b.dataset.page===page?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
 if(page==='plan'){
  preview();
  $('#settings').oninput=preview;
  $('#settings').onsubmit=e=>{
   e.preventDefault();
   const k=$('#start').value,kind=+$('input[name=kind]:checked').value;
   if(k<key()){say('请选择今天或之后的日期');return}
   if(kind===1&&planFor(plus(k,-1)).kind===1){
    say('前一天已是轻断食日，请先安排正常饮食日');return;
   }
   setPlan(k,kind);
  };
  if($('#pause'))$('#pause').onclick=()=>{if(confirm('从今天起暂停循环并取消未来排期？已记录的内容会保留。'))setPlan(today,2)};
 }
}
function go(next){
 $('#toast').hidden=true;page=next;
 if(page==='month')month=chosen.slice(0,7);
 if(page==='day')chosen=today;
 render();main.scrollTop=0;
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b||sheet.contains(b))return;
 if(key()!==today){roll();return}
 const {day,page:target,shift,tick,edit:index}=b.dataset;
 if(target)go(target);
 else if(day){chosen=day;page='day';render();main.scrollTop=0}
 else if(shift){
  const d=date(month+'-01');d.setMonth(d.getMonth()+Number(shift));month=key(d).slice(0,7);render();
 }else if(tick!==undefined)toggle(+tick);
 else if(index!==undefined)edit(+index);
 else if(b.id==='body')edit();
 else if(b.id==='exception'){
  const exceptions={...state.exceptions};
  if(exceptions[chosen]){
   if([-1,1].some(d=>planFor(plus(chosen,d)).kind===1)){
    say('相邻日期已有轻断食日，请在计划里重新排期');return;
   }
   delete exceptions[chosen];
  }else exceptions[chosen]=true;
  if(write({...state,exceptions})){render();say('只调整这一天，之后的排期不变')}
 }
});
function roll(){
 if(key()===today)return;
 today=key();if(sheet.open)sheet.close();
 go('day');say('日期已更新');
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)roll()});
window.addEventListener('pageshow',roll);setInterval(roll,20000);
window.addEventListener('storage',e=>{
 if(e.key!==storage)return;
 if(sheet.open)sheet.close();
 if(e.newValue)read();else state={plans:[{from:today,kind:0}],records:{},exceptions:{}};
 render();
});
document.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false});
read();render();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>say('离线资源未就绪，请联网后重新打开'));
