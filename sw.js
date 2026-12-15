// Bump V whenever any cached file changes, so the new version replaces the old one.
const V='ielts-v29';
const FILES=['./','index.html','css/styles.css','js/app.js','js/db.js','js/nav.js','js/bank.js','js/reading.js','js/library.js','js/vocab.js','js/vocab-data.js','js/vocab-data-expanded.js','js/grammar.js','js/tips.js','js/tips-data.js','js/grammar-data.js','js/grammar/tenses.js','js/grammar/clauses.js','js/grammar/usage.js','js/qbank/index.js','js/qbank/schema.js','js/qbank/marking.js','js/qbank/answer-ui.js','js/qbank/manifest.js','js/qbank/data/reading-01.js','js/qbank/data/reading-02.js','js/qbank/data/c10-r1.js','js/qbank/data/c10-r2.js','js/qbank/data/c10-r3.js','js/qbank/data/c10-r4.js','manifest.webmanifest','icon.svg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('ielts-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith(caches.open(V).then(c=>c.match(r,{ignoreSearch:true})).then(hit=>hit||fetch(r).then(res=>{
    if(res.ok){const c=res.clone();caches.open(V).then(x=>x.put(r,c))}return res
  }).catch(()=>r.mode==='navigate'?caches.match('index.html'):Response.error())));
});
