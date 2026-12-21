const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=require('node:fs').readFileSync(require.resolve('../index.html'),'utf8');
const meals=require('node:fs').readFileSync(require.resolve('../meals.js'),'utf8');
test('Nouveautés du catalogue et navigation',async()=>{
  const ui=require('node:fs').readFileSync(require.resolve('../ui.js'),'utf8');
  const start=ui.indexOf("const toast=$('recipe-toast')");
  const end=ui.indexOf("// Navigation et défilement",start);
  assert.ok(start>0&&end>start);
  const elements={},storage=new Map();
  function $(id){
    assert.ok(html.includes('id="'+id+'"'));
    return elements[id]??={hidden:true,dataset:{},contains:()=>false,addEventListener(k,f){this[k]=f}};
  }
  let ids=['a','b'],timer,duration,online=true;
  const ctx=vm.createContext({$,document:{hidden:false},dlg:{open:false},filter:'Favoris',
    setTimeout(fn,ms){timer=fn;duration=ms},clearTimeout(){timer=null},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},
    state:{favorites:{},selected:{}},catalog:[],location:{},window:{scrollTo(){}},
    render(){},save(){},fetch:async()=>({ok:online,json:async()=>({
      recipes:ids.map(id=>({id,title:id,steps:[],ingredients:[]}))
    })})});
  vm.runInContext(ui.slice(start,end)+"\n"+meals.slice(meals.indexOf('const seenKey='),meals.lastIndexOf("$('meal-list').addEventListener('click'")),ctx);
  const toast=$('recipe-toast');
  await ctx.refresh();
  assert.ok(toast.hidden);
  ids=['b','a'];
  await ctx.refresh();
  assert.ok(toast.hidden);
  ids=['b','c'];
  online=false;
  await ctx.refresh();
  assert.ok(toast.hidden);
  online=true;
  await ctx.refresh();
  assert.equal($('recipe-message').textContent,'1 nouvelle recette disponible');
  assert.equal(duration,8000);
  timer();
  await ctx.refresh();
  assert.ok(toast.hidden);
  ctx.dlg.open=true;
  ids=['c','d','e'];
  await ctx.refresh();
  assert.ok(toast.hidden);
  ctx.dlg.open=false;
  ctx.noticeRecipes(ctx.catalog);
  assert.equal($('recipe-message').textContent,'2 nouvelles recettes disponibles');
  ctx.notify('Sauvegarde vérifiée','success');
  ctx.notify('Conflit','error');
  assert.equal($('recipe-message').textContent,'2 nouvelles recettes disponibles');
  $('recipe-view').click();
  assert.ok($('recipe-view').hidden);
  assert.equal($('recipe-message').textContent,'Sauvegarde vérifiée');
  assert.equal(duration,3500);
  timer();
  assert.equal(toast.dataset.kind,'error');
  assert.equal($('recipe-message').textContent,'Conflit');
  $('recipe-dismiss').click();
  assert.equal(ctx.location.hash,'table');
  assert.equal(ctx.filter,'Toutes');
  assert.ok(toast.hidden);
  ids=['a','b'];
  await ctx.refresh();
  assert.ok(toast.hidden);
});

test('Favoris : ajout, retrait et stockage bloqué',()=>{
  const state={favorites:{},selected:{}},events=[];
  const list={addEventListener(type,fn){this[type]=fn}};
  const ctx=vm.createContext({state,$:()=>list,all:()=>[{id:'test'}],render(){},
    save:()=>true,notify:(...args)=>events.push(args)});
  const start=meals.indexOf("$('meal-list').addEventListener('click'");
  const end=meals.indexOf('render()});',meals.indexOf('const previous=target',start));
  assert.ok(start>0&&end>start);
  vm.runInContext(meals.slice(start,end+12),ctx);
  const click=()=>list.click({target:{closest:q=>q==='[data-meal]'?{dataset:{meal:'test',action:'favorite'}}:null}});
  click();
  assert.equal(events.pop()[0],'Recette ajoutée aux favoris');
  click();
  assert.equal(events.pop()[0],'Recette retirée des favoris');
  ctx.save=()=>false;
  click();
  assert.equal(events.pop()[1],'error');
  assert.equal(state.favorites.test,undefined);
});
