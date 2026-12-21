const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(require.resolve('../cloud.js'),'utf8')
  .replace(/^import .*$/m,'').replace('export const account','const account')+'\naccount;';
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
const day='mavie:d2026-01-01';
const key='ma-vie.auth.v1';
class Store extends Map{
  get length(){return this.size}
  key(i){return [...this.keys()][i]}
  getItem(k){return this.get(k)??null}
  setItem(k,v){this.set(k,v)}
  removeItem(k){this.delete(k)}
}
function server(){
  const rows=new Map(),calls=[];
  async function fetch(url,options){
    calls.push(options.method);
    const {pathname,searchParams:q}=new URL(url);
    const body=options.body&&JSON.parse(options.body);
    const ok=value=>({ok:true,text:async()=>JSON.stringify(value)});
    if(pathname.endsWith('/token')){
      const id=body.email||body.refresh_token;
      return ok({user:{id},access_token:id,refresh_token:id,expires_in:3600});
    }
    if(pathname.endsWith('/logout'))return ok({});
    const id=options.headers.Authorization.slice(7);
    const table=pathname.split('/').pop();
    const prefix=id+'/'+table+'/';
    if(options.method==='POST'){
      assert.equal(body.user_id,id);
      const k=prefix+(body.log_date||'');
      assert.ok(!rows.has(k));
      rows.set(k,{...body,updated_at:'2026-01-01T00:00:00Z'});
      return ok([rows.get(k)]);
    }
    assert.equal(q.get('user_id'),'eq.'+id);
    if(options.method==='PATCH'){
      const k=prefix+(q.get('log_date')?.slice(3)||'');
      const row=rows.get(k);
      if(q.get('updated_at')!=='eq.'+row.updated_at)return ok([]);
      Object.assign(row,body);
      return ok([row]);
    }
    let list=[...rows].filter(([k])=>k.startsWith(prefix)).map(([,row])=>row);
    if(q.has('or')){
      assert.equal(q.get('or'),'(data->>medication.is.null,data->>medication.eq.false)');
      assert.equal(q.get('data->>medicationTime'),'is.null');
      list=list.filter(row=>!row.data.medication&&row.data.medicationTime==null);
    }
    if(q.get('select')==='user_id,log_date,updated_at'){
      list=list.map(({user_id,log_date,updated_at})=>({user_id,log_date,updated_at}));
    }
    return ok(list);
  }
  return {rows,fetch,calls};
}
function device(db){
  const localStorage=new Store(),sessionStorage=new Store();
  function open(confirm=()=>true,search=""){
    const nodes={},timers=new Map(),events={};
    const $=id=>{
      assert.ok(html.includes('id="'+id+'"'),id);
      return nodes[id]??={value:'',elements:[],focus(){},reportValidity(){return !!this.value},reset(){},dataset:{},addEventListener(k,fn){this[k]=fn}};
    };
    const navigator={onLine:true};
    const window={addEventListener:(k,fn)=>events[k]=fn,dispatchEvent(){},
      URL:{createObjectURL(blob){window.exported=blob;return 'blob:test'}}};
    const account=vm.runInNewContext(code,{$,notify(){},document:{body:{},getElementById:$,addEventListener(){},createElement:()=>({click(){}})},
      navigator,window,localStorage,sessionStorage,fetch:db.fetch,crypto,Blob,AbortController,
      URLSearchParams,TextEncoder,btoa,history:{replaceState(a,b,path){window.path=path}},
      location:{origin:'https://example.org',pathname:'/ma-vie/',search,reload(){}},CustomEvent:class{},confirm,TypeError,
      setTimeout(fn,ms){timers.set(fn,ms);return fn},clearTimeout(fn){timers.delete(fn)}});
    return {$,navigator,events,window,account,
      async tick(){
        for(const [fn,ms] of [...timers])if(ms<15000){timers.delete(fn);await fn()}
      },
      async login(id,remember=false){
        $('cloud-remember').checked=remember;
        $('cloud-email').value=id;
        await $('cloud-login').submit({preventDefault(){}});
        return open();
      },
      auto(){ $('cloud-auto').checked=true;$('cloud-auto').change() }
    };
  }
  return {open,localStorage,sessionStorage};
}
test('Isolation locale, session persistante facultative et export privé',async()=>{
  const db=server(),d=device(db),guest=d.open();
  guest.account.write(day,{waterMl:250});
  const a=await guest.login('alice',true);
  assert.equal(a.account.read(day),null);
  a.account.write('mavie:settings',{firstName:'Alice'});
  assert.equal(d.open().account.read('mavie:settings').firstName,'Alice');
  await a.$('cloud-export').click();
  const data=JSON.parse(await a.window.exported.text()).data;
  assert.deepEqual(data,{'mavie:settings':{firstName:'Alice'}});
  assert.equal(db.calls.length,1);
  a.$('cloud-logout').click();
  assert.throws(()=>a.account.write(day,{}));
  assert.equal(d.open().account.read(day).waterMl,250);
  const b=await d.open().login('bob');
  assert.equal(d.localStorage.getItem(key),null);
  assert.equal(b.account.read('mavie:settings'),null);
  assert.equal(b.account.read(day),null);
  d.sessionStorage.clear();
  assert.equal(d.open().account.connected,false);
});
test('Sauvegarde manuelle, quatre tables et restauration sur un autre appareil',async()=>{
  const db=server(),a=await device(db).open().login('alice');
  const data={[day]:{waterMl:250},'mavie:settings':{firstName:'Alice'},'mavie-meals-v1':{favorites:{}},'mavie-cooking-v1':{step:2}};
  for(const [k,v] of Object.entries(data))a.account.write(k,v);
  await a.$('cloud-upload').click();
  assert.equal(db.rows.size,4);
  assert.match(a.$('cloud-status').textContent,/vérifiée/);
  const b=await device(db).open().login('alice');
  await b.$('cloud-download').click();
  assert.deepEqual(JSON.parse(JSON.stringify(b.account.snapshot())),data);
});
test('Synchronisation, file hors ligne durable et conflit entre deux appareils',async()=>{
  const db=server(),d=device(db);
  let a=await d.open().login('alice',true);
  a.auto();a.account.write(day,{waterMl:250});await a.tick();
  const b=await device(db).open().login('alice');
  b.auto();await b.tick();
  assert.equal(b.account.read(day).waterMl,250);
  a.navigator.onLine=false;
  a.account.write(day,{waterMl:500});
  await a.tick();
  assert.equal([...db.rows.values()][0].data.waterMl,250);
  a=d.open();a.events.online();await a.tick();
  assert.equal([...db.rows.values()][0].data.waterMl,500);
  b.account.write(day,{waterMl:750});await b.tick();
  assert.equal(b.$('cloud-conflict').hidden,false);
  assert.equal([...db.rows.values()][0].data.waterMl,500);
  assert.equal(b.account.read(day).waterMl,750);
  b.$('use-cloud').click();
  assert.equal(b.account.read(day).waterMl,500);
});
test('Renouvellement de session et protection contre les réponses intercomptes',async()=>{
  const db=server(),d=device(db);
  const a=await d.open().login('alice',true);
  const current=JSON.parse(d.localStorage.getItem(key));
  d.localStorage.setItem(key,JSON.stringify({...current,expires:0}));
  db.rows.set('alice/daily_logs/2026-01-01',{user_id:'bob',log_date:'2026-01-01',data:{waterMl:250},updated_at:'2026-01-01T00:00:00Z'});
  await a.$('cloud-download').click();
  assert.ok(JSON.parse(d.localStorage.getItem(key)).expires>Date.now());
  assert.equal(a.account.read(day),null);
  assert.match(a.$('cloud-status').textContent,/Format cloud/);
});
test('Une écriture concurrente entre lecture et PATCH ne peut pas être écrasée',async()=>{
  const db=server(),d=device(db);
  const a=await d.open().login('alice',true);
  a.account.write(day,{waterMl:250});
  await a.$('cloud-upload').click();
  const original=db.fetch;
  db.fetch=(url,options)=>{
    if(options.method==='PATCH'){
      const row=[...db.rows.values()][0];
      row.updated_at='2026-01-01T00:05:00Z';
      row.data={waterMl:750};
    }
    return original(url,options);
  };
  const b=d.open();
  b.account.write(day,{waterMl:500});
  await b.$('cloud-upload').click();
  assert.equal([...db.rows.values()][0].data.waterMl,750);
  assert.equal(b.account.read(day).waterMl,500);
  assert.match(b.$('cloud-status').textContent,/non confirmée/);
  await b.$('cloud-download').click();
  assert.equal(b.$('cloud-conflict').hidden,false);
});
test('Dashboard : heure par profil et dernière réussite conservée hors ligne',async()=>{
  const d=device(server()),guest=d.open();
  assert.equal(guest.$('sync-link').hidden,true);
  const a=await guest.login('alice',true);
  a.auto();await a.tick();
  const summary=a.$('sync-summary'),last=summary.textContent;
  assert.match(last,/Dernière synchro à \d\d:\d\d/);
  assert.equal(d.open().$('sync-summary').textContent,last);
  a.navigator.onLine=false;a.events.offline();
  a.account.write(day,{waterMl:500});
  assert.equal(summary.textContent,'Hors ligne · '+last);
  a.$('cloud-logout').click();
  const b=await d.open().login('bob');
  assert.equal(b.$('sync-summary').textContent,'Mode manuel');
});
test('Deux profils, quatre tables et restauration indépendante dans les deux sens',async()=>{
  const db=server(), shared=device(db);
  const records=['alice','bob'].map((name,i)=>({[day]:{waterMl:250*(i+1)},'mavie:settings':{firstName:name},'mavie-meals-v1':{favorites:{[name]:{id:name}}},'mavie-cooking-v1':{step:i+1}}));
  for (const data of records){
    const c=await shared.open().login(data['mavie:settings'].firstName);
    assert.deepEqual(JSON.parse(JSON.stringify(c.account.snapshot())),{});
    for(const [k,v] of Object.entries(data))c.account.write(k,v);
    await c.$('cloud-upload').click();
    await c.$('cloud-logout').click();
  }
  assert.equal(db.rows.size,8);
  for (const data of records.reverse()){
    const c=await device(db).open().login(data['mavie:settings'].firstName);
    await c.$('cloud-download').click();
    assert.deepEqual(JSON.parse(JSON.stringify(c.account.snapshot())),data);
  }
});
test('Le PATCH suivant utilise la date du serveur même avec des microsecondes',async()=>{
  const db=server(),fetch=db.fetch;
  let n=0;
  db.fetch=async(url,options)=>{
    const res=await fetch(url,options);
    if(options.method==='PATCH'){
      const rows=JSON.parse(await res.text());
      if(rows.length){
        rows[0].updated_at='2026-01-01T00:00:00.00000'+(++n)+'+00:00';
        db.rows.set('alice/daily_logs/2026-01-01',rows[0]);
        return {ok:true,text:async()=>JSON.stringify(rows)};
      }
    }
    return res;
  };
  const a=await device(db).open().login('alice');
  for(const waterMl of [250,500,750]){
    a.account.write(day,{waterMl});
    await a.$('cloud-upload').click();
  }
  assert.equal(n,2);
  assert.equal(db.rows.get('alice/daily_logs/2026-01-01').data.waterMl,750);
});
test('Effacement facultatif hors ligne, limité au compte, avec annulation et onglet ouvert',async()=>{
  const db=server(),d=device(db);
  d.open().account.write(day,{waterMl:250});
  const b=await d.open().login('bob');
  b.account.write(day,{waterMl:500});
  b.$('cloud-logout').click();
  const a=await d.open().login('alice',true);
  a.account.write(day,{waterMl:750});
  await a.$('cloud-upload').click();
  a.auto();
  a.account.write('mavie-meals-v1',{favorites:{}});
  a.account.write('mavie:settings',{firstName:'Alice'});
  a.account.write('mavie-cooking-v1',{step:1});
  let message;
  const cancel=d.open(text=>{message=text;return false});
  cancel.$('cloud-erase').checked=true;
  cancel.$('cloud-logout').click();
  assert.match(message,/non synchronisées/);
  assert.equal(d.open().account.read(day).waterMl,750);
  const old=d.open();
  a.navigator.onLine=false;
  a.$('cloud-erase').checked=true;
  a.$('cloud-logout').click();
  assert.throws(()=>old.account.write(day,{}));
  assert.equal(d.open().account.read(day).waterMl,250);
  assert.equal([...d.localStorage.keys()].some(k=>k.startsWith('ma-vie.profile.alice.')),false);
  assert.equal(db.rows.size,1);
  const restored=await d.open().login('alice');
  assert.equal(restored.account.read(day),null);
  await restored.$('cloud-download').click();
  assert.equal(restored.account.read(day).waterMl,750);
  restored.$('cloud-logout').click();
  assert.equal((await d.open().login('bob')).account.read(day).waterMl,500);
});
test('Lien de récupération PKCE, confirmation et session éphémère séparée',async()=>{
  const requests=[];
  const db={async fetch(url,options){
    requests.push({url:new URL(url),...options,body:options.body&&JSON.parse(options.body)});
    const result=url.includes('grant_type=pkce')?{access_token:'temporary',refresh_token:'unused'}:{};
    return {ok:true,text:async()=>JSON.stringify(result)};
  }};
  const d=device(db),guest=d.open();
  guest.$('cloud-email').value='test@example.org';
  await guest.$('cloud-forgot').click();
  assert.equal(requests[0].url.searchParams.get('redirect_to'),'https://example.org/ma-vie/');
  assert.equal(requests[0].body.code_challenge_method,'s256');
  const callback=d.open(undefined,'?code=example');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(callback.window.path,'/ma-vie/#reglages');
  assert.equal(requests[1].body.auth_code,'example');
  const hash=require('node:crypto').createHash('sha256').update(requests[1].body.code_verifier).digest('base64url');
  assert.equal(requests[0].body.code_challenge,hash);
  assert.equal(callback.$('cloud-reset').hidden,false);
  callback.$('reset-password').value='fictif-test';
  const submit=()=>callback.$('cloud-reset').submit({preventDefault(){}});
  await submit();
  assert.equal(requests.length,2);
  callback.$('reset-confirm').value='fictif-test';
  await submit();
  assert.equal(requests[2].method,'PUT');
  assert.equal(requests[2].headers.Authorization,'Bearer temporary');
  assert.equal(requests[3].url.pathname,'/auth/v1/logout');
  assert.equal(callback.$('cloud-reset').hidden,true);
  assert.equal(d.localStorage.size+d.sessionStorage.size,0);
});
test('Un lien sans demande locale ne connecte personne',()=>{
  const db=server(),d=device(db);
  const a=d.open(undefined,'?code=autre');
  assert.equal(a.account.connected,false);
  assert.equal(db.calls.length,0);
  assert.match(a.$('cloud-status').textContent,/Lien inutilisable/);
});
test('Accord par profil, anciennes prises masquées, retrait et synchro partielle',async()=>{
  const db=server(),d=device(db);
  const a=await d.open().login('alice');
  assert.equal(a.account.medicationEnabled(),false);
  a.account.write(day,{waterMl:250,medication:true,medicationTime:'08:15'});
  assert.equal(a.account.read(day).medication,undefined);
  a.account.setMedication(true);
  a.account.write(day,{waterMl:250,medication:true,medicationTime:'08:15'});
  await a.$('cloud-upload').click();
  assert.equal(d.open().account.medicationEnabled(),true);
  a.account.setMedication(false);
  assert.equal(a.account.snapshot()[day].medicationTime,undefined);
  a.account.write(day,{waterMl:500});
  a.account.write('mavie:d2026-01-02',{waterMl:250});
  await a.$('cloud-upload').click();
  assert.equal(db.rows.size,2);
  assert.equal(db.calls.includes('PATCH'),false);
  assert.match(a.$('cloud-status').textContent,/partielle/);
  const second=await device(db).open().login('alice');
  await second.$('cloud-download').click();
  assert.equal(second.account.read(day),null);
  a.account.setMedication(true);
  assert.equal(a.account.read(day).medicationTime,'08:15');
  a.$('cloud-logout').click();
  assert.equal((await d.open().login('bob')).account.medicationEnabled(),false);
});
test('Compte conservé en cas de refus et profil effacé seulement après réponse positive',async()=>{
  const db=server(),d=device(db);
  const a=await d.open().login('alice');
  a.account.setMedication(true);
  a.account.write(day,{waterMl:250});
  let allowed=false;
  db.fetch=async (url,options)=>{
    assert.match(url,/functions\/v1\/delete-account$/);
    assert.equal(options.headers.Authorization,'Bearer alice');
    assert.equal(JSON.parse(options.body).user_id,undefined);
    return {ok:allowed,status:allowed?200:403,text:async()=>JSON.stringify({deleted:allowed})};
  };
  const page=d.open();
  const submit=()=>{
    page.$('delete-password').value='fictif';
    return page.$('delete-form').submit({preventDefault(){}});
  };
  await submit();
  assert.equal(page.$('delete-password').value,'');
  assert.equal(d.open().account.read(day).waterMl,250);
  allowed=true;
  await submit();
  assert.equal(d.open().account.connected,false);
  assert.equal([...d.localStorage.keys()].some(k=>k.startsWith('ma-vie.profile.alice.')),false);
});
