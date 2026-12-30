'use strict';
const $=s=>document.querySelector(s),main=$('#app'),sheet=$('#sheet');
const pad=n=>String(n).padStart(2,'0');
const key=(d=new Date())=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const date=k=>new Date(k+'T12:00:00');
function plus(k,i){const d=date(k);d.setDate(d.getDate()+i);return key(d)}
const diff=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000;
const md=k=>Number(k.slice(5,7))+'月'+Number(k.slice(-2))+'日';
const week=k=>'日一二三四五六'[date(k).getDay()];
const meals=['早餐','午餐','晚餐','加餐'],labels=['正常饮食日','清爽饮食日','暂停中','尚未开始'];
// Keep original storage IDs (dinner = 2, snack = 3), even in chronological views.
const order=[0,1,3,2],times=['08:00','12:00','18:30','16:00'];
const menus=[
 [['包子','鸡蛋','牛奶'],['牛排','蔬菜','米饭'],['虾仁','蔬菜','土豆'],['香蕉']],
 [['水煮蛋','牛奶','全麦面包'],['玉米','虾仁','蔬菜'],['鸡蛋','豆腐','蔬菜','红薯'],['无糖酸奶','苹果']]
];
const alternatives=[
 ['水煮蛋','鸡蛋','虾仁','牛排','豆腐','鸡胸肉','鱼肉'],
 ['全麦面包','包子','玉米','米饭','土豆','红薯','燕麦'],
 ['牛奶','无糖酸奶','豆浆','酸奶'],
 ['香蕉','苹果','橙子','蓝莓','酸奶'],
 ['蔬菜','西兰花','生菜','番茄','黄瓜']
];
const levels=['不饿','有点饿','明显饿','非常饿'];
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
let state={plans:[{from:today,kind:1}],records:{},exceptions:{}},locked=false;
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
 if(Object.keys(r.meals).length||r.weight||r.note||r.hunger||r.control)records[k]=r;else delete records[k];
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
function foodNames(k,i){
 const kind=planFor(k).kind;
 return state.swaps?.[k]?.[kind]?.[i]||menus[kind]?.[i]||[];
}
function mealRow(k,i){
 const m=record(k).meals[i],name=meals[i],future=k>today;
 const list=m?.items||foodNames(k,i);
 const summary=m?(m.food||'已记录'):list.join(' · ')||'自选餐食';
 const detail=!m&&i===3&&planFor(k).kind===0&&summary==='香蕉'?'香蕉（可换酸奶）':summary;
 const time=m?.time||times[i];
 return `<div class="meal">
  <button data-edit="${i}" class="details" aria-label="${name}详情" ${future?'disabled':''}><span class="dish d${i}"></span>
  <span class="text"><b>${name} <time>${time}</time></b><small>${escapeText(detail)}</small></span>
  ${m&&m.kcal!==''?'<span class="kcal">'+escapeText(m.kcal)+' 千卡</span>':future?'':icon('edit')}</button>
  ${future?'':`<button class="tick" data-tick="${i}" aria-pressed="${!!m}" aria-label="${name}${m?'撤销':'打卡'}"><span>${icon('check')}</span></button>`}
 </div>`;
}
function day(){
 const k=chosen,r=record(k),p=planFor(k),next=planFor(plus(k,1)),future=k>today;
 const entries=Object.values(r.meals),filled=entries.filter(m=>m.kcal!==''),sum=filled.reduce((n,e)=>n+Number(e.kcal),0);
 const tag=p.kind===2?'已暂停循环':p.kind===3?'计划之外':'第 '+p.day+' 天';
 const more=p.base===1?'<button class="adjust" id="exception">'+(p.kind?'改为正常饮食':'恢复原计划')+'</button>':
  '<button class="adjust" data-page="plan">调整计划 '+icon('arrow')+'</button>';
 const total=filled.length?'已填 '+sum+' 千卡'+(entries.length>filled.length?' · '+(entries.length-filled.length)+' 餐未填':''):entries.length?'已记录 '+entries.length+' 餐':'点餐名换食物，点圆圈打卡';
 const description=next.kind===3?'计划从 '+md(state.plans[0].from)+' 开始':(k===today?'明天':'次日')+' · '+labels[next.kind];
 const feeling=[r.hunger,r.control?'失控感 · '+r.control:'',r.note].filter(Boolean).join('　');
 return header('隔日轻断食',k===today?'<button class="chip" data-page="month">'+icon('cal')+md(k)+'</button>':backToday)+weekBar()+
 `<section class="hero t${p.kind}">
 <img alt="" src="./${p.kind===1?'pear':'peach'}.svg">
 <div class="eyebrow">${icon('rotate')} ${tag}</div>
 <h2>${labels[p.kind]}</h2><p>${description}</p>${more}
 </section>
 <div class="heading"><h3>${future?'餐食预览':k===today?'今日饮食':md(k)+'饮食'}</h3><span>${future?'当天可打卡':total}</span></div>
 <section class="card food">${order.map(i=>mealRow(k,i)).join('')}</section>
 ${future?'':`<button class="card bodyRow" id="body"><span class="weightIcon">${icon('scale')}</span><span class="text"><b>${k===today?'今日':'当日'}感受${r.weight?' · '+escapeText(r.weight)+' 斤':''}</b><small>${escapeText(feeling||'饥饿感、进食失控感与体重')}</small></span><span>${feeling||r.weight?'编辑':'记录'}${icon('arrow')}</span></button>`}`;
}
function weekly(){
 const end=plus(today,-weekOffset*7),start=plus(end,-6);
 const dates=Array.from({length:7},(_,i)=>plus(start,i));
 const days=test=>dates.filter(k=>test(record(k))).length;
 const full=days(r=>[0,1,2].every(i=>r.meals[i]));
 const checks=days(r=>r.control),hungry=days(r=>r.hunger);
 const episodes=days(r=>r.control==='有'),high=days(r=>r.hunger===levels[3]);
 return header('每周回顾',backToday)+`<section class="card report">
 <div class="between"><button data-range="1" aria-label="前七天">${icon('arrow')}</button><b>${md(start)} – ${md(end)}</b><button data-range="-1" aria-label="后七天" ${weekOffset?'':'disabled'}>${icon('arrow')}</button></div>
 <div class="metric"><strong>${full}</strong> / 7 天记录了三餐</div>
 <div class="tracks">${dates.map(k=>`<button data-day="${k}" aria-label="${md(k)} ${count(k)}餐"><small>${k===today?'今':week(k)}</small><div>${[2,1,0].map(i=>'<i class="'+(record(k).meals[i]?'on':'')+'"></i>').join('')}</div>${+k.slice(-2)}</button>`).join('')}</div>
 <p class="fine">每格代表一餐，点日期可查看或补记。</p></section>
 <div class="heading"><h3>分餐记录</h3><span>加餐按需要安排</span></div>
 <section class="card split">${order.map(i=>`<div><span class="dish d${i}"></span>${meals[i]}<b>${days(r=>r.meals[i])} 天</b></div>`).join('')}</section>
 <div class="heading"><h3>感受回顾</h3><span>仅统计已填写的日期</span></div>
 <section class="card info"><p>非常饿 <b>${hungry?high+' 天 / 记录 '+hungry+' 天':'暂无记录'}</b></p>
 <p>有进食失控感 <b>${checks?episodes+' 天 / 记录 '+checks+' 天':'暂无记录'}</b></p>
 <p>${episodes||high?'留意哪一餐间隔太久。下一餐照常吃，不需要用断食补偿。':'在「今日感受」记录最饿的时段，方便下周调整。'}</p></section>`;
}
let weekOffset=0;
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
 <div class="legend"><i class="dot t0"></i>正常饮食<i class="dot t1"></i>清爽饮食<i class="dot t2"></i>无计划${icon('check')}有记录</div>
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
 <section class="card info reminder"><div class="between"><h3>16:00 加餐提醒</h3><button id="remind" role="switch" aria-checked="${state.remind!==false}" aria-label="应用内加餐提醒"><i></i></button></div>
 <p>应用打开时提示，已记录加餐或晚餐就不再提示。</p>
 <button id="export" class="chip">${icon('cal')} 导出每日 16:00 日历提醒</button>
 <p>锁屏提醒需将文件添加到 iPhone 日历一次，并允许日历通知。日历会每天独立提醒，取消请在日历中删除重复日程。</p></section>
 <section class="card info"><h3>使用提示</h3><p>两天交替，三餐照常吃。清爽日也有主食、蛋白质和蔬菜。饿了可以加餐，不需要硬扛。</p>
 <p>如有头晕、乏力或强烈饥饿感，请暂停并正常进食。未成年人、孕哺期及有进食障碍史的人群不宜自行尝试。糖尿病患者或正在用药者请先咨询医生。</p>
 <a target="_blank" rel="noopener noreferrer" href="https://www.mayoclinic.org/healthy-lifestyle/nutrition-and-healthy-eating/expert-answers/intermittent-fasting/faq-20441303">查看梅奥诊所的说明 ↗</a></section>
 <p class="fine disclosure">记录只保存在本设备当前浏览器或主屏幕应用中。清除网站数据或删除应用可能导致记录丢失。</p>`;
}
function preview(){
 const start=$('#start').value,kind=+$('input[name=kind]:checked').value;
 $('#preview').innerHTML=start&&start>=today?Array.from({length:4},(_,i)=>`<div class="t${(kind+i)%2}"><small>${md(plus(start,i))}</small>${(kind+i)%2?'清爽':'正常'}</div>`).join(''):'';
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
function options(name,title,list,current){
 return `<fieldset class="mood"><legend>${title}</legend><div class="choices">${list.map(x=>`<label><input type="radio" name="${name}" value="${x}" ${current===x?'checked':''}><span>${x}</span></label>`).join('')}</div></fieldset>`;
}
function foodForm(k,i,m){
 const names=m?.items||foodNames(k,i);
 return `<div class="between"><b>勾选吃过的食物</b><button type="button" id="all">全选</button></div>
 <div id="items">${names.map((x,j)=>`<div class="ingredient">
 <label><input type="checkbox" aria-label="已吃${escapeText(x)}" ${m?.selected?.includes(j)?'checked':''}><span>${icon('check')}</span></label>
 <input type="text" aria-label="食物${j+1}" value="${escapeText(x)}" maxlength="30" required>
 <button type="button" data-swap="${j}">替换</button></div>`).join('')}</div>
 ${!m&&names.length?'<button type="button" id="menuSave">只保存搭配，不打卡</button>':''}`;
}
function edit(i){
 const k=chosen,r=record(k),body=i===undefined,m=r.meals[i];
 if(k>today)return;
 const initial=m?.time??(k===today?hhmm():times[i]);
 sheet.innerHTML=`<form id="entry">
 <div class="between"><h2 id="caption">${body?(k===today?'今日感受':'当日感受'):meals[i]+'记录'}</h2><button type="button" id="close">取消</button></div>
 <p class="fine">${md(k)} · 周${week(k)}　${labels[planFor(k).kind]}</p>
 ${body?`${options('hunger','今天最饿时的感受',levels,r.hunger)}${options('control','今天吃东西时有停不下来的感觉吗？',['没有','有','不确定'],r.control)}
 <label class="line">体重（斤）<input name="weight" type="number" min="0.1" step="0.1" inputmode="decimal" value="${r.weight||''}" placeholder="选填"></label>
 <label>备注（选填）<textarea name="note" rows="3" placeholder="例如，下午有点饿，提前吃了晚饭" maxlength="200">${escapeText(r.note)}</textarea></label>`:
 `${foodForm(k,i,m)}<label class="line">用餐时间<input name="time" required type="time" value="${initial}"></label>
 <label class="line">热量（千卡）<input type="number" inputmode="numeric" min="0" step="1" name="kcal" value="${m?.kcal??''}" placeholder="选填"></label>
 <label>其他食物或份量<textarea name="food" rows="2" maxlength="160" placeholder="选填，记下食物和份量">${escapeText(m?.extra??m?.food)}</textarea></label>`}
 <p id="error" role="alert"></p>
 <button class="primary" type="submit">${!body&&!m?'保存并打卡':'保存'}</button>
 ${body?(r.note||r.weight||r.control||r.hunger?'<button id="remove" type="button" class="remove">删除体重和感受</button>':''):(m?'<button type="button" class="remove" id="remove">撤销这餐打卡</button>':'')}
 </form>`;
 $('#close').onclick=()=>sheet.close();
 const items=()=>Array.from(sheet.querySelectorAll('.ingredient input[type=text]'),el=>el.value.trim());
 if(!body){
  function picker(b){
   const field=b.previousElementSibling;
   const open=b.parentElement.nextElementSibling?.id==='picker';
   $('#picker')?.remove();
   if(open)return;
   const group=alternatives.find(list=>list.includes(field.value.trim()))||['鸡蛋','米饭','牛奶','蔬菜','苹果'];
   const row=document.createElement('div');
   row.id='picker';
   for(const x of [...group.filter(x=>x!==field.value.trim()),'自填']){
    const choice=document.createElement('button');
    choice.type='button';choice.textContent=x;
    choice.onclick=()=>{
     row.remove();
     if(x==='自填'){field.focus();field.select()}
     else{field.value=x;field.parentElement.querySelector('input[type=checkbox]').setAttribute('aria-label','已吃'+x)}
    };
    row.append(choice);
   }
   b.parentElement.after(row);
   row.scrollIntoView({block:'nearest'});
  }
  const boxes=Array.from(sheet.querySelectorAll('.ingredient input[type=checkbox]'));
  const all=$('#all');
  const refresh=()=>{all.textContent=boxes.every(b=>b.checked)?'取消全选':'全选'};
  if(!boxes.length)all.parentElement.hidden=true;
  refresh();
  all.onclick=()=>{const active=boxes.some(b=>!b.checked);boxes.forEach(b=>b.checked=active);refresh()};
  boxes.forEach(b=>b.onchange=refresh);
  sheet.querySelectorAll('[data-swap]').forEach(b=>b.onclick=()=>picker(b));
  if($('#menuSave'))$('#menuSave').onclick=()=>{
   const names=items(),kind=planFor(k).kind;
   if(names.some(n=>!n)){$('#error').textContent='请填写替换后的食物名称。';return}
   const old=state.swaps?.[k];
   const swaps={...state.swaps,[k]:{...old,[kind]:{...old?.[kind],[i]:names}}};
   if(write({...state,swaps})){sheet.close();render();say('已更新当天搭配')}
  };
 }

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
   if(!fields.note&&!fields.weight&&!fields.hunger&&!fields.control){$('#error').textContent='请至少记录一项。';return}
   finish({...r,...fields});
  }else{
   if(k===key()&&fields.time>hhmm()){$('#error').textContent='还没到这个时间，请选择实际用餐时间。';return}
   fields.items=items();
   fields.selected=Array.from(sheet.querySelectorAll('.ingredient input[type=checkbox]')).flatMap((b,j)=>b.checked?[j]:[]);
   if(fields.items.some(n=>!n)){$('#error').textContent='请填写替换后的食物名称。';return}
   fields.extra=fields.food.trim();
   fields.food=[...fields.selected.map(j=>fields.items[j]),fields.extra].filter(Boolean).join('、');
   if((!m||m.selected?.length)&&fields.items.length&&!fields.food&&!fields.kcal){$('#error').textContent='请勾选食物或手动记录这餐。';return}
   finish({...r,meals:{...r.meals,[i]:fields}});
  }
 };
 $('#toast').hidden=true;sheet.showModal();sheet.scrollTop=0;
}
function toggle(i){
 const k=chosen,r=record(k),data={...r.meals};
 if(k>today)return;
 if(data[i]){
  if((data[i].food||data[i].kcal!=='')&&!confirm('这餐有详细记录，确定一起撤销吗？'))return;
  delete data[i];
 }else{
  if(k<today){edit(i);return}
  const items=foodNames(k,i);
  data[i]={time:hhmm(),kcal:'',food:items.join('、'),extra:'',items,selected:items.map((_,j)=>j)};
 }
 if(saveRecord(k,{...r,meals:data})){
  render();
  say(meals[i]+(data[i]?'已打卡 · '+data[i].time:'已撤销'));
 }
}
function render(){
 main.innerHTML=({day,month:calendar,plan:settings,weekly})[page]();
 reminder();
 document.querySelectorAll('nav button').forEach(b=>b.dataset.page===page?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
 if(page==='plan'){
  preview();
  $('#settings').oninput=preview;
  $('#settings').onsubmit=e=>{
   e.preventDefault();
   const k=$('#start').value,kind=+$('input[name=kind]:checked').value;
   if(k<key()){say('请选择今天或之后的日期');return}
   if(kind===1&&planFor(plus(k,-1)).kind===1){
    say('前一天已是清爽饮食日，请先安排正常饮食日');return;
   }
   setPlan(k,kind);
  };
  $('#remind').onclick=()=>{
   if(write({...state,remind:state.remind===false})){
    $('#remind').setAttribute('aria-checked',state.remind);reminder();
   }
  };
  $('#export').onclick=exportReminder;
  if($('#pause'))$('#pause').onclick=()=>{if(confirm('从今天起暂停循环并取消未来排期？已记录的内容会保留。'))setPlan(today,2)};
 }
}
function go(next){
 $('#toast').hidden=true;page=next;
 if(page==='weekly')weekOffset=0;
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
 else if(b.dataset.range){weekOffset=Math.max(0,weekOffset+Number(b.dataset.range));render()}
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
    say('相邻日期已有清爽饮食日，请在计划里重新排期');return;
   }
   delete exceptions[chosen];
  }else exceptions[chosen]=true;
  if(write({...state,exceptions})){render();say('只调整这一天，之后的排期不变')}
 }
});
function exportReminder(){
 const day=plus(key(),hhmm()>='16:00'?1:0).replaceAll('-','');
 const stamp=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Alternate Day Journal//Snack//ZH',
  'BEGIN:VEVENT','UID:daily-snack-1600@zjie1979.github.io','DTSTAMP:'+stamp,
  'DTSTART:'+day+'T160000','DTEND:'+day+'T161000','RRULE:FREQ=DAILY','TRANSP:TRANSPARENT',
  'SUMMARY:下午加餐','DESCRIPTION:看看自己饿不饿，按需要加餐。','BEGIN:VALARM','TRIGGER:PT0S',
  'ACTION:DISPLAY','DESCRIPTION:下午加餐','END:VALARM','END:VEVENT','END:VCALENDAR',''];
 const url=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='每日加餐提醒.ics';
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function reminder(){
 const now=hhmm(),r=record(key()),banner=$('#snack');
 banner.hidden=!(state.remind!==false&&state.dismissed!==key()&&now>='16:00'&&now<'18:30'&&!r.meals[3]&&!r.meals[2]);
}
$('#later').onclick=()=>{if(write({...state,dismissed:key()}))reminder()};
$('#snackLog').onclick=()=>{roll();go('day');edit(3)};
function roll(){
 reminder();
 if(key()===today)return;
 today=key();if(sheet.open)sheet.close();
 go('day');say('日期已更新');
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)roll()});
window.addEventListener('pageshow',roll);setInterval(roll,20000);
window.addEventListener('storage',e=>{
 if(e.key!==storage)return;
 if(sheet.open)sheet.close();
 if(e.newValue)read();else state={plans:[{from:today,kind:1}],records:{},exceptions:{}};
 render();
});
document.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false});
read();render();
if('serviceWorker' in navigator){
 const existing=navigator.serviceWorker.controller;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  if(existing&&!sheet.open&&page==='day')location.reload();
 });
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>say('离线资源未就绪，请联网后重新打开'));
}
