import { $, notify } from './ui.js';
const URL='https://bsytqcwylyxkmginvvju.supabase.co';
const KEY='sb_publishable_m43DXbmL2OJ8PW5KWucNgg_l0f5HtES';
const tables=['daily_logs','user_settings','meal_state','cooking_sessions'];
const storageKeys=['mavie:settings','mavie-meals-v1','mavie-cooking-v1'];
const validKey=k=>storageKeys.includes(k)||/^mavie:d\d{4}-\d{2}-\d{2}$/.test(k);
function canonical(v){if(v===null||typeof v!=='object')return JSON.stringify(v);if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}'}
const authKey='ma-vie.auth.v1';
const readJSON=(storage,key)=>JSON.parse(storage.getItem(key)||'null');
const authStore=sessionStorage.getItem(authKey)?sessionStorage:localStorage;
const auth=()=>readJSON(authStore,authKey);
// Une autre fenêtre peut avoir une session temporaire du même profil.
const epochKey=id=>'ma-vie.logout.'+id;
const generation=id=>localStorage.getItem(epochKey(id))||'';
function stale(session){
  return session?.id && (session.generation||'')!==generation(session.id);
}
if(stale(auth()))authStore.removeItem(authKey);
const initial=auth();
const uid=initial?.id;
const prefix=uid?'ma-vie.profile.'+uid+'.':'';
const autoKey=prefix+'auto';
const automatic=()=>!!uid&&localStorage.getItem(autoKey)==='1';
const active=()=>auth()?.id===uid&&auth()?.login===initial?.login&&!stale(initial);
const closed={closed:true};
const entry=k=>readJSON(localStorage,prefix+k);
const isObject=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const equal=(a,b)=>canonical(a)===canonical(b);
const tableFor=k=>k.startsWith('mavie:d')?tables[0]:tables[storageKeys.indexOf(k)+1];
let busy=false,timer,again=false,blocked=null,retry=3000;
const lastKey=prefix+'lastSync';
let syncError=false;
function dashboardSync(){
  const link=$('sync-link');
  link.hidden=!uid;
  if(!uid)return;
  const last=new Date(Number(localStorage.getItem(lastKey)));
  const time=last.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
  const date=last.toDateString()===new Date().toDateString()?'':'le '+last.toLocaleDateString('fr-FR')+' ';
  const label=last.getTime()?'Dernière synchro '+date+'à '+time:'';
  const notice=blocked?'Conflit à résoudre':navigator.onLine===false?'Hors ligne':syncError?'Échec de synchro':
    keys().some(k=>entry(k)?.dirty)?'En attente':!automatic()?'Mode manuel':'';
  link.dataset.state=notice?'attention':'ok';
  $('sync-summary').textContent=[notice,label].filter(Boolean).join(' · ')||'Première synchro en attente';
}
function status(text,state='',toast=false){
  dashboardSync();
  $('cloud-status').textContent=text;
  $('cloud-status').dataset.state=state;
  if(toast)notify(text,state==='ok'?'success':'error');
}
// Consentement indépendant du profil synchronisé. Un ancien réglage ne vaut pas accord.
const consentKey=prefix+'ma-vie.medication.v1';
function medicationEnabled(){
  const choice=readJSON(localStorage,consentKey);
  return choice?.version===1&&choice.enabled===true;
}
function setMedication(enabled){
  if(!active()||busy)throw Error('Profil indisponible.');
  localStorage.setItem(consentKey,JSON.stringify({version:1,enabled,changedAt:Date.now()}));
  resetConflict();
  schedule();
}
function withoutMedication(data){
  if(!data)return data;
  const copy={...data};
  delete copy.medication;
  delete copy.medicationTime;
  return copy;
}
function read(k){
  if(!validKey(k))throw Error('Clé inconnue.');
  const value=entry(k);
  const data=uid?value?.data??null:value;
  return k.startsWith('mavie:d')&&!medicationEnabled()?withoutMedication(data):data;
}
function keys(){
  const result=[];
  for(let i=0;i<localStorage.length;i++){
    const name=localStorage.key(i);
    if(name?.startsWith(prefix)&&validKey(name.slice(prefix.length)))result.push(name.slice(prefix.length));
  }
  return result;
}
function snapshot(){
  const data={};
  for(const k of keys()){const v=read(k);if(v)data[k]=v}
  return data;
}
function write(k,value){
  if(!validKey(k)||!active())throw Error('Session modifiée.');
  if(k.startsWith('mavie:d')&&!medicationEnabled()&&value){
    value=withoutMedication(value);
    const previous=uid?entry(k)?.data:entry(k);
    for(const field of ['medication','medicationTime']){
      if(Object.hasOwn(previous||{},field))value[field]=previous[field];
    }
  }
  if(!uid){
    if(value===null)localStorage.removeItem(k);
    else localStorage.setItem(k,JSON.stringify(value));
    return;
  }
  const old=entry(k);
  const data=value??closed;
  if(equal(old?.data,data))return;
  localStorage.setItem(prefix+k,JSON.stringify({data,base:old?.base??null,dirty:true}));
  if(!blocked)status(automatic()?'Modifications en attente…':'Modifications locales à sauvegarder.');
  schedule(900);
}
export const account={connected:!!uid,read,write,snapshot,medicationEnabled,setMedication};
function refreshView(changes){
  if(changes.length)window.dispatchEvent(new CustomEvent('mavie-refresh',{detail:changes}));
}
function updateUI(){
  $('cloud-login').hidden=!!uid||!!recoveryToken;
  $('cloud-controls').hidden=!uid;
  $('cloud-user').textContent=uid?'Compte connecté · '+(authStore===localStorage?'appareil personnel':'session temporaire'):'';
  $('cloud-auto').checked=automatic();
  $('delete-cancel').disabled=busy;
  $('cloud-logout').disabled=busy;
  $('med-choice').disabled=busy;
  for(const id of ['cloud-upload','cloud-download','use-cloud','use-local','cloud-auto'])$(id).disabled=busy;
  for(const id of ['cloud-login','cloud-reset','delete-form']){
    for(const el of $(id).elements)el.disabled=busy;
  }
}
async function request(path,{method='GET',body,token}={}){
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),15000);
  try{
    const headers={apikey:KEY};
    if(token)headers.Authorization='Bearer '+token;
    if(body!==undefined)headers['Content-Type']='application/json';
    if(path.startsWith('/rest/')&&method!=='GET')headers.Prefer='return=representation';
    const response=await fetch(URL+path,{method,headers,body:JSON.stringify(body),signal:controller.signal,
      cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
    if(!response.ok)throw Object.assign(Error('Requête refusée ('+response.status+').'),{
      code:response.status,expired:path.includes('grant_type=refresh_token')&&[400,401,403].includes(response.status)
    });
    const text=await response.text();
    return text?JSON.parse(text):null;
  }finally{clearTimeout(timeout)}
}
function credentials(result,login){
  if(!result?.user?.id||!result.access_token||!result.refresh_token||!(result.expires_in>0))
    throw Error('Connexion non valide.');
  return {login,generation:generation(result.user.id),id:result.user.id,access:result.access_token,refresh:result.refresh_token,expires:Date.now()+result.expires_in*1000};
}
async function token(){
  if(!uid||!active())throw Error('Session terminée.');
  const current=auth();
  if(current.expires>Date.now()+60000)return current.access;
  const result=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:current.refresh}});
  const next=credentials(result,current.login);
  if(!active()||next.id!==uid)throw Error('Session modifiée.');
  authStore.setItem(authKey,JSON.stringify(next));
  return next.access;
}
const encode=encodeURIComponent;
const owner='user_id=eq.'+encode(uid);
function checkRow(table,row){
  const k=table===tables[0]?'mavie:d'+row.log_date:storageKeys[tables.indexOf(table)-1];
  if(!row||row.user_id!==uid||!validKey(k)||!isObject(row.data)||!row.updated_at)
    throw Error('Format cloud inattendu. Vérifie les colonnes data et updated_at.');
  return k;
}
async function remote(){
  const rows=new Map();
  for(const table of tables){
    const order=table===tables[0]?'log_date':'user_id';
    // Sans accord, récupérer les journées ordinaires puis seulement les dates
    // et versions des autres lignes. Aucun horaire de prise dans la réponse.
    const limited=table==='daily_logs'&&!medicationEnabled();
    const filter='&or=(data->>medication.is.null,data->>medication.eq.false)&data->>medicationTime=is.null';
    const queries=limited?['*'+filter,'user_id,log_date,updated_at']:['*'];
    for(const select of queries){
      const metadata=!select.startsWith('*');
      for(let offset=0;;){
        const batch=await request('/rest/v1/'+table+'?select='+select+'&'+owner+'&order='+order+'&limit=500&offset='+offset,{token:await token()});
        if(!Array.isArray(batch))throw Error('Réponse cloud inattendue.');
        for(const row of batch){
          const k=checkRow(table,metadata?{...row,data:{}}:row);
          if(metadata){
            if(!rows.has(k))rows.set(k,{withheld:true,updated_at:row.updated_at});
            continue;
          }
          if(rows.has(k))throw Error('Doublon dans la sauvegarde.');
          rows.set(k,row);
        }
        if(batch.length<500)break;
        offset+=batch.length;
      }
    }
  }
  return rows;
}
async function push(k,item){
  const table=tableFor(k),daily=table===tables[0];
  const date=daily?k.slice(7):null;
  const where=owner+(daily?'&log_date=eq.'+date:'');
  const stamp=new Date(Math.max(Date.now(),Date.parse(item.base||'1970-01-01')+1)).toISOString();
  const access=await token();
  if(!active()||(daily&&!medicationEnabled()&&(item.data.medication||item.data.medicationTime)))throw Error('Profil ou accord modifié.');
  const result=await request('/rest/v1/'+table+(item.base?'?'+where+'&updated_at=eq.'+encode(item.base):''),{
    method:item.base?'PATCH':'POST',token:access,
    body:item.base?{data:item.data,updated_at:stamp}:{user_id:uid,...(daily?{log_date:date}:{}),data:item.data}
  });
  if(!Array.isArray(result)||result.length!==1||checkRow(table,result[0])!==k||!equal(result[0].data,item.data))
    throw Error('Écriture non confirmée. Relance la synchronisation.');
  if(!active())return;
  // Une modification survenue pendant la requête reste en attente.
  const latest=entry(k);
  if(latest&&latest.base===item.base)localStorage.setItem(prefix+k,JSON.stringify({
    data:latest.data,base:result[0].updated_at,dirty:!equal(latest.data,item.data)
  }));
}
function conflict(k,row){
  if(blocked)return;
  blocked={k,row,local:entry(k)};
  const label=({'mavie:settings':'Réglages et prénom','mavie-meals-v1':'Menus et favoris','mavie-cooking-v1':'Cuisine en cours'})[k]||'Journée du '+k.slice(7);
  $('conflict-label').textContent=label+' · Deux versions différentes. Exporte ta copie avant de choisir.';
  $('cloud-conflict').hidden=false;
}
function resetConflict(){blocked=null;$('cloud-conflict').hidden=true}
async function sync(mode,onlyKey){
  try{await syncRecords(mode,onlyKey)}
  catch(e){syncError=true;throw e}
}
async function syncRecords(mode,onlyKey){
  if(!active()||!uid||(mode==='auto'&&!automatic()))return;
  if(navigator.onLine===false)throw new TypeError('offline');
  status('Synchronisation…');
  const rows=await remote();
  if(!active())return;
  const changed=[];
  let sent=0,held=false;
  resetConflict();
  try{
    for(const k of new Set([...keys(),...rows.keys()])){
      if(!active())return;
      const item=entry(k),row=rows.get(k);
      // Une journée est un seul JSON. Ne pas écraser une ancienne prise en envoyant une copie expurgée.
      if(row?.withheld){held=true;continue}
      if(k.startsWith('mavie:d')&&!medicationEnabled()&&
         [item?.data,row?.data].some(v=>v?.medication||v?.medicationTime)){
        if(item?.dirty||row?.updated_at!==item?.base)held=true;
        continue;
      }
      if(row&&item&&equal(row.data,item.data)){
        if(item.dirty||item.base!==row.updated_at)localStorage.setItem(prefix+k,JSON.stringify({data:item.data,base:row.updated_at,dirty:false}));
        continue;
      }
      if(k==='mavie-cooking-v1'&&$('cook-dialog').open&&!item?.dirty)continue;
      if(item?.dirty){
        if((row?.updated_at??null)!==item.base){conflict(k,row);continue}
        if(mode!=='download'&&(!onlyKey||k===onlyKey)){await push(k,item);sent++}
      }else if(row&&mode!=='upload'){
        localStorage.setItem(prefix+k,JSON.stringify({data:row.data,base:row.updated_at,dirty:false}));
        changed.push(k);
      }
    }
  }finally{if(active())refreshView(changed)}
  if(!active())return;
  retry=3000;
  if(blocked){status('Conflit à résoudre dans les réglages.','error',true);return}
  if(held){status('Synchro partielle. Les journées avec des prises restent en attente car le suivi est désactivé.');return}
  if(keys().some(k=>entry(k)?.dirty)){status('Modifications locales en attente.');return}
  syncError=false;
  localStorage.setItem(lastKey,String(Date.now()));
  const msg=mode==='upload'?(sent?'Sauvegarde vérifiée.':'Déjà sauvegardé.')
    :mode==='download'?(changed.length?'Données récupérées.':'Aucune nouvelle donnée à récupérer.')
    :'Synchronisé à '+new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
  status(msg,'ok',mode!=='auto');
}
function schedule(delay=0){
  clearTimeout(timer);
  if(!automatic()||!active())return;
  if(navigator.onLine===false){status('Hors ligne · reprise à la reconnexion.');return}
  timer=setTimeout(()=>{if(automatic())return run(()=>sync('auto'))},delay);
}
function lock(fn){return navigator.locks?navigator.locks.request('mavie-cloud',fn):fn()}
async function run(fn){
  if(busy){again=true;return}
  busy=true;updateUI();
  try{await lock(fn)}
  catch(e){
    if(!active())return;
    if(e instanceof TypeError||e.name==='AbortError'||e.code>=500||e.code===429){
      status('Connexion indisponible. Données locales conservées.','error',retry===3000);
      if(uid&&automatic()){schedule(retry);retry=Math.min(120000,retry*2)}
    }else if(uid&&e.expired){
      authStore.removeItem(authKey);
      location.reload();
    }else status(e instanceof SyntaxError?'Données illisibles.':e.message,'error',true);
  }finally{
    busy=false;updateUI();
    if(again){again=false;schedule(900)}
  }
}
// Le lien revient avec un code à usage unique. La session de récupération
// ne devient jamais la session de l'application.
const recoveryKey='ma-vie.recovery.v1';
let recoveryToken='';
const base64url=bytes=>btoa(String.fromCharCode(...bytes))
  .replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
