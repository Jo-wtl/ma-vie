// Exécuter avec node --test tests/cloud.test.cjs. Aucune connexion réseau.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const code = fs.readFileSync(require.resolve('../cloud.js'), 'utf8');

test('Sauvegarde manuelle et récupération sur un serveur simulé', async () => {
  const elements = {}, data = new Map(), tables = new Map();
  let requests = 0, reloads = 0, offline = false, exported;
  function element(id) {
    return elements[id] ||= {elements: [], value: '', addEventListener(type, fn) { this[type] = fn; }};
  }
  async function fakeFetch(url, options) {
    requests++;
    if (offline) throw new TypeError('hors ligne');
    const path = new URL(url).pathname;
    const table = path.split('/').pop();
    let result;
    if (path === '/auth/v1/token') {
      result = {access_token:'test', refresh_token:'test', user:{id:'demo'}, expires_in:3600};
    } else {
      assert.equal(options.headers.Authorization, 'Bearer test');
      if (!tables.has(table)) tables.set(table, []);
      if (options.method === 'POST') tables.get(table).push(...JSON.parse(options.body));
      result = tables.get(table);
    }
    return {ok:true, status:200, text:async()=>JSON.stringify(result)};
  }
  const notices=[];
  vm.runInNewContext(code, {
    document:{getElementById:element, createElement:()=>({click(){}})},
    localStorage:{get length(){return data.size}, key:i=>[...data.keys()][i],
      getItem:k=>data.get(k), setItem:(k,v)=>data.set(k,v)},
    location:{reload(){reloads++}}, fetch:fakeFetch, confirm:()=>true, Blob, TypeError, setTimeout:()=>{},
    window:{maVieToast:(...args)=>notices.push(args),URL:{createObjectURL(blob){exported=blob;return 'blob:test'}}}
  });
  const click = name=>element('cloud-'+name).click();
  const status = ()=>element('cloud-status').textContent;
  const keys=['mavie:d2026-01-01','mavie:settings','mavie-meals-v1','mavie-cooking-v1'];
  for (const k of keys) data.set(k, '{"test":1}');
  data.set('unrelated','{}');
  await click('export');
  assert.deepEqual(Object.keys(JSON.parse(await exported.text()).data), keys);
  assert.equal(requests,0);
  assert.deepEqual(notices.pop(),[status(),'success']);
  element('cloud-login').submit({preventDefault(){}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(requests,1);
  assert.equal(notices.length,0);
  await click('upload');
  assert.deepEqual(notices.pop(),[status(),'success']);
  assert.match(status(),/Sauvegarde vérifiée : 4/);
  assert.deepEqual([...tables.keys()],['daily_logs','user_settings','meal_state','cooking_sessions']);
  assert.equal(tables.get('daily_logs')[0].log_date,'2026-01-01');
  await click('upload');
  assert.match(status(),/déjà sauvegardées/);
  data.clear();
  await click('download');
  assert.equal(reloads,1);
  for(const k of keys) assert.equal(data.get(k),'{"test":1}');
  data.set(keys[0],'{"test":2}');
  for(const action of ['upload','download']) {
    await click(action);
    assert.match(status(),/conflit/);
    assert.deepEqual(notices.pop(),[status(),'error']);
    assert.equal(data.get(keys[0]),'{"test":2}');
    assert.equal(tables.get('daily_logs')[0].data.test,1);
  }
  offline = true;
  await click('upload');
  assert.match(status(),/indisponible/);
  assert.equal(data.size,4);
  assert.deepEqual(notices.pop(),[status(),'error']);
});
