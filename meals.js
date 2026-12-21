import { $, esc, ic, label, dlg, notify, pauseToast, resumeToast, displayNextToast, dismissToast } from './ui.js';
import { account } from './cloud.js';
import { startCook } from './cook.js';

/* À table: stockage séparé des routines */
let state={favorites:{},selected:{},checked:{}}, catalog=[],filter='Toutes',picked=null; const opened=new Set();
try{const v=account.read('mavie-meals-v1');if(v&&v.favorites&&v.selected&&v.checked)state=v}catch{}
state.portions=state.portions||{};state.prepChecked=state.prepChecked||{};
const portions=r=>Math.min(8,Math.max(1,Number(state.portions[r.id])||r.servings||1));
const amount=(r,i)=>Math.round(i.quantity*portions(r)/(r.servings||1)*1000)/1000;
function save(){
  try{account.write('mavie-meals-v1',state);return true}
  catch{
    $('meal-status').textContent='Sauvegarde locale indisponible.';
    return false;
  }
}
const all=()=>[...new Map([...Object.values(state.favorites),...Object.values(state.selected),...catalog].map(r=>[r.id,r])).values()];
function mealPhoto(r){const url=typeof r.image==='string'&&/^https:\/\/images\.pexels\.com\//.test(r.image)?r.image:'';return '<div class="meal-photo">'+(url?'<img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="'+esc(url)+'" alt="'+esc('Photo illustrative : '+r.title)+'">':'')+'<span class="photo-fallback">'+ic('utensils',22)+' Illustration à venir</span></div>'}
$('meal-list').addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.hidden=true},true);
function shopping(){const sums=new Map();for(const r of Object.values(state.selected))for(const i of r.ingredients){const k=i.name+'|'+i.unit;const old=sums.get(k);sums.set(k,{...i,quantity:Math.round(((old?.quantity||0)+amount(r,i))*1000)/1000})}return [...sums.entries()].sort((a,b)=>a[1].name.localeCompare(b[1].name,'fr'))}
function details(r){const n=portions(r);return '<div class="recipe-portion"><button data-portion="-1" data-id="'+esc(r.id)+'" aria-label="Retirer une portion" '+(n<=1?'disabled':'')+'>−</button><b>'+n+' personne'+(n>1?'s':'')+'</b><button data-portion="1" data-id="'+esc(r.id)+'" aria-label="Ajouter une portion" '+(n>=8?'disabled':'')+'>+</button></div><b>Ingrédients</b>'+r.ingredients.map((i,k)=>'<label class="recipe-ingredient"><input type="checkbox" data-prep="'+esc(r.id)+'" data-index="'+k+'" '+(state.prepChecked[r.id]?.[k]?'checked':'')+'><span>'+esc(label({...i,quantity:amount(r,i)}))+'</span></label>').join('')+'<h3>En cuisine</h3><ol>'+r.steps.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol>'+[['Astuce',r.tip],['Alternative',r.alternative],['Conservation',r.storage]].filter(x=>x[1]).map(x=>'<div class="recipe-note"><b>'+x[0]+'</b>'+esc(x[1])+'</div>').join('')}
function render(){
document.querySelectorAll('#meal-list details').forEach(d=>{const id=d.closest('article').id.slice(7);if(d.open)opened.add(id);else opened.delete(id)});
const filters=['Toutes','Française','Italienne','Asiatique','Mexicaine','Végétarienne','Favoris','Mon menu'];
$('meal-filter').innerHTML=filters.map(f=>'<button data-filter="'+esc(f)+'" aria-pressed="'+(f===filter)+'">'+esc(f)+'</button>').join('');
const list=all().filter(r=>filter==='Toutes'?catalog.some(c=>c.id===r.id):filter==='Favoris'?!!state.favorites[r.id]:filter==='Mon menu'?!!state.selected[r.id]:catalog.some(c=>c.id===r.id)&&r.cuisine===filter);
$('meal-list').innerHTML=list.map(r=>'<article class="meal-card" id="recipe-'+esc(r.id)+'">'+mealPhoto(r)+(typeof r.imageSource==='string'&&/^https:\/\//.test(r.imageSource)?'<a class="photo-credit" href="'+esc(r.imageSource)+'" target="_blank" rel="noopener noreferrer">Photo illustrative · source</a>':'')+'<h2>'+esc(r.title)+'</h2><div class="mute">'+esc(r.cuisine)+' · '+esc(r.minutes)+' min · '+portions(r)+' pers.</div>'+(r.description?'<p class="recipe-description">'+esc(r.description)+'</p>':'')+'<div class="recipe-meta"><span><b>'+esc(r.prepMinutes??'—')+(r.prepMinutes!=null?' min':'')+'</b>Préparation</span><span><b>'+esc(r.cookMinutes??'—')+(r.cookMinutes!=null?' min':'')+'</b>Cuisson</span><span><b>'+esc(r.difficulty||'—')+'</b>Difficulté</span></div><div class="meal-actions"><button data-meal="'+esc(r.id)+'" data-action="select" aria-pressed="'+!!state.selected[r.id]+'">'+(ic(state.selected[r.id]?'check':'plus',18)+'<span>'+(state.selected[r.id]?'Dans mon menu':'Ajouter au menu')+'</span>')+'</button><button data-meal="'+esc(r.id)+'" data-action="favorite" aria-pressed="'+!!state.favorites[r.id]+'">'+(ic('heart',18)+'<span>Favori</span>')+'</button></div><button class="btn cook-start" data-cook="'+esc(r.id)+'">Débuter la recette</button><details'+(picked===r.id||opened.has(r.id)?' open':'')+'><summary>'+ic('chevron',18)+'<span>Voir la recette</span></summary>'+details(r)+'</details></article>').join('')||'<p class="mute">Aucune recette ici pour le moment.</p>';
const rows=shopping();$('meal-count').textContent=Object.keys(state.selected).length+' plat(s)';
$('meal-shopping').innerHTML=rows.map(([k,i])=>'<label class="shopping-row"><input type="checkbox" data-shop="'+esc(k)+'" '+(state.checked[k]===i.quantity?'checked':'')+'><span>'+esc(label(i))+'</span></label>').join('')||'<p class="mute">Ajoute un plat à ton menu pour préparer tes courses.</p>';
}
$('meal-filter').addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(!b)return;filter=b.dataset.filter;picked=null;render()});
$('meal-list').addEventListener('change',e=>{const b=e.target;if(!b.matches('[data-prep]'))return;const id=b.dataset.prep;state.prepChecked[id]=state.prepChecked[id]||{};state.prepChecked[id][b.dataset.index]=b.checked;save()});
$('meal-list').addEventListener('click',e=>{const p=e.target.closest('[data-portion]');if(p){const r=all().find(r=>r.id===p.dataset.id);if(!r)return;state.portions[r.id]=Math.max(1,Math.min(8,portions(r)+Number(p.dataset.portion)));delete state.prepChecked[r.id];save();render();return}const b=e.target.closest('[data-meal]');if(!b)return;const r=all().find(r=>r.id===b.dataset.meal);if(!r)return;const target=b.dataset.action==='select'?state.selected:state.favorites;const previous=target[r.id];
if(previous)delete target[r.id];else target[r.id]=r;
if(!save()){
  if(previous)target[r.id]=previous;else delete target[r.id];
  notify('Modification non enregistrée sur cet appareil.','error');
}else if(target===state.favorites){
  notify(previous?'Recette retirée des favoris':'Recette ajoutée aux favoris');
}
render()});
$('meal-shopping').addEventListener('change',e=>{const k=e.target.dataset.shop;if(!k)return;const i=shopping().find(x=>x[0]===k)?.[1];if(e.target.checked&&i)state.checked[k]=i.quantity;else delete state.checked[k];save()});
$('meal-random').addEventListener('click',()=>{const pool=catalog.filter(r=>r.id!==picked);if(!pool.length)return;picked=pool[Math.floor(Math.random()*pool.length)].id;filter='Toutes';render();$('recipe-'+picked)?.scrollIntoView({block:'start'})});
$('meal-copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(shopping().filter(([k,i])=>state.checked[k]!==i.quantity).map(([,i])=>label(i)).join('\n'));$('meal-copy-status').textContent='Liste copiée.'}catch{$('meal-copy-status').textContent='Copie indisponible.'}});
// Catalogue public : suivi local sans données de compte ni transfert cloud.
const seenKey='ma-vie-recipe-ids-v1';
let lastSeen=null, refreshing=false;
$('recipe-view').addEventListener('click',()=>{
  dismissToast();
  filter='Toutes';
  render();
  location.hash='table';
  window.scrollTo(0,0);
});
function noticeRecipes(recipes){
  if(document.hidden||dlg.open)return;
  const ids=[...new Set(recipes.map(r=>r.id))];
  if(!ids.length||ids.some(id=>!id.trim()))return;
  let previous=lastSeen;
  try{
    const stored=JSON.parse(localStorage.getItem(seenKey));
    if(Array.isArray(stored))previous=stored;
  }catch{}
  const known=new Set(previous);
  const added=ids.filter(id=>!known.has(id)).length;
  if(previous&&!added)return;
  lastSeen=[...new Set([...known,...ids])];
  try{localStorage.setItem(seenKey,JSON.stringify(lastSeen))}catch{}
  if(!previous)return;
  notify(added===1?'1 nouvelle recette disponible':added+' nouvelles recettes disponibles','recipes');
}
async function refresh(){
  if(refreshing)return;
  refreshing=true;
  try{
    const response=await fetch('recettes.json',{cache:'no-cache'});
    if(!response.ok)throw Error();
    const v=await response.json();
    if(!Array.isArray(v.recipes)||!v.recipes.every(r=>typeof r.id==='string'&&typeof r.title==='string'&&Array.isArray(r.ingredients)&&Array.isArray(r.steps)))throw Error();
    const changed=JSON.stringify(catalog)!==JSON.stringify(v.recipes);
    catalog=v.recipes;
    $('meal-status').textContent='';
    if(changed){
      for(const r of catalog){
        if(state.selected[r.id])state.selected[r.id]=r;
        if(state.favorites[r.id])state.favorites[r.id]=r;
      }
      render();
    }
    noticeRecipes(catalog);
  }catch{
    $('meal-status').textContent='Catalogue indisponible. Tes favoris et ton menu restent accessibles.';
    render();
  }finally{refreshing=false}
}
$('meal-list').addEventListener('click',e=>{const b=e.target.closest('[data-cook]');if(!b)return;const r=all().find(r=>r.id===b.dataset.cook);if(r)startCook(r,portions(r))});
addEventListener('mavie-refresh',e=>{
  if(e.detail.includes('mavie-meals-v1')){
    const next=account.read('mavie-meals-v1');
    if(next?.selected&&next.checked&&next.favorites){state=next;state.portions??={};state.prepChecked??={};render()}
  }
});

document.addEventListener('visibilitychange',()=>{
  if(document.hidden){pauseToast();return}
  if(!dlg.open){displayNextToast();resumeToast();refresh()}
});
addEventListener('online',()=>{if(!document.hidden&&!dlg.open)refresh()});
dlg.addEventListener('close',()=>{displayNextToast();resumeToast();noticeRecipes(catalog)});
render();refresh();addEventListener('hashchange',()=>{if(location.hash==='#table')refresh()});