$('cloud-forgot').addEventListener('click',()=>{
  const input=$('cloud-email');
  if(uid||!active()||!input.reportValidity())return;
  const email=input.value.trim();
  $('cloud-password').value='';
  return run(async()=>{
    const verifier=base64url(crypto.getRandomValues(new Uint8Array(32)));
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
    const redirect=location.origin+location.pathname;
    localStorage.setItem(recoveryKey,JSON.stringify({verifier,created:Date.now()}));
    try{
      await request('/auth/v1/recover?redirect_to='+encode(redirect),{
        method:'POST',body:{email,code_challenge:base64url(new Uint8Array(digest)),code_challenge_method:'s256'}
      });
    }catch(error){
      localStorage.removeItem(recoveryKey);
      if(error.code===429)throw Error('Patiente avant de demander un autre lien.');
      throw Error('Envoi impossible. Vérifie ta connexion et réessaie.');
    }
    status('Si un compte correspond à cette adresse, tu recevras un lien. Ouvre-le dans ce même navigateur.','ok');
  });
});
function closeRecovery(){
  const token=recoveryToken;
  recoveryToken='';
  $('cloud-reset').reset();
  $('cloud-reset').hidden=true;
  $('cloud-login').hidden=!!uid;
  if(token)request('/auth/v1/logout?scope=local',{method:'POST',token}).catch(()=>{});
}
function resumeRecovery(){
  const params=new URLSearchParams(location.search);
  const code=params.get('code');
  const failed=params.has('error')||/^#error=/.test(location.hash);
  let pending;
  try{pending=readJSON(localStorage,recoveryKey)}catch{return}
  if(pending&&Date.now()-pending.created>3600000){
    localStorage.removeItem(recoveryKey);
    pending=null;
  }
  if(!code&&!failed)return;
  history.replaceState(null,'',location.pathname+'#reglages');
  if(uid||!pending?.verifier||failed){
    status('Lien inutilisable. Demande un nouveau lien depuis le navigateur où tu ouvriras ton e-mail, en étant déconnecté.','error',true);
    return;
  }
  return run(async()=>{
    status('Vérification du lien…');
    try{
      const data=await request('/auth/v1/token?grant_type=pkce',{
        method:'POST',body:{auth_code:code,code_verifier:pending.verifier}
      });
      if(!data?.access_token||!active())throw Error();
      localStorage.removeItem(recoveryKey);
      recoveryToken=data.access_token;
      $('cloud-login').hidden=true;
      $('cloud-reset').hidden=false;
      $('reset-password').focus();
      status('Choisis ton nouveau mot de passe.');
    }catch{
      status('Impossible de vérifier le lien. Vérifie ta connexion ou demande un nouveau lien.','error',true);
    }
  });
}
$('reset-cancel').addEventListener('click',()=>{
  if(!busy){closeRecovery();status('Modification annulée.')}
});
$('cloud-reset').addEventListener('submit',e=>{
  e.preventDefault();
  if(!recoveryToken||uid||!active()||busy)return;
  const password=$('reset-password').value;
  if(!password||password!==$('reset-confirm').value){
    status('Les deux mots de passe doivent être identiques.','error',true);
    return;
  }
  return run(async()=>{
    try{
      await request('/auth/v1/user',{method:'PUT',token:recoveryToken,body:{password}});
    }catch(error){
      if([401,403].includes(error.code)){
        closeRecovery();
        status('Lien expiré. Demande un nouveau lien.','error',true);
      }else status('Modification non confirmée. Vérifie ta connexion et choisis un mot de passe différent et suffisamment long.','error',true);
      return;
    }
    closeRecovery();
    status('Mot de passe modifié. Connecte-toi avec ton nouveau mot de passe.','ok',true);
  });
});

