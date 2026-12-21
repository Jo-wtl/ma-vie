import { $, esc, ic, notify } from './ui.js';
import { account } from './cloud.js';

const H=[
 {k:'lemon',t:'Citron pressé',i:'citrus',c:'#f5e27a',ink:'#2b2400'},
 {k:'medication',t:'Médicament',i:'pill',c:'#c4b5fd',ink:'#241a4d'},
 {k:'cooked',t:'Repas maison',food:true,i:'pot',c:'#83e1df',ink:'#3d1d00'},
 {k:'restaurant',t:'Repas plaisir',food:true,i:'utensils',c:'#fdba88',ink:'#082f49'}
];
const pad=n=>String(n).padStart(2,'0');
const key=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parse=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const addDays=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const L=ml=>(ml/1000).toLocaleString('fr-FR',{maximumFractionDigits:2})+' L';
const cap=s=>s.replace(/^./,c=>c.toUpperCase());

let days={},settings={type:'settings',goal:1500,off:{}},today=key(new Date()),ready=false;
const day=k=>days[k]||{type:'day',date:k,lemon:false,waterMl:0,cooked:false,restaurant:false};
const tracking=()=>account.medicationEnabled();
const active=()=>H.filter(h=>h.k==='medication'?tracking():!settings.off[h.k]);
const daily=()=>active().filter(h=>!h.food);

