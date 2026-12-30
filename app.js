'use strict';
const $=s=>document.querySelector(s),main=$('#app'),sheet=$('#sheet');
const pad=n=>String(n).padStart(2,'0');
const key=(d=new Date())=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const date=k=>new Date(k+'T12:00:00');
function plus(k,i){const d=date(k);d.setDate(d.getDate()+i);return key(d)}
const diff=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000;
const md=k=>Number(k.slice(5,7))+'月'+Number(k.slice(-2))+'日';
const week=k=>'日一二三四五六'[date(k).getDay()];
const meals=['早餐','午餐','晚餐','加餐','全天自选'],labels=['正常饮食日','清爽饮食日','暂停中','尚未开始'];
// Keep original storage IDs (dinner = 2, snack = 3), even in chronological views.
const order=[0,1,3,2],times=['08:00','12:00','18:30','16:00'];
// The unassigned list contributes to daily totals, never to meal counts.
const loose=4, slots=[loose,...order];
const alternatives=[
 ['水煮蛋','鸡蛋','虾仁','牛排','豆腐','鸡胸肉','鱼肉'],
 ['全麦面包','包子','玉米','米饭','土豆','红薯','燕麦'],
 ['牛奶','无糖酸奶','豆浆','酸奶'],
 ['香蕉','苹果','橙子','蓝莓','酸奶'],
 ['蔬菜','西兰花','生菜','番茄','黄瓜']
];
// [example edible grams, estimated kcal per 100 g, weighing basis].
// Health Canada nutrient tables, with local equivalents described under 计划.
const nutrition=new Map(Object.entries({
 水煮蛋:[50,156,'去壳'],鸡蛋:[50,156,'水煮去壳'],
 虾仁:[150,100,'蒸煮去壳熟重'],牛排:[120,227,'烤牛里脊熟重'],豆腐:[120,126,'北豆腐，沥水'],
 鸡胸肉:[120,159,'去皮烤熟'],鱼肉:[150,105,'按熟鳕鱼净肉'],
 全麦面包:[80,246,'成品净重'],包子:[100,250,'按普通肉包估算'],玉米:[220,94,'熟甜玉米粒，去芯'],
 米饭:[180,117,'熟白米饭'],土豆:[250,86,'去皮水煮熟重'],红薯:[200,89,'烤熟去皮'],燕麦:[250,57,'加水煮成粥后称重'],
 牛奶:[250,60,'全脂纯牛奶'],无糖酸奶:[180,63,'原味低脂'],豆浆:[250,33,'无糖豆浆'],酸奶:[180,72,'普通酸奶'],
 香蕉:[120,89,'去皮'],苹果:[180,52,'带皮去核'],橙子:[150,47,'去皮'],蓝莓:[100,57,'鲜果'],
 蔬菜:[200,35,'按水煮西兰花'],西兰花:[200,35,'水煮沥干'],生菜:[150,15,'生重'],番茄:[180,18,'生重'],黄瓜:[150,11,'去皮生重'],
 食用油:[5,900,'实际吃下的油量']
}));
// The examples are a reference only. The exchange weights below approximate
// edible portions in this app's existing weighing conventions.
const groups=['主食','豆鱼蛋肉','蔬菜','水果','乳品','油脂'];
const refs=[7,6,3,3],shortNames=['主食','肉类','蔬菜','水果'];
const units=new Map(Object.entries({
 米饭:[0,50],全麦面包:[0,30],玉米:[0,85],红薯:[0,55],土豆:[0,90],燕麦:[0,125],
 水煮蛋:[1,50],鸡蛋:[1,50],豆腐:[1,80],豆浆:[1,260],牛排:[1,30],鸡胸肉:[1,25],虾仁:[1,30],鱼肉:[1,30],
 蔬菜:[2,100],西兰花:[2,100],番茄:[2,100],黄瓜:[2,100],生菜:[2,100],
 苹果:[3,120],橙子:[3,130],香蕉:[3,70],蓝莓:[3,100],
 牛奶:[4,240],酸奶:[4,210],无糖酸奶:[4,210],食用油:[5,5]
}));
const emptyShares=()=>groups.map(()=>0);
const pretty=n=>String(Math.round((n+Number.EPSILON)*100)/100);
function unitOf(x){
 if(Number.isInteger(x.group)&&groups[x.group]&&+x.unit>0)return [x.group,+x.unit];
 return units.get(x.name);
}
function sharesOf(m){
 const amounts=emptyShares();
 let unknown=false;
 if(!m)return {amounts,unknown};
 const manual=m.handShares?.some(n=>+n>0);
 if(manual){
  groups.forEach((_,j)=>amounts[j]=Number(m.handShares[j])||0);
  return {amounts,unknown};
 }
 for(const j of m.selected||[]){
  const x=m.portions?.[j];
  if(!x||!(+x.grams>0)){unknown=true;continue}
  if(x.name==='包子'&&!unitOf(x)){
   // A mixed-food example: one 100 g meat bun, including filling.
   amounts[0]+=x.grams/50;amounts[1]+=x.grams/100;continue;
  }
  const unit=unitOf(x);
  if(unit)amounts[unit[0]]+=x.grams/unit[1];
  else unknown=true;
 }
 if(!m.selected?.length||m.extra||+m.other>0)unknown=true;
 return {amounts,unknown};
}
function shareText(m){
 const {amounts,unknown}=sharesOf(m);
 const parts=groups.flatMap((g,j)=>amounts[j]?[g+' '+pretty(amounts[j])+' 份']:[]);
 if(unknown)parts.push('有未折算项');
 return parts.join(' · ');
}
function dayEntry(k,i){
 const m=record(k).meals[i];
 if(m||k<=today)return m;
 const portions=portionsFor(k,i);
 if(portions.length){
  const selected=portions.map((_,j)=>j);
  return {portions,selected,...addFoods(portions,selected,'','')};
 }
}
function shareDay(k,skip){
 const amounts=emptyShares(),uncounted=[];
 for(const i of slots){
  if(i===skip)continue;
  const m=dayEntry(k,i);
  if(!m)continue;
  const s=sharesOf(m);
  if(s.unknown)uncounted.push(meals[i]);
  s.amounts.forEach((n,j)=>amounts[j]+=n);
 }
 return {amounts,uncounted};
}
function shareCard(k){
 const {amounts,uncounted}=shareDay(k);
 const logged=record(k).meals[loose],plan=portionsFor(k,loose);
 const pending=!logged&&plan.length>0;
 const summary=logged?logged.food:plan.map(x=>x.name).join('、');
 return `<section class="card servingCard">
 <div class="servingGrid">${refs.map((ref,j)=>`<button data-pick="${j}" aria-label="自选${shortNames[j]}，已${k>today?'选':'记'}${pretty(amounts[j])}份，参考${ref}份">
 <small>${shortNames[j]} ＋</small><strong>${pretty(amounts[j])}</strong> / ${ref} 份
 <i><i style="width:${Math.min(100,100*amounts[j]/ref)}%"></i></i></button>`).join('')}</div>
 <button id="servings" class="servingFoot"><span>乳品 ${pretty(amounts[4])} 份　油脂 ${pretty(amounts[5])} 份</span><span>${uncounted.length?'有未折算项 · ':''}份数明细 ${icon('arrow')}</span></button>
 <div class="freeActions"><button class="freePick" data-pick="0">${icon('plus')} ${logged||pending?'继续选食物':'全天自由选'}</button>
 ${logged||pending?`<button class="freeList" data-edit="4">${logged?'已记清单':'计划清单'} ${icon('arrow')}</button>`:''}</div>
 ${logged||pending?`<button class="freeSummary" data-edit="4">${pending?'待打卡':'未分餐'} · ${escapeText(summary||'手填记录')}</button>`:''}
 </section>`;
}
function showShares(k){
 const {amounts,uncounted}=shareDay(k);
 const rows=slots.filter(i=>dayEntry(k,i));
 sheet.innerHTML=`<div class="between"><h2 id="caption">养瘦 · ${md(k)}份数</h2><button id="close">关闭</button></div>
 <div class="exchange">
 <p>按食物类别分别累计，份数与克数可以互换。热量仍按实际重量估算。</p>
 <div class="reference"><b>类别</b><b>${k>today?'计划':'已记'}</b><b>参考</b><b>约 1 份</b>
 ${groups.map((g,j)=>`<span>${g}</span><strong>${pretty(amounts[j])}</strong><span>${refs[j]??'—'}</span><span>${['熟饭 ¼ 碗','鸡蛋 1 个','生菜 100 克','橙子 1 个','鲜奶 1 杯','油 1 茶匙'][j]}</span>`).join('')}</div>
 <h3>全天自由搭配</h3>
 <p>每天 7、6、3、3 份，按豆鱼蛋肉合并计算肉类。各餐不限份数，同一份食物只记一次。乳品与油脂另计份数，热量计入当天。</p>
 ${uncounted.length?'<p class="unmapped">'+uncounted.join('、')+'有未折算项。可点餐名，按整餐手填份数。</p>':''}
 ${rows.map(i=>`<p><b>${meals[i]}${dayEntry(k,i).handShares?.some(Number)?'（手填）':''}</b>　${shareText(dayEntry(k,i))}</p>`).join('')}
 <details><summary>查看每份克数及资料来源</summary>
 <p>每日份数参照《养瘦》相关报道，未核实原书完整换算表。以下按本应用可食重量估算，米饭按一碗 200 克。肉、鱼、虾按熟重近似换算，蔬菜以生重为基准，熟菜按同重粗估。液体按 1 毫升约 1 克。</p>
 ${groups.map((g,j)=>'<p><b>'+g+'</b>　'+[...units].filter(([,u])=>u[0]===j).map(([n,u])=>n+' '+u[1]+' 克').join('、')+'</p>').join('')}
 <p>燕麦按煮好的粥计。100 克肉包暂按主食 2 份、肉 1 份估算，特殊馅料可手填。原有轮换与放纵餐是本应用的设置。</p>
 <a href="https://www.kingstone.com.tw/basic/2014110523128/" target="_blank" rel="noopener noreferrer">《养瘦》目录 · 第 94–97 页</a>
 <a href="https://health.udn.com/health/story/6032/355012" target="_blank" rel="noopener noreferrer">元气网 · 蔡依林书摘</a>
 <a href="https://celebritystar.home.blog/2019/12/page/98/" target="_blank" rel="noopener noreferrer">上班族份数示例 · 转载</a>
 <a href="https://www.hpa.gov.tw/Pages/Detail.aspx?nodeid=543&amp;pid=8382&amp;sid=718" target="_blank" rel="noopener noreferrer">国民健康署 · 食物代换</a>
 <a href="https://www.osa.nchu.edu.tw/healthcampus/dietary.php" target="_blank" rel="noopener noreferrer">中兴大学 · 分量换算</a>
 </details></div>`;
 $('#close').onclick=()=>sheet.close();sheet.showModal();sheet.scrollTop=0;
}
function handForm(m){
 return `<details id="hand" ${m?.handShares?.some(Number)?'open':''}><summary>按整餐手填份数 · 适合外食</summary>
 <p class="guide">只要填入一项正数，本餐就使用手填份数，空项计 0。热量独立计算。</p>
 <div>${groups.map((g,j)=>`<label>${g}<input type="number" inputmode="decimal" min="0" max="999" step="any" placeholder="—" value="${escapeText(m?.handShares?.[j]||'')}"></label>`).join('')}</div>
 <button type="button" id="autoShares">清空并恢复自动换算</button></details>`;
}

