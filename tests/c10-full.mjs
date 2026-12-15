// node tests/c10-full.mjs  (needs playwright; serves the app itself)
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';
let pw;try{pw=await import('playwright')}catch{pw=createRequire(process.env.NODE_PATH+'/x')('playwright')}
const pack=(await import('../js/qbank/data/c10-r1.js')).default;
const srv=http.createServer((q,r)=>{let f=path.join('.',decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/')||f==='.')f=path.join(f,'index.html');fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(8123);
const b=await (pw.chromium||pw.default.chromium).launch(),c=await b.newContext(),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
let bad=0;const ok=(v,n)=>{console.log(v?'PASS':'FAIL',n);if(!v)bad++};
const U='http://localhost:8123/#reading',card='[data-unit="c10-r1:full"]';
await p.goto(U);await p.click(card);await p.click('[data-start]');await p.waitForSelector('.qg',{state:'attached'});
ok(await p.locator('#nums button').allTextContents().then(a=>a.join()===[...Array(40)].map((_,i)=>i+1).join()),'40 questions numbered 1-40');
ok(/^(60:00|59:5\d) left/.test(await p.textContent('#clock')),'60-minute timer');
ok(await p.locator('table.bk input').count()===5,'table has 5 gaps');
for(const q of pack.items){await p.click(`#nums [data-q="${q.order-1}"]`);const el=p.locator('#q-'+(q.order-1));
  const tag=await el.evaluate(e=>e.matches('input')?'gap':e.querySelector('select')?'sel':e.querySelector('input[type=radio]')?'radio':'text');
  if(tag==='gap')await el.fill(q.answer);else if(tag==='sel')await el.locator('select').selectOption(q.answer);else if(tag==='radio')await el.locator(`input[value="${q.answer}"]`).check();else await el.locator('input').fill(q.answer)}
ok((await p.textContent('#prog')).startsWith('40/40'),'all answers accepted by the controls');
await p.click('#nums [data-q="14"]');await p.click('#flag');ok(await p.locator('#nums .flag').count()===1,'flag');
ok(await p.locator('[data-pa="1"] h2').isVisible()&&!await p.locator('[data-pa="0"] h2').isVisible(),'passage navigation');
await p.click('#leave');await p.reload();await p.click(card);await p.click('[data-resume]');await p.waitForSelector('#nums .done');
ok(await p.locator('#nums .done').count()===40&&await p.locator('#nums .flag').count()===1,'answers and flag restored after reload');
await p.click('#sub');ok((await p.textContent('#rev')).includes('1 flagged'),'review screen');await p.click('[data-r=send]');await p.waitForSelector('h1:has-text("result")');
ok((await p.textContent('#view')).includes('40 / 40'),'answer key scores 40/40');
await p.goto(U.replace('reading','history'));await p.waitForSelector('text=Full test',{timeout:5000}).then(()=>ok(true,'history row'),()=>ok(false,'history row'));
ok(await p.evaluate(async()=>{const D=await import('/js/db.js'),x=await D.exportAll();await D.clearAll();await D.importAll(x);return (await D.all('attempts'))[0].score===40}),'backup/restore round trip');
await p.goto(U);await p.click(card);await p.click('[data-start]');await p.waitForSelector('#nums button');await p.click('#leave');
await p.evaluate(async()=>{const D=await import('/js/db.js'),s=await D.get('kv','read:exam:c10-r1:full');s.end=Date.now()+1500;await D.put('kv',s)});
await p.reload();await p.click(card);await p.click('[data-resume]');await p.waitForSelector('h1:has-text("result")',{timeout:8000}).then(()=>ok(true,'auto-submit on expiry'),()=>ok(false,'auto-submit on expiry'));
await p.goto(U);await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();await c.setOffline(true);await p.reload();await p.waitForSelector(card,{timeout:5000}).then(()=>ok(true,'offline reload'),()=>ok(false,'offline reload'));
await c.setOffline(false);await p.setViewportSize({width:390,height:780});await p.click(card);await p.click('[data-start]');await p.waitForSelector('#nums button');
ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow at 390px');
await p.setViewportSize({width:1280,height:760});await p.click('[data-tab="0"]');await p.click('#nums [data-q="8"]');await p.screenshot({path:'/home/claude/work/shot.png'});
ok(!errs.length,'no console errors '+errs.join(';'));await b.close();srv.close();process.exit(bad?1:0);