function save(k,obj){
  try{account.write('mavie:'+k,obj);return true}
  catch{$('where').textContent='échec de sauvegarde';notify('Écriture locale impossible.','error');return false}
}
function setDay(p){if(!ready)return false;const d=Object.assign({},day(today),p);if(!save('d'+today,d))return false;days[today]=d;render();return true}
export const markCooked=n=>{if(!ready)return false;today=key(new Date());return addStock(n)};
function setSettings(p){if(!ready)return;const next={...settings,...p};if(save('settings',next)){settings=next;render()}}
const last=n=>{const a=[];for(let i=n-1;i>=0;i--)a.push(key(addDays(new Date(),-i)));return a};
const done=(d,k)=>!!d&&(k==='water'?d.waterMl>=settings.goal:!!d[k]);
// Les compteurs sont rattachés à la journée pour la synchro et la progression.
const count=v=>Number.isSafeInteger(v)&&v>=0?v:0;
const treats=d=>count(d?.pleasure??Number(!!d?.restaurant));
function totals(records){
  let prepared=0,eaten=0,pleasure=0;
  for(const d of records){
    prepared+=count(d?.prepared);eaten+=count(d?.eaten);pleasure+=treats(d);
  }
  return {prepared,eaten,pleasure,stock:Math.max(0,prepared-eaten)};
}
function weekDates(date){
  const n=(date.getDay()+6)%7;
  return Array.from({length:n+1},(_,i)=>key(addDays(date,i-n)));
}
function stock(){return totals(Object.keys(days).filter(k=>k<=today).map(k=>days[k])).stock}
function addStock(n){
  if(!count(n)||!Number.isSafeInteger(stock()+n))return false;
  return setDay({prepared:count(day(today).prepared)+n,cooked:true});
}
function changeFood(action){
  today=key(new Date());
  const d=day(today),eaten=count(d.eaten);
  if(action==='eat')return stock()>0&&setDay({eaten:eaten+1});
  if(action==='undo')return eaten>0&&setDay({eaten:eaten-1});
  if(action==='correct')return stock()>0&&count(d.prepared)>0&&setDay({prepared:d.prepared-1,cooked:d.prepared>1});
  if(action==='plus'||action==='minus'){
    const pleasure=treats(d)+(action==='plus'?1:-1);
    return pleasure>=0&&setDay({pleasure,restaurant:pleasure>0});
  }
  return false;
}
function renderFood(){
  const d=day(today),n=stock(),week=totals(weekDates(parse(today)).map(k=>days[k]));
  $('food').hidden=!!(settings.off.cooked&&settings.off.restaurant);
  $('home-food').hidden=!!settings.off.cooked;
  $('fun-food').hidden=!!settings.off.restaurant;
  $('stock').textContent=n+' portion'+(n>1?'s':'');
  $('fun-count').textContent=week.pleasure+' cette semaine';
  $('eat').disabled=!n;
  $('fun-minus').disabled=!treats(d);
  $('food-undo').disabled=!count(d.eaten);
  $('food-correct').disabled=!count(d.prepared)||!n;
  $('food-detail').textContent='Aujourd’hui · '+count(d.prepared)+' préparée(s) · '+count(d.eaten)+' mangée(s)';
}
$('food').addEventListener('click',e=>{
  const action=e.target.closest('[data-food]')?.dataset.food;
  if(!action)return;
  if(action==='prep'){$('qty').value='1';previewStock();$('prep').showModal();return}
  if(changeFood(action)){
    if($('prep').open)$('prep').close();
    notify(({eat:'Repas maison enregistré',minus:'Repas plaisir retiré',plus:'Repas plaisir ajouté',undo:'Portion remise en stock',correct:'Stock corrigé'})[action],'success');
  }
});
function previewStock(){
  const n=count(Number($('qty').value)),before=stock(),after=before+n;
  $('qty-minus').disabled=n<=1;
  $('qty-add').disabled=!n||!Number.isSafeInteger(after);
  $('qty-options').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.qty===n)));
  $('qty-preview').textContent=$('qty-add').disabled?'Choisis un nombre entier positif.':'Stock après ajout · '+before+' → '+after+' portion'+(after>1?'s':'');
}
$('qty').addEventListener('input',previewStock);
$('qty-options').addEventListener('click',e=>{
  if(e.target.dataset.qty){$('qty').value=e.target.dataset.qty;previewStock()}
});
for(const [id,delta] of [['qty-minus',-1],['qty-plus',1]]){
  $(id).onclick=()=>{$('qty').value=Math.max(1,count(Number($('qty').value))+delta);previewStock()};
}
$('prep-form').addEventListener('submit',e=>{
  e.preventDefault();today=key(new Date());
  if($('prep').open&&addStock(Number($('qty').value))){$('prep').close();notify('Portions ajoutées au stock','success')}
});
$('prep-close').onclick=()=>$('prep').close();
function ring(id,parts,unit,empty){
  const total=parts.reduce((s,p)=>s+p[1],0);
  let angle=0;
  const stops=parts.filter(p=>p[1]).map(([,n,color])=>{
    const from=angle;angle+=n/total*360;return color+' '+from+'deg '+angle+'deg';
  });
  const bg=total?'conic-gradient('+stops.join(',')+')':'#ffffff17';
  $(id).innerHTML='<div class="ring"><div><strong>'+total+'</strong>'+unit+'</div></div><div class="legend">'+
    parts.map(([label,n])=>'<div><i></i>'+label+'<b>'+n+'</b></div>').join('')+'</div>';
  $(id).querySelectorAll('.ring').forEach(el=>{el.style.background=bg});
  $(id).querySelectorAll('.legend i').forEach((el,i)=>{el.style.background=parts[i][2]});
  if(!total)$(id).insertAdjacentHTML('beforeend','<small class="mute">'+empty+'</small>');
}
function foodChart(w){
  const m=totals(w.map(k=>days[k]));
  const parts=[];
  if(!settings.off.cooked)parts.push(['Maison',m.eaten,'#83e1df']);
  if(!settings.off.restaurant)parts.push(['Plaisir',m.pleasure,'#fdba88']);
  $('food-report').hidden=!parts.length;
  ring('meals-ring',parts,'repas','Enregistre un premier repas sur Aujourd’hui.');
  $('prepared').textContent=settings.off.cooked?'':m.prepared+' portion'+(m.prepared>1?'s préparées':' préparée');
}

