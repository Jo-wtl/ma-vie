import { $, esc, dlg, pauseToast, label } from './ui.js';
import { account } from './cloud.js';
import { markCooked } from './today.js';

const cookKey='mavie-cooking-v1';let session=null,wake=null;
try{const v=account.read(cookKey);if(v&&Array.isArray(v.recipe?.steps)&&v.recipe.steps.length&&Array.isArray(v.recipe.ingredients)&&Number.isInteger(v.step)&&v.step>=0&&v.step<=v.recipe.steps.length)session=v}catch{}
function persistCook(){try{account.write(cookKey,session)}catch{$('cook-status').textContent='Reprise locale indisponible.'}updateResume()}
function updateResume(){$('cook-resume').hidden=!session;$('cook-resume').textContent=session?'Reprendre · '+session.recipe.title:'Reprendre la recette en cours'}
async function keepAwake(){if(!dlg.open||document.hidden||wake||!navigator.wakeLock)return;try{const w=await navigator.wakeLock.request('screen');if(!dlg.open){await w.release();return}wake=w;w.addEventListener('release',()=>{if(wake===w)wake=null})}catch{}}
function stopAwake(){if(wake){wake.release().catch(()=>{});wake=null}}
function timerSeconds(){return session?.end?Math.max(0,Math.ceil((session.end-Date.now())/1000)):Math.max(0,session?.remaining??300)}
function tickCook(){if(!session)return;const sec=timerSeconds();$('cook-clock').textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');if(session.end&&sec===0){session.end=null;session.remaining=0;session.expired=true;persistCook();try{navigator.vibrate?.(200)}catch{}}$('cook-timer-status').textContent=session.expired?'Minuteur terminé.':'';$('cook-timer').textContent=session.end?'Pause':sec===0?'Redémarrer':'Démarrer';$('cook-minutes').disabled=!!session.end}
function renderCook(){if(!session)return;const r=session.recipe,done=session.step===r.steps.length;$('cook-count').textContent=done?'Recette terminée':'Étape '+(session.step+1)+' sur '+r.steps.length;$('cook-recipe').textContent=r.title+' · '+session.portions+' pers.';$('cook-title').textContent=done?'Bon appétit !':'Étape '+(session.step+1);$('cook-instruction').textContent=done?'Il ne reste plus qu’à savourer.':r.steps[session.step];$('cook-progress').innerHTML=r.steps.map((_,i)=>'<i class="'+(i<=session.step?'on':'')+'"></i>').join('');$('cook-prev').disabled=session.step===0;$('cook-next').textContent=done?'Retour aux recettes':session.step===r.steps.length-1?'Terminer la recette':'Étape suivante';$('cook-done').hidden=!done;$('cook-yield').hidden=!done||!!session.marked;
if(done){$('cook-qty').value=session.portions;updateYield()}
$('cook-timer-box').hidden=done&&!session.end;$('cook-ingredients').hidden=done;$('cook-list').innerHTML=r.ingredients.map(i=>'<li>'+esc(label({...i,quantity:Math.round(i.quantity*session.portions/(r.servings||1)*1000)/1000}))+'</li>').join('');$('cook-minutes').value=session.minutes||5;tickCook();dlg.scrollTop=0}
function openCook(){if(!session)return;pauseToast();if(!dlg.open)dlg.showModal();renderCook();keepAwake()}
export function startCook(r, portions){if(!r.steps.length)return;if(session&&session.recipe.id===r.id){openCook();return}if(session&&!confirm('Remplacer la recette en cours ? Son minuteur sera arrêté.'))return;session={recipe:r,portions,step:0,minutes:5,remaining:300,end:null};persistCook();$('cook-status').textContent='';openCook()}
function closeCook(){persistCook();dlg.close()}
dlg.addEventListener('close',stopAwake);dlg.addEventListener('cancel',e=>{e.preventDefault();closeCook()});$('cook-close').addEventListener('click',closeCook);$('cook-resume').addEventListener('click',openCook);
$('cook-prev').addEventListener('click',()=>{if(session&&session.step>0){session.step--;persistCook();renderCook()}});
$('cook-next').addEventListener('click',()=>{if(!session)return;if(session.step===session.recipe.steps.length){if(session.end&&!confirm('Arrêter le minuteur et quitter ?'))return;session=null;persistCook();dlg.close();return}session.step++;persistCook();renderCook()});
function updateYield(){
  const n=Number($('cook-qty').value),ok=Number.isSafeInteger(n)&&n>0;
  $('yield-minus').disabled=!ok||n<=1;
  $('cook-done').disabled=!!session.marked||!ok;
  $('cook-done').textContent=session.marked?'Déjà enregistré':ok?'Ajouter au stock · '+n+' portion'+(n>1?'s':''):'Choisis un nombre entier positif';
}
$('cook-qty').addEventListener('input',updateYield);
for(const [id,delta] of [['yield-minus',-1],['yield-plus',1]]){
  $(id).onclick=()=>{$('cook-qty').value=Math.max(1,Math.floor(Number($('cook-qty').value))+delta);updateYield()};
}
$('cook-done').addEventListener('click',()=>{
  if(!session||session.marked)return;
  const n=Number($('cook-qty').value);
  if(!markCooked(n)){$('cook-status').textContent='Stock inchangé. Réessaie.';return}
  session.marked=true;persistCook();$('cook-yield').hidden=true;updateYield();
  $('cook-status').textContent=n+(n===1?' portion ajoutée':' portions ajoutées')+' au stock.';
});
$('cook-minutes').addEventListener('change',()=>{if(!session||session.end)return;session.minutes=Math.max(1,Math.min(180,Math.round(Number($('cook-minutes').value)||5)));session.remaining=session.minutes*60;session.expired=false;$('cook-minutes').value=session.minutes;persistCook();tickCook()});
$('cook-timer').addEventListener('click',()=>{if(!session)return;if(session.end){session.remaining=timerSeconds();session.end=null}else{session.end=Date.now()+(timerSeconds()||session.minutes*60)*1000;session.expired=false}persistCook();tickCook()});
$('cook-reset').addEventListener('click',()=>{if(!session)return;session.end=null;session.remaining=(session.minutes||5)*60;session.expired=false;persistCook();tickCook()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tickCook();keepAwake()}});setInterval(tickCook,250);updateResume();
addEventListener('mavie-refresh',e=>{
  if(e.detail.includes(cookKey)&&!dlg.open){
    const next=account.read(cookKey);
    session=next?.recipe?.steps&&Number.isInteger(next.step)?next:null;
    updateResume();
  }
});
