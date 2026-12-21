import { chromium } from 'playwright';
import axe from 'axe-core';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import assert from 'node:assert/strict';

const types = {html:'text/html',css:'text/css',js:'text/javascript',json:'application/json',
  png:'image/png',webmanifest:'application/manifest+json'};
const server = createServer(async (req,res)=>{
  const path = new URL(req.url,'http://localhost').pathname;
  const file = path === '/ma-vie/' ? 'index.html' : path.match(/^\/ma-vie\/([\w.-]+)$/)?.[1];
  const type = types[file?.split('.').pop()];
  if (!file || typeof type !== 'string') return res.writeHead(404).end();
  try {
    const data = await readFile(new URL('../'+file,import.meta.url));
    res.writeHead(200,{'Content-Type':type}).end(data);
  } catch { res.writeHead(404).end(); }
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const origin = 'http://127.0.0.1:'+server.address().port;
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:390,height:844},locale:'fr-FR'});
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(10000);
  await page.addInitScript(()=>{
    globalThis.cspErrors=[];
    globalThis.document.addEventListener('securitypolicyviolation',e=>globalThis.cspErrors.push(e.violatedDirective));
  });
  // Aucun compte ni appel à un service externe pendant les tests.
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin
    ? route.continue() : route.abort());
  await page.goto(origin+'/ma-vie/');
  await page.locator('#meal-list .meal-card').first().waitFor({state:'attached'});
  await page.evaluate(axe.source);
  for (const view of ['aujourdhui','table','progression','reglages']) {
    await page.evaluate(hash=>{globalThis.location.hash=hash},view);
    await page.locator('#v-'+view+'.on').waitFor();
    assert.equal(await page.locator('.view:visible').count(),1);
    const results = await page.evaluate(async ()=>{
      const {violations} = await globalThis.axe.run(globalThis.document,{
        runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}
      });
      return violations.map(v=>({id:v.id,help:v.helpUrl,targets:v.nodes.map(n=>n.target.join(' '))}));
    });
    console.log(view,JSON.stringify(results));
    if (results.length) process.exitCode=1;
  }
  // Le choix est explicite et peut être retiré même sans réseau.
  const medication=page.locator('#routines [data-k="medication"]');
  assert.equal(await medication.count(),0);
  await page.locator('#med-choice').click();
  assert.equal(await medication.count(),1);
  // Un premier chargement en ligne doit suffire pour réouvrir le journal hors ligne.
  await page.evaluate(()=>{globalThis.location.hash='aujourdhui'});
  await page.locator('#wateradd').click();
  await medication.click();
  const amount=await page.locator('#wml').textContent();
  assert.match(amount,/0,25/);
  await page.waitForFunction(()=>!!globalThis.navigator.serviceWorker.controller);
  await page.context().setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('#wateradd').waitFor();
  assert.equal(await page.locator('#wml').textContent(),amount);
  await page.locator('#meal-list .meal-card').first().waitFor({state:'attached'});
  await medication.waitFor();
  assert.equal(await medication.getAttribute('aria-pressed'),'true');
  await page.evaluate(()=>{globalThis.location.hash='reglages'});
  await page.locator('#med-choice').click();
  assert.equal(await medication.count(),0);
  assert.equal(await page.locator('#med-reminder').isVisible(),false);
  console.log('Rechargement hors ligne et retrait du consentement validés');
  assert.deepEqual(errors,[]);
  assert.deepEqual(await page.evaluate(()=>globalThis.cspErrors),[]);
} finally {
  await browser?.close();
  server.close();
}
