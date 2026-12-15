// node tests/c10-all.mjs  (needs playwright; serves the app itself)
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';
let pw;try{pw=await import('playwright')}catch{pw=createRequire(process.env.NODE_PATH+'/x')('playwright')}
const packs=await Promise.all([1,2,3,4].map(async n=>(await import(`../js/qbank/data/c10-r${n}.js`)).default));
const srv=http.createServer((q,r)=>{let f=path.join('.',decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/')||f==='.')f=path.join(f,'index.html');fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(8123);
const b=await (pw.chromium||pw.default.chromium).launch(),c=await b.newContext(),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
let bad=0;const ok=(v,n)=>{console.log(v?'PASS':'FAIL',n);if(!v)bad++};
const U='http://localhost:8123/#reading',card=n=>`[data-unit="c10-r${n}:full"]`,wait=()=>p.waitForSelector('#nums button');
const home=async()=>{await p.goto(U);await p.reload()};
const fill=async(q,i)=>{await p.click(`#nums [data-q="${i}"]`);const el=p.locator('#q-'+i);
  const tag=await el.evaluate(e=>e.matches('input')?'gap':e.querySelector('select')?'sel':e.querySelector('input[type=radio]')?'radio':'text');
  if(tag==='gap')await el.fill(q.answer);else if(tag==='sel')await el.locator('select').selectOption(q.answer);else if(tag==='radio')await el.locator(`input[value="${q.answer}"]`).check();else await el.locator('input').fill(q.answer)};
const mark=k=>p.evaluate(k=>{const t=document.querySelectorAll('[data-p]')[k].firstChild,r=document.createRange();r.setStart(t,0);r.setEnd(t,15);getSelection().removeAllRanges();getSelection().addRange(r);document.querySelector('article').dispatchEvent(new PointerEvent('pointerup',{bubbles:true,clientX:200,clientY:200}))},k);
await home();await p.waitForSelector(card(4));
for(const [k,pack] of packs.entries()){const n=k+1,T=`Test ${n}: `;
  await home();await p.click(card(n));await p.click('[data-start]');await wait();
  ok(await p.locator('#nums button').allTextContents().then(a=>a.join()===[...Array(40)].map((_,i)=>i+1).join()),T+'40 questions numbered 1-40');
  ok(pack.units.every((u,j)=>pack.items.filter(q=>q.unitId===u.id).length===[13,13,14][j]),T+'13/13/14 per passage');
  ok(/^(60:00|59:5\d) left/.test(await p.textContent('#clock')),T+'60-minute timer');
  for(const q of pack.items)await fill(q,q.order-1);
  ok((await p.textContent('#prog')).startsWith('40/40'),T+'every control accepts its key answer');
  await mark(0);await p.click('#an');await p.fill('#pop textarea','note '+n);await p.click('#ns');await p.click('#flag');
  await p.click('#leave');await p.reload();await p.click(card(n));await p.click('[data-resume]');await p.waitForSelector('#nums .done');
  ok(await p.locator('#nums .done').count()===40&&await p.locator('#nums .flag').count()===1&&await p.locator('article mark.noted').count()===1,T+'answers, flag, highlight and note restored');
  await p.click('#sub');await p.click('[data-r=send]');await p.waitForSelector('h1:has-text("result")');ok((await p.textContent('#view')).includes('40 / 40'),T+'scores 40/40');
}
const att=()=>p.evaluate(async()=>(await (await import('/js/db.js')).all('attempts')).map(a=>[a.title,a.score,a.total,a.unitId].join()).sort().join(';'));
const before=await att();ok(before.split(';').length===4&&new Set(before.split(';')).size===4,'four independent attempts stored');
await p.goto(U.replace('reading','history'));await p.waitForSelector('text=Full test');ok(await p.locator('text=Full test').count()===4,'four history rows');
await p.evaluate(async()=>{const D=await import('/js/db.js'),x=JSON.parse(JSON.stringify(await D.exportAll()));await D.clearAll();await D.importAll(x)});ok(await att()===before,'backup/restore keeps all four attempts');
// independent saved timers, then expiry
await home();for(const n of [2,3]){await p.click(card(n));await p.click('[data-start]');await wait();await fill(packs[n-1].items[0],0);await p.click('#leave');await p.waitForSelector(card(n))}
const kv=n=>p.evaluate(async n=>(await (await import('/js/db.js')).get('kv',`read:exam:c10-r${n}:full`)),n);
const a=await kv(2),b2=await kv(3);ok(a.end!==b2.end&&Object.keys(a.answers).length===1&&a.unitId!==b2.unitId,'separate progress and timers per test');
await p.evaluate(async()=>{const D=await import('/js/db.js'),s=await D.get('kv','read:exam:c10-r2:full');s.end=Date.now()+1500;await D.put('kv',s)});
await p.reload();await p.click(card(2));await p.click('[data-resume]');await p.waitForSelector('h1:has-text("result")',{timeout:8000}).then(()=>ok(true,'auto-submit on expiry'),()=>ok(false,'auto-submit on expiry'));
ok((await kv(3)).end===b2.end,'other test unaffected by expiry');
// practice mode, every passage
for(const pack of packs){let good=0;for(const u of pack.units){await home();await p.click('[data-mode=practice]');await p.click(`[data-unit="${u.id}"]`);await p.click('dialog input[name=o]:not([disabled])');await p.click('[data-start]');await p.waitForSelector('[data-p]',{state:'attached'});
  if(await p.locator('[data-p]').count()===u.content.paragraphs.length&&await p.locator('.qs input,.qs select').count())good++;else console.log('practice issue',u.id)}
  ok(good===3,pack.tests[0].title+': practice mode opens all three passages')}
// synthetic "Choose TWO" (2 marks)
await home();await p.waitForSelector(card(1));await p.evaluate(async()=>{const B=await import('/js/qbank/index.js'),base={module:'reading',testId:'fx',unitId:'fx.p1',instructions:'Choose TWO letters.'};
  B.register({schema:1,packId:'fx',module:'reading',version:1,tests:[{id:'fx',module:'reading',title:'Fixture'}],units:[{id:'fx.p1',module:'reading',testId:'fx',kind:'passage',number:1,title:'Fixture two',content:{paragraphs:['Some text here.']}}],
  items:[{...base,id:'fx.q1',order:1,type:'multiple-choice-multi',prompt:'Which TWO?',options:['A','B','C','D'],answer:['A','C']},{...base,id:'fx.q3',order:3,type:'short-answer',prompt:'Word?',answer:'x'}]})});
await p.evaluate(()=>location.hash='history');await p.waitForTimeout(400);await p.evaluate(()=>location.hash='reading');await p.click('[data-mode=exam]');await p.click('[data-unit="fx.p1"]');await p.click('dialog input[name=o]:not([disabled])');await p.click('[data-start]');await wait();
ok((await p.locator('#nums button').allTextContents()).join()==='1–2,3','Choose TWO numbered 1–2, then 3');
await p.check('.qs input[value="A"]');ok((await p.textContent('#prog')).startsWith('1/3'),'one of two choices counts 1/3');await p.check('.qs input[value="B"]');
await p.click('#sub');await p.click('#sub');await p.waitForSelector('h1:has-text("result")');ok(/1\s*\/\s*3/.test(await p.textContent('#view')),'one correct of two scores 1/3');
await home();await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();await c.setOffline(true);await p.reload();
for(const n of [1,2,3,4])await p.waitForSelector(card(n),{timeout:5000});await p.click(card(4));await p.click('[data-start]');await wait();ok(true,'offline: all four full tests listed, Test 4 opens');
ok(!errs.length,'no console errors '+errs.join(';'));console.log(bad?bad+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(bad?1:0);