$('cloud-login').addEventListener('submit',e=>{
  e.preventDefault();
  if(uid||recoveryToken||!active())return;
  const email=$('cloud-email').value.trim(),password=$('cloud-password').value;
  const remember=$('cloud-remember').checked;
  $('cloud-password').value='';
  return run(async()=>{
    status('Connexion…');
    const r=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});
    const session=credentials(r,crypto.randomUUID());
    if(!active())return;
    (remember?localStorage:sessionStorage).setItem(authKey,JSON.stringify(session));
    location.reload();
  });
});
function eraseProfile(){
  // Invalide aussi les onglets ouverts avant de retirer les données.
  localStorage.setItem(epochKey(uid),crypto.randomUUID());
  for(const store of [sessionStorage,localStorage]){
    if(readJSON(store,authKey)?.id===uid)store.removeItem(authKey);
  }
  for(const k of keys())localStorage.removeItem(prefix+k);
  localStorage.removeItem(consentKey);
  localStorage.removeItem(autoKey);
  localStorage.removeItem(lastKey);
}
function signOut(erase){
  const current=auth();
  try{
    if(erase)eraseProfile();
    else authStore.removeItem(authKey);
  }catch{
    alert('Impossible de terminer la déconnexion. Vérifie le stockage de ce navigateur.');
    location.reload();
    return;
  }
  document.body.hidden=true;
  clearTimeout(timer);
  fetch(URL+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+current.access},
    keepalive:true,credentials:'omit',referrerPolicy:'no-referrer'}).catch(()=>{});
  location.reload();
}
$('delete-cancel').addEventListener('click',()=>{
  $('delete-password').value='';
  $('delete-panel').open=false;
});
$('delete-panel').addEventListener('toggle',()=>{
  if(!$('delete-panel').open)$('delete-password').value='';
});
$('delete-form').addEventListener('submit',e=>{
  e.preventDefault();
  if(!uid||busy||!active())return;
  const password=$('delete-password').value;
  $('delete-password').value='';
  if(!password||!confirm('Supprimer définitivement ce compte et toutes ses données cloud ? Cette action est irréversible.'))return;
  return run(async()=>{
    status('Suppression en cours…');
    const access=await token();
    if(!active())return;
    try{
      const answer=await request('/functions/v1/delete-account',{
        method:'POST',token:access,body:{password,confirmation:'DELETE_MY_ACCOUNT'}
      });
      if(answer?.deleted!==true)throw Error();
    }catch(error){
      status(error.code===403?'Suppression refusée. Vérifie ton mot de passe et ta session.':
        'Suppression non confirmée. Tes données locales sont conservées. Vérifie ton compte avant de réessayer.','error',true);
      return;
    }
    if(!active())return;
    clearTimeout(timer);
    try{eraseProfile()}catch{
      alert('Compte supprimé. Effacement local incomplet, vérifie les données du navigateur.');
    }
    document.body.hidden=true;
    location.reload();
  });
});

