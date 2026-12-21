const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=require('node:fs').readFileSync(require.resolve('../index.html'),'utf8');
const source=name=>require('node:fs').readFileSync(require.resolve('../'+name+'.js'),'utf8');
const code=source('ui').split('const dlg=')[0]+source('today').replace(/^import .*$/gm,'').replace('export const','const');
const cook=source('cook').replace('export function','function');
function app(records={}){
  const nodes={},clock={date:'2027-01-03'},writes={...records};
  class Clock extends Date{constructor(...a){super(...(a.length?a:[clock.date+'T12:00:00']))}}
  function el(id){
    if(!id.startsWith('.'))assert.ok(html.includes('id="'+id+'"'),id);
    return nodes[id]??={dataset:{},style:{setProperty(){}},querySelectorAll:()=>[],
      value:'',addEventListener(k,f){this[k]=f},insertAdjacentHTML(_,s){this.innerHTML+=s},
      showModal(){this.open=true},close(){this.open=false}};
  }
  const window={scrollTo(){}};
  let consent=false;
  const account={medicationEnabled:()=>consent,setMedication:v=>{consent=v},snapshot:()=>writes,write(k,v){writes[k]=v}};
  const ctx=vm.createContext({window,account,notify(){},location:{hash:''},navigator:{clipboard:{writeText(v){clock.csv=v}}},
    document:{getElementById:el,querySelectorAll:()=>[],querySelector:s=>el('.'+s),addEventListener(){}},
    Date:Clock,addEventListener(){},setInterval(){},confirm:()=>true});
  vm.runInContext(code,ctx);
  const click=food=>el('food').click({target:{closest:()=>({dataset:{food}})}});
  return {el,click,clock,writes,markCooked:vm.runInContext('markCooked',ctx),run:s=>vm.runInContext(s,ctx)};
}
test('Stock du dimanche au mardi, cumul, correction et limite à zéro',()=>{
  const {el,click,clock,run,markCooked}=app();
  click('prep');el('qty').value='5';el('prep-form').submit({preventDefault(){}});
  assert.equal(run('stock()'),5);
  assert.match(el('meals-ring').innerHTML,/premier repas/);
  click('eat');clock.date='2027-01-04';click('eat');click('eat');
  assert.equal(run('stock()'),2);
  clock.date='2027-01-05';click('eat');click('eat');click('eat');
  assert.equal(run('stock()'),0);assert.equal(run('day(today).eaten'),2);
  click('undo');assert.equal(run('stock()'),1);
  markCooked(4);assert.equal(run('stock()'),5);
  click('correct');assert.equal(run('stock()'),4);
});
test('Plusieurs plaisirs par jour, correction et nouvelle semaine le lundi',()=>{
  const {el,click,clock,run}=app();
  click('plus');click('plus');click('plus');click('minus');
  assert.equal(el('fun-count').textContent,'2 cette semaine');
  clock.date='2027-01-04';click('plus');
  assert.equal(el('fun-count').textContent,'1 cette semaine');
  assert.match(el('meals-ring').innerHTML,/<strong>3/);
  run("period='month';renderProg()");
  assert.match(el('meals-ring').innerHTML,/<strong>3/);
  run("foodChart([today])");assert.match(el('meals-ring').innerHTML,/<strong>1/);
});
test('CSV ancien, nouveaux compteurs, graphique énergie et restauration',async()=>{
  const a=app();
  a.el('imp').value='2027-01-03;0;0;;0;1;1;good';a.el('impgo').click();
  assert.equal(a.run('stock()'),0);assert.match(a.el('en').innerHTML,/Bonne<b>1/);
  a.click('plus');a.markCooked(5);a.click('eat');
  await a.el('csv').click();
  const b=app();b.el('imp').value=a.clock.csv;b.el('impgo').click();
  assert.equal(b.run('stock()'),4);assert.equal(b.run('day(today).pleasure'),2);
  assert.match(b.el('meals-ring').innerHTML,/Maison<b>1/);
  assert.equal(app(b.writes).run('stock()'),4);
});
test('Courbe d’eau : valeurs manquantes, repère, moyenne et navigation',()=>{
  const a=app({'mavie:d2027-01-01':{waterMl:500},'mavie:d2027-01-03':{waterMl:2000}});
  const graph=a.el('wcols');
  assert.match(graph.innerHTML,/Repère 1,5 L/);
  assert.doesNotMatch(graph.innerHTML,/polyline/);
  assert.equal(a.el('wavg').textContent,'1,25 L');
  a.el('water-readout').click({target:{closest:()=>a.el('water-back')}});
  assert.match(a.el('wlab').textContent,/Non renseigné/);
  a.run("days['2027-01-02']={waterMl:750};period='14';renderProg()");
  assert.match(graph.innerHTML,/polyline/);
  assert.equal((graph.innerHTML.match(/data-day=/g)||[]).length,14);
  a.clock.date='2027-02-01';a.run("period='month';renderProg()");
  assert.match(graph.innerHTML,/Ajoute un verre/);
  assert.doesNotMatch(graph.innerHTML,/NaN|Infinity/);
});
test('La quantité choisie reste un aperçu jusqu’à la validation',()=>{
  const {el,click,run}=app();
  click('prep');
  assert.equal(el('qty').value,'1');
  el('qty-options').click({target:{dataset:{qty:'4'}}});
  el('qty-minus').onclick();
  assert.match(el('qty-preview').textContent,/0 → 3 portions/);
  assert.equal(run('stock()'),0);
  el('prep-form').submit({preventDefault(){}});
  assert.equal(run('stock()'),3);
  click('prep');
  assert.equal(el('qty').value,'1');
  el('prep-close').onclick();
  assert.equal(run('stock()'),3);
});
test('Recette prévue pour quatre, trois portions ajoutées une seule fois',()=>{
  const {el,markCooked,run}=app();
  const session={portions:4,recipe:{title:'Test',steps:[],ingredients:[]},step:0};
  const ctx=vm.createContext({$:el,session,markCooked,dlg:{addEventListener(){}},persistCook(){},tickCook(){},stopAwake(){}});
  const start=cook.indexOf('function renderCook()');
  vm.runInContext(cook.slice(start,cook.indexOf("$('cook-minutes').addEventListener",start)),ctx);
  ctx.renderCook();
  assert.equal(el('cook-qty').value,4);
  el('yield-minus').onclick();
  assert.equal(run('stock()'),0);
  el('cook-done').click();
  el('cook-done').click();
  assert.equal(run('stock()'),3);
  assert.equal(session.portions,4);
  assert.ok(el('cook-done').disabled);
});
test('Médicament désactivé au départ, activable et révocable, import et export filtrés',async()=>{
  const {el,run,clock}=app();
  assert.doesNotMatch(el('routines').innerHTML,/Médicament/);
  assert.equal(el('med-reminder').hidden,true);
  el('imp').value='2027-01-03;0;1;08:15;250;0;0;good';
  el('impgo').click();
  assert.equal(run('day(today).medicationTime'),undefined);
  el('med-choice').click();
  assert.match(el('routines').innerHTML,/Médicament/);
  el('routines').click({target:{closest:()=>({dataset:{k:'medication'}})}});
  assert.equal(run('day(today).medicationTime'),'12:00');
  el('med-choice').click();
  assert.doesNotMatch(el('routines').innerHTML,/Médicament/);
  await el('csv').click();
  assert.doesNotMatch(clock.csv,/12:00/);
});
