// Spelling Bee pure layer: read-only adapter, grading, hints, SRS maths. No DOM or storage.
export const KEY='ielts_spelling_bee_v1';
export const POOLS=[['all','All Eligible'],['words','Words Only'],['upgrades','Band Upgrades Only'],['compounds','Compound Words Only'],['weak','Weak Spelling Items']];
const text=s=>typeof s==='string'?s.trim():'';
const derived=(t,level)=>level==1?'easy':level==3?'hard':level==2?'medium':t.length>=11||(t.length>=8&&/(.)\1.*(.)\2/.test(t))?'hard':t.length>=7||/(.)\1|^(kn|wr|ps)|mb$|gh|ei|ie/.test(t)?'medium':'easy';
export function adapt({words=[],upgrades=[],phrases=[],compounds=[]},{open=false,audio=true}={}){
  const out=[],add=(source,id,t,c)=>{t=text(t);
    if(id==null||id===''||!/^\p{L}[\p{L}'’-]*( [\p{L}'’-]+)*$/u.test(t))return;
    if(/ /.test(t)&&(source==='phrase'||(source==='compound'&&!open)))return;
    const q={id:source+':'+id,source,term:t,bn:text(c.bn),def:text(c.def),ex:text(c.ex),variants:c.variants||[],trap:c.trap||'',form:c.form||'',wordCount:c.wordCount||1};
    if(!q.bn&&!q.def&&!audio)return;
    q.level=c.difficulty||derived(t.toLowerCase(),c.level);out.push(q)};
  for(const w of words)add('word',w?.id,w?.word,{bn:w?.bn,def:w?.def,ex:w?.ex,level:w?.level});
  for(const u of upgrades)add('upgrade',u?.id,u?.upgradeWord,{bn:u?.bengali,def:u?.nuance,ex:u?.targetBandSentence});
  for(const p of phrases)add('phrase',p?.phrase,p?.phrase,{bn:p?.bengali,def:p?.meaning,ex:p?.example});
  for(const c of compounds)if(c?.compoundForm!=='multiword'&&(c?.compoundForm!=='open'||c.wordCount===2))
    add('compound',String(c.term).toLowerCase().replace(/ /g,'-'),c.term,{bn:c.bn,ex:c.example,trap:c.trapNote,form:c.compoundForm,wordCount:c.wordCount,difficulty:c.difficulty,variants:(c.variants||[]).filter(v=>v.kind==='spelling').map(v=>v.term)});
  return out;
}
export const inPool=(q,pool,items)=>pool==='all'?true:pool==='weak'?!!items[q.id]?.weakStatus:q.source===({words:'word',upgrades:'upgrade',compounds:'compound'})[pool];

// Curated UK/US families only: a blanket -ise/-ize style rule would accept real misspellings.
const US=new Map(),fam=(stems,uk,us,ends)=>{for(const s of stems.split(' '))for(const e of ends){const a=s+uk+e,b=s+us+e;US.set(a,b);US.set(b,b)}};
fam('organ real recogn priorit special util minim maxim emphas summar categor modern urban industrial global critic civil commercial digit stabil subsid general social central mobil apolog author character memor optim standard visual','is','iz',['e','es','ed','ing','ation','ations']);
fam('col behavi lab neighb fav hon hum harb flav endeav rum vap od','our','or',['','s','ed','ing','al','hood','able']);
fam('cent met theat lit fib','re','er',['','s']);
fam('anal paral catal','ys','yz',['e','ed','ing']);
fam('travel model label cancel level signal fuel counsel','l','',['ed','ing','er','ers']);
const canon=s=>s.split('-').map(w=>{if(US.has(w))return US.get(w);const m=w.match(/^(de|re|un|dis|over|under)(.+)$/);return m&&US.has(m[2])?m[1]+US.get(m[2]):w}).join('-');
export const clean=s=>String(s??'').trim().toLowerCase().replace(/’/g,"'");
export function grade(input,q){
  const a=clean(input),t=clean(q.term);
  if(a===t)return {result:'correct'};
  if(q.variants.some(v=>clean(v)===a))return {result:'variant',why:`“${q.term}” and “${a}” are interchangeable spellings. Keep one style and stay within the word limit.`};
  if(canon(a)===canon(t))return {result:'variant',why:`British and American spellings are both accepted. Target: “${q.term}”.`};
  return {result:'incorrect'};
}
const rx=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export function mask(s,q){
  const t=clean(q.term),c=canon(t),forms=[t,...q.variants.map(clean),...[...US].filter(([,v])=>v===c).map(([k])=>k)];
  for(const f of forms){const body=[...f.replace(/[- ]/g,'')].map(rx).join('[-\\s]*'),stem=/[ey]$/.test(f)?'|'+rx(f.slice(0,-1))+'(?:i\\p{L}+)':'';
    s=s.replace(new RegExp(`(?:${body}\\p{L}*${stem})`,'giu'),'_____')}
  return s;
}
export function hint(term,n){
  const l=[...term.replace(/[^\p{L}]/gu,'')];if(!n)return '';if(n===1)return `${l.length} letters`;
  const show=new Set([0]);if(n>2)show.add(l.length-1);for(let i=1;show.size<l.length&&i<l.length-1&&n>3+(i-1);i++)show.add(i);
  return l.map((c,i)=>show.has(i)?c:'_').join(' ');
}
// Character alignment (longest common subsequence) for wrong-answer highlighting.
export function diff(typed,target){
  const a=[...typed],b=[...target],m=Array.from({length:a.length+1},()=>Array(b.length+1).fill(0));
  for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)m[i][j]=a[i]===b[j]?m[i+1][j+1]+1:Math.max(m[i+1][j],m[i][j+1]);
  const x=a.map(c=>[c,true]),y=b.map(c=>[c,true]);
  for(let i=0,j=0;i<a.length&&j<b.length;){if(a[i]===b[j]){x[i++][1]=false;y[j++][1]=false}else if(m[i+1][j]>=m[i][j+1])i++;else j++}
  return {typed:x,target:y};
}
export function record(row,result,hints,now=new Date().toISOString()){
  const r={attempts:0,correct:0,acceptedVariants:0,incorrect:0,accuracy:0,currentStreak:0,longestStreak:0,hintsUsed:0,weakStatus:false,mastery:0,...row},ok=result!=='incorrect';
  r.attempts++;r[result==='correct'?'correct':ok?'acceptedVariants':'incorrect']++;r.hintsUsed+=hints;
  r.currentStreak=ok?r.currentStreak+1:0;r.longestStreak=Math.max(r.longestStreak,r.currentStreak);
  r.accuracy=Math.round((r.correct+r.acceptedVariants)/r.attempts*100);
  r.mastery=Math.max(0,Math.min(5,r.mastery+(ok?Math.max(0,1-hints*.25):-1)));
  r.weakStatus=!ok||(r.weakStatus&&!(r.currentStreak>=2&&!hints));
  r.priority=(r.weakStatus?10:0)+5-r.mastery;r.lastAttempted=now;return r;
}