$('cloud-erase').addEventListener('change',()=>{
  $('cloud-logout').textContent=$('cloud-erase').checked?'Effacer et me déconnecter':'Déconnexion';
});
$('cloud-logout').addEventListener('click',()=>{
  if(!uid||busy||!active())return;
  const erase=$('cloud-erase').checked;
  if(erase){
    const pending=keys().some(k=>entry(k)?.dirty);
    const warning=pending?'Des modifications non synchronisées seront perdues définitivement. Annule pour les sauvegarder avant de continuer.\n\n':'';
    if(!confirm(warning+'Effacer ce profil dans ce navigateur et se déconnecter ? Les données du cloud seront conservées.'))return;
  }
  signOut(erase);
});
$('cloud-auto').addEventListener('change',()=>{
  if(!uid||!active())return;
  const enabled=$('cloud-auto').checked;
  if(enabled&&!confirm('Synchroniser automatiquement les données de ce profil avec Supabase ?')){updateUI();return}
  localStorage.setItem(autoKey,enabled?'1':'0');
  status(enabled?'Synchronisation en attente…':'Synchronisation automatique désactivée.');
  schedule();
});
$('cloud-upload').addEventListener('click',()=>confirm('Sauvegarder ce profil dans le cloud ?')&&run(()=>sync('upload')));
$('cloud-download').addEventListener('click',()=>run(()=>sync('download')));
for(const choice of ['local','cloud']){
  $('use-'+choice).addEventListener('click',()=>{
    if(!blocked||!active()||busy)return;
    const {k,row,local}=blocked;
    if(!equal(local,entry(k))){run(()=>sync('download'));return}
    if(!confirm(choice==='cloud'?'Remplacer cette donnée locale par la copie cloud ?':'Remplacer cette donnée cloud par la copie locale ?'))return;
    if(choice==='cloud'){
      if(row)localStorage.setItem(prefix+k,JSON.stringify({data:row.data,base:row.updated_at,dirty:false}));
      else localStorage.removeItem(prefix+k);
      resetConflict();location.reload();
    }else{
      localStorage.setItem(prefix+k,JSON.stringify({...local,base:row?.updated_at??null}));
      resetConflict();run(()=>sync('upload',k));
    }
  });
}
$('cloud-export').addEventListener('click',()=>run(async()=>{const content=JSON.stringify({version:1,exportedAt:new Date().toISOString(),data:snapshot()},null,2);const blob=new Blob([content],{type:'application/json'}),url=window.URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='ma-vie-sauvegarde-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>window.URL.revokeObjectURL(url),1000);status('Sauvegarde complète préparée. À conserver en privé.','success')}));
function resume(){
  if(!active()){document.body.hidden=true;location.reload();return}
  dashboardSync();
  if(!document.hidden)schedule(400);
}
window.addEventListener('online',resume);
window.addEventListener('offline',()=>{dashboardSync();if(automatic())status('Hors ligne · reprise à la reconnexion.')});
document.addEventListener('visibilitychange',resume);
window.addEventListener('pageshow',e=>{if(e.persisted)resume()});
window.addEventListener('storage',e=>{
  if(!active()){document.body.hidden=true;location.reload();return}
  dashboardSync();
  if(e.key===consentKey){resetConflict();refreshView([consentKey]);return}
  if(uid&&e.key===autoKey){updateUI();schedule()}
  if(uid&&e.key?.startsWith(prefix)&&validKey(e.key.slice(prefix.length)))refreshView([e.key.slice(prefix.length)]);
});
$('cook-dialog').addEventListener('close',()=>schedule(500));
dashboardSync();
updateUI();
if(uid){
  status(automatic()?'Synchronisation en attente…':'Compte connecté · synchronisation manuelle.');
  schedule(400);
}
resumeRecovery();