/* Aujourd'hui */
function renderToday(){
  const d=day(today);
  $('date').textContent=cap(new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'}));
  $('wgoal').textContent='Repère '+L(settings.goal);
  $('wml').textContent=L(d.waterMl);
  const n=Math.min(16,Math.ceil(settings.goal/250)),on=Math.floor(d.waterMl/250);
  $('segs').innerHTML=Array.from({length:n},(_,i)=>`<i class="${i<on?'on':''}"></i>`).join('');
  const glasses=d.waterMl/250;
  $('wleft').textContent=glasses.toLocaleString('fr-FR')+' verre'+(glasses===1?'':'s')+' enregistré'+(glasses===1?'':'s');
  const w7=last(7);
  renderFood();
  $('routine-heading').hidden=!daily().length;
  $('routines').innerHTML=daily().map(h=>{
    const v=!!d[h.k];
    const badge=v?(h.k==='medication'&&d.medicationTime?d.medicationTime.replace(':',' h '):'Fait'):'Non coché';
    const sub=w7.filter(x=>done(days[x],h.k)).length+' / 7 jours';
    return `<button class="card rt" data-k="${h.k}" aria-pressed="${v}"><span class="row"><span class="pill">${esc(badge)}</span>${ic(h.i,20,v?h.c:'#8e8e95')}</span><span class="row routine-bottom"><span><h3>${h.t}</h3><small>${sub}</small></span><span class="ck">${ic(v?'check':'plus',18,v?'#0e0e10':'#f4f4f5',v?2.5:2)}</span></span></button>`;
  }).join('');
  $('routines').querySelectorAll('[aria-pressed="true"][data-k]').forEach(button=>{
    const habit=H.find(h=>h.k===button.dataset.k);
    const pill=button.querySelector('.pill');
    pill.style.background=habit.c;
    pill.style.color=habit.ink;
  });
  for(const b of $('energy').querySelectorAll('button'))b.setAttribute('aria-pressed',String(d.energy===b.dataset.e));
}

/* Progression */
let selectedWaterDay=null;
function waterGraph(w,vals){
  const goal=settings.goal,top=Math.ceil(Math.max(goal,...vals,500)/500)*500;
  const x=i=>w.length===1?50:5+i*90/(w.length-1);
  const y=v=>100-100*v/top;
  const hasData=vals.some(v=>v>0);
  const selected=w.includes(selectedWaterDay)?w.indexOf(selectedWaterDay):w.length-1;
  const label=i=>parse(w[i]).toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'})+' · '+(vals[i]>0?L(vals[i]):'Non renseigné');
  const step=Math.ceil((w.length-1)/6)||1;
  let strokes='',points='',from=0;
  // Interrompre la courbe quand une journée n’a pas de mesure.
  for(let i=0;i<w.length;i++){
    if(vals[i]<=0){from=i+1;continue}
    if(i>from&&!(vals[i+1]>0)){
      const line=vals.slice(from,i+1).map((v,j)=>x(from+j)+','+y(v)).join(' ');
      strokes+='<polygon points="'+x(from)+',100 '+line+' '+x(i)+',100" fill="url(#water-fill)"/>'+
        '<polyline points="'+line+'" fill="none" stroke="#83e1df" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>';
    }
  }
  for(let i=0;i<w.length;i++){
    const show=i===w.length-1||(i%step===0&&w.length-1-i>=step/2);
    points+='<button type="button" data-day="'+w[i]+'" aria-label="'+esc(label(i))+'" aria-pressed="'+(selected===i)+'">'+
      (vals[i]>0?'<i></i>':'')+
      (show?'<small>'+parse(w[i]).getDate()+'</small>':'')+'</button>';
  }
  $('wcols').innerHTML='<div class="water-key">Repère '+L(goal)+'</div><div class="water-plot">'+
    '<span class="water-max">'+L(top)+'</span><span class="water-min">0 L</span>'+
    '<svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">'+
    '<defs><linearGradient id="water-fill" x2="0" y2="1"><stop stop-color="#83e1df" stop-opacity=".32"/><stop offset="1" stop-color="#83e1df" stop-opacity=".02"/></linearGradient></defs>'+
    '<path d="M0 '+y(goal)+'H100" stroke="#ded6fa" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>'+strokes+'</svg>'+
    (hasData?'':'<span class="water-empty">Ajoute un verre dans Aujourd’hui</span>')+points+'</div>';
  $('wcols').querySelectorAll('[data-day]').forEach((button,i)=>{
    button.style.left=x(i)+'%';
    button.style.width=Math.min(16,90/Math.max(1,w.length-1))+'%';
    const point=button.querySelector('i');
    if(point)point.style.top=y(vals[i])+'%';
  });
  $('wlab').textContent=label(selected);
  $('water-back').disabled=selected===0;
  $('water-forward').disabled=selected===w.length-1;
  $('water-back').dataset.day=w[selected-1]||'';
  $('water-forward').dataset.day=w[selected+1]||'';
}
let period='7';
function renderProg(){
const now=new Date(),first=new Date(now.getFullYear(),now.getMonth(),1),nd=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
const w=period==='month'?Array.from({length:now.getDate()},(_,i)=>key(new Date(now.getFullYear(),now.getMonth(),i+1))):last(Number(period));
const vals=w.map(k=>days[k]?.waterMl||0),recorded=vals.filter(v=>v>0);
$('wavg').textContent=recorded.length?L(Math.round(recorded.reduce((a,b)=>a+b,0)/recorded.length)):'—';
$('p-caption').textContent=recorded.length?'Moyenne des jours avec eau enregistrée':'Aucune eau enregistrée';
waterGraph(w,vals);
foodChart(w);
const habits=daily();
$('reg').innerHTML=habits.map(h=>'<div class="p-habit"><div class="row"><span class="p-label">'+ic(h.i,18,h.c)+esc(h.t)+'</span><span>'+w.filter(k=>days[k]?.[h.k]).length+' j</span></div><div class="p-cells">'+w.map(k=>'<span title="'+k+'"></span>').join('')+'</div></div>').join('')||'Aucune routine active.';
$('reg').querySelectorAll('.p-cells').forEach((row,i)=>{
  row.style.setProperty('--n',String(w.length));
  row.querySelectorAll('span').forEach((cell,j)=>{
    cell.style.background=days[w[j]]?.[habits[i].k]?habits[i].c:'#ffffff0d';
  });
});
$('mtitle').textContent=cap(first.toLocaleDateString('fr-FR',{month:'long',year:'numeric'}));
let c=['L','M','M','J','V','S','D'].map(x=>'<div class="h">'+x+'</div>').join('');
for(let i=0;i<(first.getDay()+6)%7;i++)c+='<div></div>';
const calendarDate=new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
for(let i=1;i<=nd;i++){
  const date=new Date(now.getFullYear(),now.getMonth(),i);
  const k=key(date),d=days[k];
  const has=d&&(d.waterMl>0||count(d.eaten)||count(d.prepared)||active().some(h=>d[h.k])||d.energy);
  const label=calendarDate.format(date)+(has?', activité renseignée':'');
  c+='<button class="p-day '+(k===today?'t':'')+'" data-date="'+k+'" '+(k>today?'disabled':'')+' aria-label="'+esc(label)+'">'+i+(has?'<i></i>':'')+'</button>';
}
$('cal').innerHTML=c;$('p-detail').textContent='Un point indique une journée renseignée.';
const E={low:['Basse','#ffba89'],medium:['Moyenne','#c4b5fd'],good:['Bonne','#83e1df']};
ring('en',Object.entries(E).map(([k,[label,color]])=>[label,w.filter(x=>days[x]?.energy===k).length,color]),'j. saisis','Aucune énergie renseignée sur cette période.');
}
document.querySelector('.p-period').addEventListener('click',e=>{const b=e.target.closest('[data-period]');if(!b)return;period=b.dataset.period;document.querySelectorAll('[data-period]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));renderProg()});
function inspectWater(e){
  const b=e.target.closest('[data-day]');
  if(!b?.dataset.day)return;
  selectedWaterDay=b.dataset.day;
  const focus=b===document.activeElement&&b.parentElement?.classList.contains('water-plot');
  renderProg();
  if(focus)$('wcols').querySelector('[data-day="'+selectedWaterDay+'"]')?.focus({preventScroll:true});
}
$('wcols').addEventListener('click',inspectWater);
$('water-readout').addEventListener('click',inspectWater);
$('cal').addEventListener('click',e=>{const b=e.target.closest('[data-date]');if(!b)return;const k=b.dataset.date,d=days[k],items=daily().filter(h=>d?.[h.k]).map(h=>h.t);
if(!settings.off.cooked){
  if(count(d?.prepared))items.push('Préparées · '+d.prepared);
  else if(d?.cooked)items.push('Cuisine');
  if(count(d?.eaten))items.push('Maison · '+d.eaten);
}
if(!settings.off.restaurant&&treats(d))items.push('Plaisir · '+treats(d));
if(d?.waterMl>0)items.push(L(d.waterMl)+' d’eau');$('p-detail').textContent=k+' · '+(items.join(' · ')||'Aucune routine ou eau enregistrée')});

/* Réglages */
function renderSet(){
  const name=settings.firstName||'';
  $('greeting').textContent=name?'Hello '+name+'.':'Hello.';
  if(document.activeElement!==$('profile-name')&&!$('profile-name').dataset.editing)$('profile-name').value=settings.firstName||'';
  $('gval').textContent=L(settings.goal);
  const enabled=tracking();
  $('med-cloud').hidden=!account.connected;
  $('med-reminder').hidden=!enabled;
  $('med-choice').textContent=enabled?'Retirer mon accord':'J’accepte et j’active le suivi';
  $('med-state').textContent=enabled?'Suivi activé.':'Suivi désactivé. Les anciennes prises restent masquées.';
  $('toggles').innerHTML=H.filter(h=>h.k!=='medication').map(h=>`<div class="set"><span class="habit-label">${ic(h.i,20,h.c)}${h.t}</span><button class="sw" role="switch" data-t="${h.k}" aria-checked="${!settings.off[h.k]}" aria-label="Afficher ${h.t}"></button></div>`).join('');
}
function render(){renderToday();renderProg();renderSet()}

/* Navigation */
function route(){
  const v=['aujourdhui','progression','reglages','table'].includes(location.hash.slice(1))?location.hash.slice(1):'aujourdhui';
  for(const s of document.querySelectorAll('.view'))s.classList.toggle('on',s.id==='v-'+v);
  for(const a of document.querySelectorAll('nav a')){if(a.getAttribute('href')==='#'+v)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
  const liquidNav=document.querySelector('nav');const liquidIndex=['aujourdhui','table','progression'].indexOf(v);liquidNav.style.setProperty('--liquid-tab',String(Math.max(0,liquidIndex)));liquidNav.style.setProperty('--liquid-visible',liquidIndex<0?'0':'1');
  window.scrollTo(0,0);
}
addEventListener('hashchange',route);

/* Actions */
$('routines').addEventListener('click',e=>{const b=e.target.closest('.rt');if(!b)return;const k=b.dataset.k,v=!day(today)[k],p={[k]:v};
  if(k==='medication'){if(!tracking())return;const n=new Date();p.medicationTime=v?pad(n.getHours())+':'+pad(n.getMinutes()):null}setDay(p)});

$('med-choice').addEventListener('click',()=>{
  try{
    account.setMedication(!tracking());
    $('p-detail').textContent='';
    loadProfile();
  }catch{notify('Choix non enregistré. Vérifie le stockage du navigateur.','error')}
});
$('wateradd').addEventListener('click',()=>setDay({waterMl:day(today).waterMl+250}));
$('wminus').addEventListener('click',()=>setDay({waterMl:Math.max(0,day(today).waterMl-250)}));
$('energy').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;setDay({energy:day(today).energy===b.dataset.e?null:b.dataset.e})});
$('gplus').addEventListener('click',()=>setSettings({goal:Math.min(4000,settings.goal+250)}));
$('gminus').addEventListener('click',()=>setSettings({goal:Math.max(500,settings.goal-250)}));
$('toggles').addEventListener('click',e=>{const b=e.target.closest('.sw');if(!b)return;const off=Object.assign({},settings.off);off[b.dataset.t]=!off[b.dataset.t];setSettings({off})});
$('csv').addEventListener('click',async()=>{
  const r=[['date','citron','medicament','heure_medicament','eau_ml','cuisine','resto','energie','portions_preparees','portions_mangees','repas_plaisir']];
  for(const k of Object.keys(days).sort()){const d=days[k];r.push([k,+!!d.lemon,tracking()?+!!d.medication:'',tracking()?d.medicationTime||'':'',d.waterMl||0,+!!d.cooked,+!!d.restaurant,d.energy||'',count(d.prepared),count(d.eaten),treats(d)])}
  try{await navigator.clipboard.writeText(r.map(x=>x.join(';')).join('\n'));$('csvok').textContent='Copié !'}catch{$('csvok').textContent='Copie refusée.'}
});
$('impgo').addEventListener('click',()=>{if(!ready)return;
  const lines=$('imp').value.trim().split(/\r?\n/).filter(Boolean);let n=0;
  if(lines.some(l=>days[l.split(';')[0]])&&!confirm('Des dates existent déjà. Remplacer les journées concernées, y compris les portions et repas plaisir ?'))return;
  for(const l of lines){const c=l.split(';');if(!/^\d{4}-\d{2}-\d{2}$/.test(c[0]))continue;
    const d={type:'day',date:c[0],lemon:c[1]==='1',medication:c[2]==='1',medicationTime:/^\d{2}:\d{2}$/.test(c[3]||'')?c[3]:null,waterMl:Math.max(0,parseInt(c[4])||0),cooked:c[5]==='1',restaurant:c[6]==='1',energy:['low','medium','good'].includes(c[7])?c[7]:null};
    if(!tracking()){delete d.medication;delete d.medicationTime}
    if(c.length>=11){
      if(!c.slice(8,11).every(x=>/^\d+$/.test(x)&&Number.isSafeInteger(Number(x))))continue;
      d.prepared=Number(c[8]);d.eaten=Number(c[9]);d.pleasure=Number(c[10]);d.restaurant=d.pleasure>0;
    }
    if(save('d'+d.date,d)){days[d.date]=d;n++}}
  $('impok').textContent=n?n+' jour(s) importé(s).'+(tracking()?'':' Colonnes médicament ignorées.'):'Aucune ligne reconnue.';if(n){$('imp').value='';render()}
});
setInterval(()=>{const t=key(new Date());if(t!==today){today=t;render()}},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){today=key(new Date());render()}});

function loadProfile(){
  days={};settings={type:'settings',goal:1500,off:{}};
  for(const [k,v] of Object.entries(account.snapshot())){
    if(k==='mavie:settings')settings={...settings,...v};
    else if(k.startsWith('mavie:d'))days[k.slice(7)]=v;
  }
  ready=true;
  $('where').textContent=account.connected?'profil connecté':'sur cet appareil';
  render();
}
$('profile-name').addEventListener('input',()=>{$('profile-name').dataset.editing='1'});
$('profile-form').addEventListener('submit',e=>{
  e.preventDefault();
  if(!account.connected)return;
  const next={...settings,firstName:$('profile-name').value.trim().slice(0,40)};
  if(save('settings',next)){delete $('profile-name').dataset.editing;settings=next;render();notify('Prénom enregistré sur cet appareil','success')}
});
addEventListener('mavie-refresh',loadProfile);
route();loadProfile();
try{navigator.storage?.persist?.().catch(()=>{})}catch{}
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