function portion(name){
 const [grams,rate]=nutrition.get(name)||[100,''];
 return {name,grams,rate};
}
const validNumber=n=>n!==''&&n!=null&&Number.isFinite(+n)&&+n>=0;
const energy=x=>validNumber(x.grams)&&+x.grams>0&&validNumber(x.rate)?Math.round(x.grams*x.rate/100):null;
const planKey=(k,i)=>i===loose?'free':planFor(k).kind;
function portionsFor(k,i,m){
 if(m?.portions)return m.portions;
 if(m?.items)return m.items.map(portion);
 if(isFlexMeal(k,i))return state.flexMenus?.[k]?.[i]||[];
 const kind=planKey(k,i);
 return state.portionPlans?.[k]?.[kind]?.[i]||state.swaps?.[k]?.[kind]?.[i]?.map(portion)||[];
}
// One rounding step per food so that visible amounts always add up.
function addFoods(parts,selected,extra,other){
 let sum=0,known=false,missing=0;
 for(const j of selected){
  const value=energy(parts[j]);
  if(value===null)missing++;
  else{sum+=value;known=true}
 }
 if(validNumber(other)){sum+=Math.round(+other);known=true}
 else if(extra)missing++;
 return {kcal:known?String(sum):'',missing};
}
function daily(k,skip){
 let sum=0,missing=0;
 for(const i of slots){
  if(i===skip)continue;
  const m=dayEntry(k,i);
  if(!m)continue;
  if(validNumber(m.kcal))sum+=+m.kcal;
  if(!validNumber(m.kcal)||m.missing)missing++;
 }
 return {sum,missing};
}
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
  // Do not relabel days recorded before this feature was installed.
  if(!state.flexSince){
   state.flexSince=today;
   localStorage.setItem(storage,JSON.stringify(state));
  }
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
// Date-based cadence is anchored to the active plan, independent of completed meals.
function flexMeal(k){
 const p=planFor(k);
 if(k<(state.flexSince||today)||p.kind>1||p.day%5!==0)return null;
 return state.flexDates?.[k]??1;
}
function isFlexMeal(k,i){return (i===1||i===2)&&flexMeal(k)===i}
function upcoming(k){
 for(let j=0;j<35;j++){
  const d=plus(k,j);
  if(flexMeal(d)>0)return d;
 }
 const scheduled=state.plans.find(p=>p.from>k&&p.kind<2);
 if(scheduled&&flexMeal(plus(scheduled.from,4))>0)return plus(scheduled.from,4);
 return null;
}
function flexOptions(k){
 const choice=flexMeal(k);
 if(choice===null)return '';
 return `<section class="flexOptions"><b>放纵餐</b><div role="group" aria-label="这一天的放纵餐">${[1,2,0].map(i=>`<button data-flex="${i}" aria-pressed="${choice===i}">${i?meals[i]:'跳过'}</button>`).join('')}</div></section>`;
}
const record=k=>state.records[k]||{meals:{}};
const count=k=>order.filter(i=>record(k).meals[i]).length;
const logLabel=k=>[count(k)?count(k)+' 餐':'',record(k).meals[loose]?'全天自选':''].filter(Boolean).join(' + ');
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
function mealRow(k,i){
 const m=record(k).meals[i],name=meals[i],future=k>today;
 const special=isFlexMeal(k,i);
 const list=portionsFor(k,i,m);
 const summary=m?(m.food||'已记录'):list.map(x=>x.name).join(' · ')||(special?'自选喜欢的食物':'自选餐食');
 const estimate=addFoods(list,list.map((_,j)=>j),'','');
 const shown=m||estimate;
 const kcal=validNumber(shown.kcal)?(m?'':'约 ')+shown.kcal+' 大卡'+(shown.missing?' *':''):m?'待补充':'';
 const time=m?.time||times[i];
 return `<div class="meal${special?' flexible':''}">
  <button data-edit="${i}" class="details" aria-label="${name}${special?'放纵餐':''}详情" ><span class="dish d${i}"></span>
  <span class="text"><b>${name} ${special?'<em class="flexBadge">放纵餐</em>':'<time>'+time+'</time>'}</b><small>${escapeText(special?time+' · '+summary:summary)}</small></span>
  <span class="kcal ${m?'counted':''}">${kcal||icon('edit')}</span></button>
  ${future?'':`<button class="tick" data-tick="${i}" aria-pressed="${!!m}" aria-label="${name}${m?'撤销':'打卡'}"><span>${icon('check')}</span></button>`}
 </div>`;
}
function day(){
 const k=chosen,r=record(k),p=planFor(k),next=planFor(plus(k,1)),future=k>today;
 const {sum,missing}=daily(k);
 const tag=p.kind===2?'已暂停循环':p.kind===3?'计划之外':'第 '+p.day+' 天';
 const more=p.base===1?'<button class="adjust" id="exception">'+(p.kind?'改为正常饮食':'恢复原计划')+'</button>':
  '<button class="adjust" data-page="plan">调整计划 '+icon('arrow')+'</button>';
 const total=`<span class="daySum" aria-live="polite">${future?'计划约':missing?'已计':'约'} <strong>${sum}</strong> 大卡${missing?' · '+missing+' 餐待补':''}</span>`;
 const description=next.kind===3?'计划从 '+md(state.plans[0].from)+' 开始':(k===today?'明天':'次日')+' · '+labels[next.kind];
 const feeling=[r.hunger,r.control?'失控感 · '+r.control:'',r.note].filter(Boolean).join('　');
 return header('隔日轻断食',k===today?'<button class="chip" data-page="month">'+icon('cal')+md(k)+'</button>':backToday)+weekBar()+
 `<section class="hero t${p.kind}">
 <img alt="" src="./${p.kind===1?'pear':'peach'}.svg">
 <div class="eyebrow">${icon('rotate')} ${tag}</div>
 <h2>${labels[p.kind]}</h2><p>${description}</p>${more}
 </section>
 <div class="heading"><h3>${future?'计划份数':k===today?'今日份数':md(k)+'份数'}</h3>${total}</div>
 ${shareCard(k)}
 <div class="heading byMeal"><h3>按餐记录</h3><span>同一份食物只记一次</span></div>
 ${flexOptions(k)}
 <section class="card food">${order.map(i=>mealRow(k,i)).join('')}</section>
 ${future?'':'<p class="mealHint">点餐名自由选餐 · 右侧圆圈勾选整餐</p>'}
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
 <div class="tracks">${dates.map(k=>`<button data-day="${k}" aria-label="${md(k)} ${logLabel(k)||'未记餐食'}"><small>${k===today?'今':week(k)}</small><div>${[2,1,0].map(i=>'<i class="'+(record(k).meals[i]?'on':'')+'"></i>').join('')}</div>${+k.slice(-2)}</button>`).join('')}</div>
 <p class="fine">格子显示早中晚三餐。另有 ${days(r=>r.meals[loose])} 天使用全天自选。</p></section>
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
  const kind=planFor(k).kind,slot=flexMeal(k);
  return `<button data-day="${k}" class="t${kind}${slot>0?' starDay':''} ${k===today?'now':''}" aria-label="${md(k)} ${labels[kind]} ${slot>0?meals[slot]+'放纵餐 ':''}${logLabel(k)||'未记餐食'}">${Number(k.slice(8))}${state.records[k]?icon('check'):''}</button>`;
 }).join('');
 return header('打卡日历',backToday)+`<section class="card calendar">
 <div class="between"><button data-shift="-1" aria-label="上个月">${icon('arrow')}</button><b>${month.slice(0,4)} 年 ${Number(month.slice(5))} 月</b><button data-shift="1" aria-label="下个月">${icon('arrow')}</button></div>
 <div class="grid">${[...'一二三四五六日'].map(w=>'<small>'+w+'</small>').join('')}${'<i></i>'.repeat(before)}${dates}</div>
 <div class="legend"><i class="dot t0"></i>正常饮食<i class="dot t1"></i>清爽饮食<i class="dot t2"></i>无计划${icon('check')}有记录</div><div class="starKey">✦ 放纵餐 · 点日期可调整</div>
 </section>
 <div class="heading"><h3>本月记录</h3><span>${logs.length} 天 · 分餐 ${logs.reduce((n,k)=>n+count(k),0)} 餐</span></div>
 <section class="card logs">${logs.length?[...logs].reverse().map(k=>`<button data-day="${k}"><b>${md(k)}</b><small>${logLabel(k)||'仅日记'}</small><span>${record(k).weight?record(k).weight+' 斤':''}${icon('arrow')}</span></button>`).join(''):'<p>本月还没有记录，点日期可以补记。</p>'}</section>
 ${weights.length>1?'<p class="hint">本月首末体重　'+record(weights[0]).weight+' 斤 → '+record(weights.at(-1)).weight+' 斤</p>':''}`;
}
function settings(){
 const current=planFor(today),pending=state.plans.find(x=>x.from>today);
 const start=pending?.from||today,kind=pending?.kind??(current.base===1?1:0);
 const upcomingDate=upcoming(today);
 return header('循环计划',backToday)+`<form id="settings">
 <section class="card settings">
 <label class="between">起始日期<input id="start" type="date" min="${today}" required value="${start}"></label>
 <fieldset><legend>第一天怎么安排？</legend><div class="choices">${labels.slice(0,2).map((x,i)=>`<label><input type="radio" name="kind" value="${i}" ${kind===i?'checked':''}><span>${x}</span></label>`).join('')}</div></fieldset>
 <div id="preview"></div>
 <p class="fine">起始日前的记录保留。保存后从所选日期重新交替，替换此后的临时调整。</p>
 <button class="primary" type="submit">${current.kind===2?'恢复并保存计划':'保存计划'}</button>
 ${current.kind!==2||pending?'<button type="button" class="pause" id="pause">从今天起暂停循环</button>':''}
 </section></form>
 <section class="card info flexInfo"><h3>每 5 天一次放纵餐</h3>
 <p>第 5、10、15 天依次安排，默认午餐。任选一顿喜欢的饭，其他餐照常吃。次日继续原计划。</p>
 ${upcomingDate?`<button class="chip" data-day="${upcomingDate}">下次 · ${md(upcomingDate)} ${meals[flexMeal(upcomingDate)]}　调整 ${icon('arrow')}</button>`:'<p>可在日历查看和调整。</p>'}</section>
 <section class="card info reminder"><div class="between"><h3>16:00 加餐提醒</h3><button id="remind" role="switch" aria-checked="${state.remind!==false}" aria-label="应用内加餐提醒"><i></i></button></div>
 <p>应用打开时提示，已记录加餐或晚餐就不再提示。</p>
 <button id="export" class="chip">${icon('cal')} 导出每日 16:00 日历提醒</button>
 <p>锁屏提醒需将文件添加到 iPhone 日历一次，并允许日历通知。日历会每天独立提醒，取消请在日历中删除重复日程。</p></section>
 <section class="card info"><h3>养瘦 · 全天自由搭配</h3><p>主食 7 份、肉类 6 份、蔬菜 3 份、水果 3 份。肉类含豆、鱼、蛋、肉。点首页分类直接选食物，或按餐分开记。乳品和油脂单列。按食物代换表估算，点食物下方可调整每份克数。</p><button type="button" id="todayShares" class="chip">查看今天的份数和换算依据 ${icon('arrow')}</button></section>
 <section class="card info"><h3>热量怎么算</h3><p>每项按实际克数 × 每 100 克大卡 ÷ 100，四舍五入到整数后相加。仅计勾选项和另填的热量。带 * 表示有漏项。</p>
 <p>分量仅作记录示例，可按实际调整。食物以可食部分称重，油、酱料另计。包装标注千焦时，除以 4.184 换成大卡。</p>
 <p>通用蔬菜按水煮西兰花、鱼肉按熟鳕鱼、包子按普通肉包约 250 大卡 / 100 克估算。品牌和做法不同，可点食物下方的每百克热量修改。</p>
 <a href="https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/nutrient-data/nutrient-value-some-common-foods-2008.html" target="_blank" rel="noopener noreferrer">加拿大卫生部食物营养表 ↗</a>　
 <a href="https://www.zhangye.gov.cn/wjw/ztzl/jkxj/202308/t20230811_1092724.html" target="_blank" rel="noopener noreferrer">米饭与能量换算 ↗</a>　
 <a href="https://www.nhc.gov.cn/ewebeditor/uploadfile/2018/06/20180613135700290.pdf#page=12" target="_blank" rel="noopener noreferrer">常用食物成分表 ↗</a></section>
 <section class="card info"><h3>使用提示</h3><p>两天交替，三餐照常吃。清爽日也有主食、蛋白质和蔬菜。饿了可以加餐，不需要硬扛。</p>
 <p>如有头晕、乏力或强烈饥饿感，请暂停并正常进食。未成年人、孕哺期及有进食障碍史的人群不宜自行尝试。糖尿病患者或正在用药者请先咨询医生。</p>
 <a target="_blank" rel="noopener noreferrer" href="https://www.mayoclinic.org/healthy-lifestyle/nutrition-and-healthy-eating/expert-answers/intermittent-fasting/faq-20441303">查看梅奥诊所的说明 ↗</a></section>
 <p class="fine disclosure">记录只保存在本设备当前浏览器或主屏幕应用中。清除网站数据或删除应用可能导致记录丢失。</p>`;
}
function preview(){
 const start=$('#start').value,kind=+$('input[name=kind]:checked').value;
 $('#preview').innerHTML=start&&start>=today?Array.from({length:5},(_,i)=>`<div class="t${(kind+i)%2}"><small>${md(plus(start,i))}</small>${(kind+i)%2?'清爽':'正常'}${i===4?' ✦':''}</div>`).join(''):'';
}
function setPlan(from,kind){
 const initial=!state.configured&&state.plans.length===1&&state.plans[0].from===today&&!state.records[today];
 const plans=initial?[]:state.plans.filter(p=>p.from<from);
 plans.push({from,kind});
 const exceptions=Object.fromEntries(Object.entries(state.exceptions).filter(([k])=>!initial&&k<from));
 const flexDates=Object.fromEntries(Object.entries(state.flexDates||{}).filter(([k])=>!initial&&k<from));
 if(write({...state,plans,exceptions,flexDates,configured:true})){
  go('day');say(kind===2?'已暂停，仍可记录饮食':md(from)+'起按新计划交替');
 }
}
const hhmm=()=>{const d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes())};
function options(name,title,list,current){
 return `<fieldset class="mood"><legend>${title}</legend><div class="choices">${list.map(x=>`<label><input type="radio" name="${name}" value="${x}" ${current===x?'checked':''}><span>${x}</span></label>`).join('')}</div></fieldset>`;
}
function ingredient(x,j,checked){
 const name=escapeText(x.name),unit=unitOf(x);
 return `<div class="ingredient">
 <label><input type="checkbox" aria-label="已吃${name}" ${checked?'checked':''}><span>${icon('check')}</span></label>
 <div class="portion">
 <div class="pTop"><b>${name}</b><output></output><button type="button" data-swap="${j}">替换</button></div>
 <div class="amount"><span class="sharePair"><input type="number" inputmode="decimal" class="qty" min="0.001" step="any" aria-label="${name}份数"> 份 <span>≈</span></span><input type="number" inputmode="decimal" class="grams" aria-label="${name}克数" min="0.1" max="99999" step="any" value="${escapeText(x.grams)}"> 克<span class="groupPill"></span></div>
 <div class="basisRow"><button type="button" class="rateEdit" aria-expanded="false"></button></div>
 <div class="customize" hidden><label>食物名称<input type="text" maxlength="30" value="${name}"></label>
 <label>食物类别<select class="group"><option value="">${x.name==='包子'?'混合估算':'未分类'}</option>${groups.map((g,n)=>`<option value="${n}" ${unit?.[0]===n?'selected':''}>${g}</option>`).join('')}</select></label>
 <label>每份克数<input type="number" inputmode="decimal" min="0.1" max="9999" step="any" class="unit" value="${unit?.[1]??''}" placeholder="选填"></label>
 <label>大卡 / 100 克<input type="number" inputmode="decimal" class="rate" min="0" max="1000" step="any" placeholder="请填写" value="${escapeText(x.rate)}"></label></div>
 </div></div>`;
}
function foodForm(k,i,m){
 const parts=portionsFor(k,i,m);
 const future=k>today;
 const planned=!m&&parts.length>0;
 return `<div id="sumRibbon" aria-live="polite"></div>
 <div class="mealViews"><button type="button" id="viewList" aria-pressed="true">本餐清单</button><button type="button" id="viewFoods" aria-pressed="false">自由选餐</button></div>
 <div class="foodScroll"><div id="catalogue" hidden></div><div id="mealList">
 ${isFlexMeal(k,i)?'<p class="flexGuide">这顿自由选。可从「自由选餐」搭配食物，也可在用餐当天手填整餐。</p>':''}
 <div class="between"><b>${future?'勾选计划吃的食物':'勾选吃过的食物'}</b><button type="button" id="all">全选</button></div>
 <div id="items">${parts.map((x,j)=>ingredient(x,j,!!planned||m?.selected?.includes(j))).join('')}</div>
 <div class="tools"><button type="button" id="addFood">＋ 食物</button><button type="button" id="addOil">＋ 食用油</button>
 </div>
 ${planned?'<button type="button" class="remove" id="clearPlan">删除这份搭配</button>':''}
 ${future?'':handForm(m)}<p class="guide">份数与克数联动。食用油请按实际用量勾选。</p>`;
}
function editor(k,i,m,group){
 const form=$('#entry'),all=$('#all'),other=form.elements.other,extra=form.elements.food;
 const before=daily(k,i),future=k>today,baseShares=shareDay(k,i).amounts;
 const combined=data=>sharesOf(data).amounts.map((n,j)=>n+baseShares[j]);
 let legacy=m&&!m.portions&&validNumber(m.kcal)?m.kcal:m?.manualTotal;
 const rows=()=>Array.from(sheet.querySelectorAll('.ingredient'));
 const box=row=>row.querySelector('[type=checkbox]');
 const part=row=>{
  const g=row.querySelector('.group').value,u=row.querySelector('.unit').value;
  return {name:row.querySelector('[type=text]').value.trim(),grams:row.querySelector('.grams').value,
   rate:row.querySelector('.rate').value,...(g!==''&&+u>0?{group:+g,unit:+u}:{})};
 };
 function snapshot(){
  const portions=rows().map(part),selected=rows().flatMap((r,j)=>box(r).checked?[j]:[]);
  const items=portions.map(x=>x.name),note=extra.value.trim();
  const totals=validNumber(legacy)?{kcal:String(legacy),manualTotal:String(legacy),missing:0}:addFoods(portions,selected,note,other.value);
  const handShares=Array.from(sheet.querySelectorAll('#hand input'),el=>+el.value||0);
  return {...totals,items,portions,selected,handShares,other:other.value,extra:note,food:[...selected.map(j=>items[j]),note].filter(Boolean).join('、')};
 }
 function refresh(changed=true,typing=null){
  if(changed)legacy=undefined;
  const data=snapshot();
  all.parentElement.hidden=!data.items.length;
  if(!future&&isFlexMeal(k,i)){
   $('#amountTitle').textContent=data.selected.length?'另加热量（大卡）':'整餐热量（大卡）';
   $('#foodTitle').textContent=data.selected.length?'其他食物':'吃了什么';
   extra.placeholder=data.selected.length?'另计的食物':'如火锅、烤肉，热量选填';
  }
  all.textContent=data.selected.length===data.items.length?'取消全选':'全选';
  rows().forEach((row,j)=>{
   const x=data.portions[j],v=energy(x);
   row.querySelector('b').textContent=x.name||'自填食物';
   row.querySelector('output').textContent=v===null?'待补充':v+' 大卡';
   row.querySelector('.grams').setAttribute('aria-label',x.name+'克数');
   const unit=unitOf(x),qty=row.querySelector('.qty');
   qty.disabled=!unit;
   row.querySelector('.sharePair').hidden=!unit;
   qty.setAttribute('aria-label',x.name+'份数');
   if(typing!==qty)qty.value=unit&&+x.grams>0?pretty(+x.grams/unit[1]):'';
   row.querySelector('.groupPill').textContent=unit?groups[unit[0]]:x.name==='包子'?'混合':'未分类';
   const basis=unit?'1 份约 '+unit[1]+' 克':x.name==='包子'?'约主食 '+pretty(x.grams/50)+' 份、肉 '+pretty(x.grams/100)+' 份':'设置份量';
   row.querySelector('.rateEdit').textContent=basis+' · '+(nutrition.get(x.name)?.[2]||'按包装')+' · '+(x.rate===''?'填热量':x.rate+' 大卡/100克');
   box(row).setAttribute('aria-label','已吃'+x.name);
   row.classList.toggle('selected',box(row).checked);
  });
  const n=+data.kcal||0;
  if($('#menuSave'))$('#menuSave').disabled=!data.selected.length;
  if($('#menuSave'))$('#menuSave').textContent=future?'保存搭配（'+data.selected.length+' 项）':'只存搭配';
  $('#viewList').textContent=(i===loose?'自选清单':'本餐清单')+(data.selected.length?' · '+data.selected.length:'');
  const amounts=combined(data);
  $('#sumRibbon').innerHTML=`<div>${i===loose?'自选':'本餐'} <b>${n}</b> 大卡</div><div>${future?'计划全天':'全天'} <b>${before.sum+n}</b> 大卡</div>
   <div class="liveShares">${refs.map((ref,j)=>`<span>${shortNames[j]}<strong>${pretty(amounts[j])}<em>/${ref}</em></strong></span>`).join('')}</div>`;
  const notes=[];
  if(validNumber(legacy))notes.push('沿用手填热量，调整食物后重算。');
  else if(data.missing||before.missing)notes.push('热量仅合计已知部分。');
  if(data.handShares.some(Number))notes.push('本次使用手填份数。');
  else if((data.selected.length||data.extra||data.other)&&sharesOf(data).unknown)notes.push('有未折算项。');
  if(notes.length)$('#sumRibbon').insertAdjacentHTML('beforeend','<small>'+notes.join('')+'</small>');
  $('#error').textContent='';
 }
 function expand(row,open){
  row.querySelector('.customize').hidden=!open;
  row.querySelector('.rateEdit').setAttribute('aria-expanded',String(open));
 }
 function picker(row){
  const open=row.nextElementSibling?.id==='picker';
  $('#picker')?.remove();
  if(open)return;
  const x=part(row),j=rows().indexOf(row);
  const group=alternatives.find(a=>a.includes(x.name))||['鸡蛋','米饭','牛奶','蔬菜','苹果'];
  const panel=document.createElement('div');panel.id='picker';
  const source=unitOf(x);
  const canMatch=source&&+x.grams>0&&group.some(n=>n!==x.name&&units.get(n)?.[0]===source[0]);
  let equal=canMatch&&!validNumber(legacy);
  const choices=document.createElement('div');choices.className='swapList';
  if(canMatch){
   const mode=document.createElement('button');mode.id='equalSwap';mode.type='button';
   mode.textContent='同类等份替换 · '+pretty(x.grams/source[1])+' 份';
   mode.onclick=()=>{equal=!equal;updateChoices()};
   panel.append(mode);
  }
  panel.append(choices);
  function updateChoices(){
   choices.replaceChildren();
   panel.querySelector('#equalSwap')?.setAttribute('aria-pressed',String(!!equal));
   for(const name of [...group.filter(n=>n!==x.name),'自填']){
   const c=document.createElement('button');c.type='button';
   const p=portion(name);
   const dest=unitOf(p);
   if(equal&&dest&&dest[0]===source[0])p.grams=Number(pretty(x.grams*dest[1]/source[1]));
   const desc=dest?' · '+pretty(p.grams/dest[1])+'份':name==='包子'?' · 主食2份＋肉1份':'';
   c.textContent=name==='自填'?name:name+desc+' · '+p.grams+'克 · '+energy(p)+'大卡';
   c.onclick=()=>{
    panel.remove();
    if(name==='自填'){
     expand(row,true);const field=row.querySelector('[type=text]');field.focus();field.select();
    }else{
     row.outerHTML=ingredient(p,j,box(row).checked);
     refresh();
    }
   };
   choices.append(c);
   }
  }
  updateChoices();
  row.after(panel);panel.scrollIntoView({block:'nearest'});
 }
 form.addEventListener('input',e=>{
  if(e.target.name==='time')return;
  const row=e.target.closest('.ingredient');
  if(row)$('#picker')?.remove();
  if(row&&e.target.type==='text'){
   const x=portion(e.target.value.trim());
   row.querySelector('.rate').value=x.rate;
   const u=unitOf(x);
   row.querySelector('.group').value=u?.[0]??'';
   row.querySelector('.unit').value=u?.[1]??'';
   if(nutrition.has(x.name))row.querySelector('.grams').value=x.grams;
  }
  if(row&&e.target.classList.contains('qty')){
   const unit=unitOf(part(row));
   if(unit)row.querySelector('.grams').value=e.target.value?pretty(+e.target.value*unit[1]):'';
  }
  refresh(!e.target.closest('#hand')&&!e.target.matches('.unit,.group'),e.target);
 });
 if($('#autoShares'))$('#autoShares').onclick=()=>{sheet.querySelectorAll('#hand input').forEach(el=>el.value='');refresh(false)};
 $('#items').onclick=e=>{
  const b=e.target.closest('button'),row=b?.closest('.ingredient');
  if(!row)return;
  if(b.hasAttribute('data-swap'))picker(row);
  if(b.classList.contains('rateEdit'))expand(row,row.querySelector('.customize').hidden);
 };
 all.onclick=()=>{const active=rows().some(r=>!box(r).checked);rows().forEach(r=>box(r).checked=active);refresh()};
 function append(name){
  $('#picker')?.remove();
  $('#items').insertAdjacentHTML('beforeend',ingredient(portion(name),rows().length,true));
  const row=rows().at(-1);
  if(!name){expand(row,true);row.querySelector('[type=text]').focus()}
  row.scrollIntoView({block:'nearest'});refresh();
 }
 // The library edits the same checkboxes and grams as the list. No second cart.
 let activeGroup=group??(i===3?3:0);
 const scroll=$('.foodScroll');
 const catalogue=$('#catalogue');
 function displayLibrary(){
  const entries=rows().map(row=>({row,x:part(row)}));
  const foods=[...units].filter(([,u])=>u[0]===activeGroup).map(([n])=>n);
  if(activeGroup===0)foods.push('包子');
  const list=foods.map(name=>{
   const match=entries.find(e=>e.x.name===name&&box(e.row).checked);
   const base=match?.x||portion(name);
   const unit=unitOf(base);
   const count=match?+base.grams/(unit?.[1]||100):0;
   const grams=match?+base.grams:unit?.[1]||100;
   const amount=unit?pretty(count||1)+' 份':'主食 '+pretty(grams/50)+' 份＋肉 '+pretty(grams/100)+' 份';
   const kcal=energy({...base,grams});
   return `<div class="libraryRow" data-food="${name}" data-on="${!!match}">
    <button type="button" class="pickFood" aria-pressed="${!!match}" aria-label="${name}，${amount}，${grams} 克，${kcal??'待补'} 大卡">
    <b>${name}</b><small>${amount} · ${pretty(grams)} 克 · ${kcal??'待补'} 大卡</small></button>
    <div class="stepper"><button type="button" data-step="-1" aria-label="减少${name}" ${match?'':'disabled'}>−</button><span>${pretty(count)}${unit?'':'个'}</span><button type="button" data-step="1" aria-label="增加${name}">＋</button></div>
   </div>`;
  });
  const data=snapshot(),sum=combined(data);
  const byHand=data.handShares.some(Number);
  catalogue.innerHTML=`<div class="groupTabs">${groups.map((g,j)=>`<button type="button" data-group="${j}" aria-pressed="${j===activeGroup}">${g}</button>`).join('')}</div>
  <div class="groupCount"><b>全天${shortNames[activeGroup]||groups[activeGroup]}${byHand?'含手填':'已选'} ${pretty(sum[activeGroup])} 份</b><span>${activeGroup<4?(sum[activeGroup]>=refs[activeGroup]?'参考 '+refs[activeGroup]+' 份':'还可搭配 '+pretty(refs[activeGroup]-sum[activeGroup])+' 份'):'单独统计'}</span></div>
  <div class="foodChoices">${list.join('')}</div>
  <p class="guide">点食物选一份，再点取消。选中后每次加减半份，肉包每次加减半个。在清单里可直接修改克数。</p>
  <button type="button" id="pickCustom" class="chip">＋ 自填其他食物</button>`;
 }
 function switchMode(library){
  $('#picker')?.remove();
  $('#mealList').hidden=library;
  catalogue.hidden=!library;
  $('#viewList').setAttribute('aria-pressed',String(!library));
  $('#viewFoods').setAttribute('aria-pressed',String(library));
  if(library)displayLibrary();
  scroll.scrollTop=0;
 }
 $('#viewFoods').onclick=()=>switchMode(true);
 $('#viewList').onclick=()=>switchMode(false);
 catalogue.onclick=e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.id==='pickCustom'){switchMode(false);append('');return}
  if(b.dataset.group!==undefined){
   activeGroup=+b.dataset.group;displayLibrary();scroll.scrollTop=0;return;
  }
  const name=b.closest('[data-food]')?.dataset.food;
  if(!name)return;
  const matches=rows().filter(row=>part(row).name===name);
  let row=matches.find(r=>box(r).checked)||matches[0];
  if(!row){
   $('#items').insertAdjacentHTML('beforeend',ingredient(portion(name),rows().length,false));
   row=rows().at(-1);
  }
  const x=part(row),per=unitOf(x)?.[1]||100;
  const n=box(row).checked?+x.grams/per:0;
  const next=n>0?(b.dataset.step?n+Number(b.dataset.step)*0.5:0):1;
  if(next>0)row.querySelector('.grams').value=pretty(next*per);
  box(row).checked=next>0;
  const top=scroll.scrollTop;
  refresh();displayLibrary();scroll.scrollTop=top;
 };

 $('#addFood').onclick=()=>append('');
 $('#addOil').onclick=()=>{
  const oil=rows().find(row=>part(row).name==='食用油');
  if(!oil){append('食用油');return}
  box(oil).checked=true;refresh();oil.scrollIntoView({block:'center'});oil.querySelector('.grams').focus();
 };
 function validated(plan=false){
  const data=snapshot();
  for(const [j,x] of data.portions.entries()){
   if(!data.selected.includes(j)&&(plan||!x.name))continue;
   const rowUnit=rows()[j].querySelector('.unit'),rowGroup=rows()[j].querySelector('.group');
   if((rowGroup.value!=='')!==(rowUnit.value!=='')||(units.has(x.name)&&rowGroup.value==='')){
    switchMode(false);expand(rows()[j],true);rows()[j].scrollIntoView({block:'center'});
    $('#error').textContent='请同时填写食物类别和每份克数。';return;
   }
   if(!x.name||((plan||data.selected.includes(j))&&!validNumber(legacy)&&energy(x)===null)){
    switchMode(false);const row=rows()[j];expand(row,true);row.scrollIntoView({block:'center'});
    $('#error').textContent='请补全食物名称、克数和每百克热量。';return;
   }
  }
  const keep=data.portions.map((x,j)=>x.name?j:-1).filter(j=>j>=0);
  data.selected=keep.flatMap((j,index)=>data.selected.includes(j)?[index]:[]);
  data.portions=keep.map(j=>data.portions[j]);data.items=data.portions.map(x=>x.name);
  return data;
 }
 if($('#clearPlan'))$('#clearPlan').onclick=()=>{
  if(!confirm('删除这份未打卡的搭配？已记录的食物不受影响。'))return;
  const kind=planKey(k,i);
  const clear=source=>{
   const copy={...source,[k]:{...source?.[k],[kind]:{...source?.[k]?.[kind]}}};
   delete copy[k][kind][i];
   return copy;
  };
  const next={...state};
  if(isFlexMeal(k,i)){
   next.flexMenus={...state.flexMenus,[k]:{...state.flexMenus?.[k]}};
   delete next.flexMenus[k][i];
  }else{
   next.portionPlans=clear(state.portionPlans);
   next.swaps=clear(state.swaps);
  }
  if(write(next)){sheet.close();render();say('搭配已删除')}
 };
 if($('#menuSave'))$('#menuSave').onclick=()=>{
  const data=validated(true),kind=planKey(k,i);
  if(!data)return;
  if(data.handShares.some(Number)||data.extra||validNumber(data.other)){
   if(!confirm('只存搭配会保留勾选的食物和分量，不包含整餐手填份数、另加热量或备注。继续吗？'))return;
  }
  if(!data.selected.length){$('#error').textContent='请先选好要保存的食物。';return}
  if(data.selected.some(j=>data.portions[j].grams>99999||data.portions[j].rate>1000||data.portions[j].grams<0.1)){
   $('#error').textContent='请检查所选食物的重量与热量。';return;
  }
  data.portions=data.selected.map(j=>data.portions[j]);
  data.items=data.portions.map(x=>x.name);
  if(isFlexMeal(k,i)){
   if(!data.items.length){$('#error').textContent='请先添加食物，或直接保存打卡。';return}
   const flexMenus={...state.flexMenus,[k]:{...state.flexMenus?.[k],[i]:data.portions}};
   if(write({...state,flexMenus})){sheet.close();render();say('已保存放纵餐搭配，未计入摄入')}
   return;
  }
  const updated=(source,list)=>({...source,[k]:{...source?.[k],[kind]:{...source?.[k]?.[kind],[i]:list}}});
  if(write({...state,swaps:updated(state.swaps,data.items),portionPlans:updated(state.portionPlans,data.portions)})){
   sheet.close();render();say('已保存搭配，未计入摄入')
  }
 };
 refresh(false);
 if(group!==undefined||(!m&&!rows().length))switchMode(true);
 return validated;
}
function edit(i,group){
 const k=chosen,r=record(k),body=i===undefined,m=r.meals[i];
 const future=k>today;
 if(future&&body)return;
 const initial=m?.time??(k===today?hhmm():times[i]||'12:00');
 sheet.innerHTML=`<form id="entry">
 <div class="between"><h2 id="caption">${body?(k===today?'今日感受':'当日感受'):i===loose?'全天自选':meals[i]+(isFlexMeal(k,i)?' · 放纵餐':future?'搭配':'记录')}</h2><button type="button" id="close">取消</button></div>
 <p class="fine">${md(k)} · 周${week(k)}　${i===loose?'按餐记过的食物不用再选':labels[planFor(k).kind]}</p>
 ${body?`${options('hunger','今天最饿时的感受',levels,r.hunger)}${options('control','今天吃东西时有停不下来的感觉吗？',['没有','有','不确定'],r.control)}
 <label class="line">体重（斤）<input name="weight" type="number" min="0.1" step="0.1" inputmode="decimal" value="${r.weight||''}" placeholder="选填"></label>
 <label>备注（选填）<textarea name="note" rows="3" placeholder="例如，下午有点饿，提前吃了晚饭" maxlength="200">${escapeText(r.note)}</textarea></label>`:
 `${foodForm(k,i,m)}<div ${future?'hidden':''}><label class="line" ${i===loose?'hidden':''}>用餐时间<input name="time" required type="time" value="${initial}"></label>
 <label class="line"><span id="amountTitle">另加热量（大卡）</span><input type="number" inputmode="numeric" min="0" max="99999" step="1" name="other" value="${escapeText(m?.other)}" placeholder="选填"></label>
 <label><span id="foodTitle">其他食物</span><textarea name="food" rows="1" maxlength="160" placeholder="如酱料，热量填在上方">${escapeText(m?.extra??m?.food)}</textarea></label>
 ${m?'<button type="button" class="remove" id="remove">撤销这笔打卡</button>':''}</div></div></div>`}
 <p id="error" role="alert"></p>
 <div class="saveActions">${!body&&!m?'<button type="button" id="menuSave" class="'+(future?'primary':'')+'">只存搭配</button>':''}
 ${future?'':`<button class="primary" type="submit">${!body&&!m?'保存并打卡':'保存'}</button>`}</div>
 ${body?(r.note||r.weight||r.control||r.hunger?'<button id="remove" type="button" class="remove">删除体重和感受</button>':''):''}
 </form>`;
 $('#close').onclick=()=>sheet.close();
 const getData=body?null:editor(k,i,m,group);
 if(!body)$('#entry').addEventListener('invalid',e=>{
  if($('#mealList').hidden)$('#viewList').click();
  if(e.target.closest('#hand'))$('#hand').open=true;
  const row=e.target.closest('.ingredient');
  if(row)row.querySelector('.customize').hidden=false;
 },true);
 function finish(result){
  if(saveRecord(k,result)){sheet.close();render();say('已更新'+md(k)+'的记录')}
 }
 if($('#remove'))$('#remove').onclick=()=>{
  if(!confirm(body?'删除这一天的体重与感受？':'撤销这笔打卡并删除明细？'))return;
  if(body)finish({meals:r.meals});
  else{const copy={...r.meals};delete copy[i];finish({...r,meals:copy})}
 };
 $('#entry').onsubmit=e=>{
  e.preventDefault();
  if(future){$('#menuSave').click();return}
  const fields=Object.fromEntries(new FormData(e.currentTarget));
  if(body){
   fields.note=fields.note.trim();
   if(!fields.note&&!fields.weight&&!fields.hunger&&!fields.control){$('#error').textContent='请至少记录一项。';return}
   finish({...r,...fields});
  }else{
   if(i===loose)delete fields.time;
   if(i!==loose&&k===key()&&fields.time>hhmm()){$('#error').textContent='还没到这个时间，请选择实际用餐时间。';return}
   const detail=getData();
   if(!detail)return;
   if(!detail.food&&!validNumber(detail.kcal)&&!detail.handShares.some(Number)){
    if(m){$('#remove').click();return}
    $('#error').textContent='请勾选食物或填写其他食物。取消记录请点撤销。';return;
   }
   Object.assign(fields,detail);
   finish({...r,meals:{...r.meals,[i]:fields}});
  }
 };
 $('#toast').hidden=true;sheet.showModal();sheet.scrollTop=0;
}
function toggle(i){
 const k=chosen,r=record(k),data={...r.meals};
 if(k>today)return;
 if(data[i]){
  if((data[i].food||data[i].kcal!==''||data[i].handShares?.some(Number))&&!confirm('这餐有详细记录，确定一起撤销吗？'))return;
  delete data[i];
 }else{
  if(k<today){edit(i);return}
  const portions=portionsFor(k,i),items=portions.map(x=>x.name),selected=items.map((_,j)=>j);
  if(!items.length||portions.some(x=>energy(x)===null)){edit(i);return}
  data[i]={time:hhmm(),...addFoods(portions,selected,'',''),food:items.join('、'),extra:'',other:'',items,selected,portions};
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
 else if(b.dataset.flex!==undefined&&flexMeal(chosen)!==null){
  const slot=Number(b.dataset.flex);
  if(flexMeal(chosen)===slot)return;
  const flexDates={...state.flexDates,[chosen]:slot};
  if(write({...state,flexDates})){
   render();say((slot?'放纵餐改到'+meals[slot]:'已跳过这次放纵餐')+'，已记餐食不变');
  }
 }
 else if(b.dataset.range){weekOffset=Math.max(0,weekOffset+Number(b.dataset.range));render()}
 else if(day){chosen=day;page='day';render();main.scrollTop=0}
 else if(shift){
  const d=date(month+'-01');d.setMonth(d.getMonth()+Number(shift));month=key(d).slice(0,7);render();
 }else if(tick!==undefined)toggle(+tick);
 else if(b.dataset.pick!==undefined)edit(loose,+b.dataset.pick);
 else if(index!==undefined)edit(+index);
 else if(b.id==='todayShares')showShares(today);
 else if(b.id==='servings')showShares(chosen);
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
