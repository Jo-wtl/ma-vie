const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const read=file=>require('node:fs').readFileSync(require.resolve('../'+file),'utf8');
const html=read('index.html');
const modules=['ui.js','cloud.js','today.js','cook.js','meals.js'];

test('CSP avant les ressources, sans script, gestionnaire ou style intégré',()=>{
  const meta=html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
  assert.ok(meta && meta.index<html.search(/<link|<script/));
  const project=read('cloud.js').match(/const URL='([^']+)'/)[1];
  assert.deepEqual(meta[1].split('; '),[
    "default-src 'self'", "script-src 'self'", "style-src 'self'",
    "connect-src 'self' "+project, "img-src 'self' https://images.pexels.com",
    "object-src 'none'", "base-uri 'none'", "form-action 'self'"
  ]);
  assert.deepEqual(html.match(/<script[^>]*>[\s\S]*?<\/script>/gi),
    ['<script type="module" src="./meals.js"></script>']);
  assert.match(html,/rel="stylesheet" href="\.\/app.css"/);
  for(const file of ['index.html',...modules]){
    assert.doesNotMatch(read(file),/<style\b|\s(?:style|on\w+)\s*=|window\.maVie|\.cssText\s*=/i,file);
  }
});

test('Installation et rechargement hors ligne sous /ma-vie/ avec cache simulé',async()=>{
  const base='https://example.org/ma-vie/';
  const key=r=>new URL(r.url||r,base).href;
  const events={},cached=new Set();
  const self={location:new URL(base),addEventListener:(k,fn)=>events[k]=fn,skipWaiting(){}};
  const caches={
    open:async()=>({addAll:async files=>files.forEach(f=>cached.add(key(f)))}),
    match:async r=>cached.has(key(r))?key(r):undefined
  };
  vm.runInNewContext(read('sw.js'),{self,caches,URL,Response,fetch:async()=>{throw Error('offline')}});
  let pending;
  events.install({waitUntil:p=>pending=p});
  await pending;
  for(const file of ['./','index.html','app.css','recettes.json','manifest.webmanifest',...modules]){
    const url=key(file);
    events.fetch({request:{url,method:'GET'},respondWith:p=>pending=p});
    assert.equal(await pending,url);
  }
  events.fetch({request:{url:base+'?start',method:'GET',mode:'navigate'},respondWith:p=>pending=p});
  assert.equal(await pending,key('index.html'));
  events.fetch({request:{url:'https://example.supabase.co/rest/v1/daily_logs',method:'GET'},
    respondWith:()=>assert.fail('Les appels cloud doivent rester hors du cache')});
  events.fetch({request:{url:base+'?code=example',method:'GET'},respondWith:()=>assert.fail('Lien privé mis en cache')});
});

test('Chargement réel des modules avec DOM simulé, quatre vues et démarrage de la cuisine',async t=>{
  const data=new Map(), listeners={}, nodes={};
  function element(id){
    return nodes[id]??={id,dataset:{},elements:[],style:{setProperty(){}},
      classList:{toggle(_,value){nodes[id].active=value}},
      addEventListener(type,fn){(listeners[id+type]??=[]).push(fn)},
      querySelectorAll:()=>[],insertAdjacentHTML(_,s){this.innerHTML+=s},
      showModal(){this.open=true}};
  }
  const views=['aujourdhui','table','progression','reglages'].map(v=>element('v-'+v));
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),length:0};
  const document={body:{classList:{remove(){}}},addEventListener(){},querySelector:element,
    querySelectorAll:q=>q==='.view'?views:[],getElementById(id){
      assert.ok(html.includes('id="'+id+'"'),id);
      return element(id);
    }};
  const catalog=JSON.parse(read('recettes.json'));
  catalog.recipes[0].title='<test>';
  const addEventListener=(type,fn)=>element('global').addEventListener(type,fn);
  const globals={document,localStorage:storage,sessionStorage:storage,location:{hash:''},
    window:{scrollY:0,scrollTo(){},addEventListener},addEventListener,navigator:{},
    setInterval(){},fetch:async path=>{
      assert.equal(path,'recettes.json');
      return {ok:true,json:async()=>catalog};
    }};
  for(const [k,value] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,k);
    Object.defineProperty(globalThis,k,{configurable:true,value});
    t.after(()=>old?Object.defineProperty(globalThis,k,old):delete globalThis[k]);
  }
  await import('../meals.js');
  await new Promise(resolve=>setImmediate(resolve));
  for(const view of views){
    globals.location.hash='#'+view.id.slice(2);
    listeners.globalhashchange.forEach(fn=>fn());
    assert.deepEqual(views.filter(v=>v.active),[view]);
  }
  assert.match(element('meal-list').innerHTML,/&#60;test&#62;/);
  for(const click of listeners['meal-listclick']){
    click({target:{closest:q=>q==='[data-cook]'?{dataset:{cook:catalog.recipes[0].id}}:null}});
  }
  assert.equal(element('cook-dialog').open,true);
  assert.match(element('cook-recipe').textContent,/^<test>/);
});
