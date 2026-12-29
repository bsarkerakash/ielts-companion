// Masterclass hub, track lists and the two-zone lesson engine. State: localStorage ielts_masterclass_v1.
import {TRACKS,CLASSES,LESSONS} from './masterclass-data.js';
import {trackView,wireTrack} from './masterclass-track.js';
import {notebook} from './notebook-core.js';
import {revision} from './masterclass-revision.js';
import {drills,drillZone,isRight,summary} from './masterclass-drills.js';
import {disclosure} from './masterclass-disclosure.js';
import {BENCH,lessonBody} from './masterclass-benchmark.js';
import {mc5} from './masterclass-mc5.js?v=201';
import {expand} from './masterclass-expansion.js';
import {go} from './nav.js';
const LEARN={reading:'Learn to Read',listening:'Learn to Listen',speaking:'Learn to Speak'};
const backLink=c=>{const f=history.state?.t?.[1];return LEARN[f]?link(f,'← Back to '+LEARN[f],'mc-back'):link('masterclass-'+c.track,'← Back to '+t0(c)+' Track','mc-back')};
import {deepen} from './masterclass-depth.js';
import {sayBar,sayClick} from './masterclass-say.js';
import {lessonNav} from './masterclass-contents.js';
import {callout,calloutSection,noteCards,workedExample,canonical,CALLOUTS} from './masterclass-blocks.js';
expand(LESSONS);
mc5(LESSONS);
deepen(LESSONS);
export const KEY='ielts_masterclass_v1';
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
function load(){let raw=null;try{raw=localStorage.getItem(KEY);const s=JSON.parse(raw)||{};return {v:1,done:obj(s.done),notes:obj(s.notes),practice:obj(s.practice),saved:obj(s.saved),history:obj(s.history),opened:obj(s.opened),drills:obj(s.drills),retried:obj(s.retried),view:obj(s.view),exploredNodeIds:obj(s.exploredNodeIds),last:s.last||''}}catch{try{if(raw)localStorage.setItem(KEY+'_bad',raw)}catch{}return {v:1,done:{},notes:{},practice:{},saved:{},history:{},opened:{},drills:{},retried:{},view:{},exploredNodeIds:{},last:''}}}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const full=id=>LESSONS[id]&&!LESSONS[id].preview;
const svg=(vb,body,cls='')=>`<svg class="${cls}" viewBox="0 0 ${vb}" aria-hidden="true">${body}</svg>`;
const R=(x,y,w,h,f,r=8,e='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${e}/>`;
const P=(d,s,w=4,f='none')=>`<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const HERO=svg('260 150',P('M130 92C105 76 75 78 55 88v46c24-9 52-8 75 6 23-14 51-15 75-6V88c-20-10-50-12-75 4z','#312E81',3,'#fff')+P('M130 94v44M70 100h45M70 112h45M146 100h45M146 112h45','#A5B4FC',3)+P('M130 16l58 22-58 22-58-22z','#C7D2FE',2,'#1E1B4B')+P('M98 50v18q32 16 64 0V50','#1E1B4B',2,'#312E81')+P('M180 41v26','#FBBF24')+R(18,30,34,34,'#34D399')+P('M27 52v-7a8 8 0 0116 0v7','#fff',3)+R(214,24,34,34,'#60A5FA')+P('M222 34h18v16h-18z','#fff',3)+R(8,88,32,32,'#F59E0B')+P('M17 111l14-14','#fff')+R(220,82,32,32,'#C084FC')+P('M236 90v8M228 98q0 9 8 9t8-9','#fff',3),'mc-art');
const ART={listening:P('M62 58V44a28 28 0 0156 0v14','#047857',7)+R(54,48,18,28,'#059669')+R(108,48,18,28,'#059669')+P('M20 48v8M30 38v28M40 46v12M140 46v12M150 38v28M160 48v8','#34D399'),
reading:R(48,58,88,15,'#1D4ED8',3)+R(44,42,88,15,'#2563EB',3)+R(52,26,84,15,'#1E40AF',3)+P('M58 33h66M50 49h66M54 65h66','#fff',2),
writing:R(56,10,60,70,'#fff',5,'stroke="#B45309" stroke-width="3"')+P('M68 28h36M68 42h36M68 56h22','#FCD34D')+P('M96 66l38-42 8 7-38 42-11 4z','#78350F',3,'#F59E0B'),
speaking:R(76,12,28,44,'#7C3AED',14)+P('M66 42q0 25 24 25t24-25M90 67v12M76 80h28','#6D28D9')+R(20,24,40,24,'#C084FC',10)+R(122,34,40,24,'#A78BFA',10)+P('M30 36h1M40 36h1M50 36h1M132 46h1M142 46h1M152 46h1','#fff',5)};
const CHART=svg('120 90',P('M10 8v72h104','#64748B',2)+[[20,24],[42,38],[64,30],[86,56]].map(([x,h],i)=>R(x,80-h,16,h,i%2?'#FCD34D':'#F59E0B',2)).join('')+P('M22 44l24-18 20 6 34-22M88 9l12 1-3 12','#B45309',3),'mc-chart');
const FIG=svg('360 80',P('M20 40h320','#94A3B8',3)+[[50,'#D97706','First mention'],[180,'#DC2626','Signal: but…'],[310,'#16A34A','Final answer']].map(([x,c,l])=>`<circle cx="${x}" cy="40" r="11" fill="${c}"/><text x="${x}" y="68" text-anchor="middle" font-size="12" fill="currentColor">${l}</text>`).join(''),'mc-fig');
const link=(h,t,c='mc-btn')=>`<a class="${c}" href="#${h}">${t}</a>`;
const STEPS=[['Foundation','Intro and basic mechanics',1],['Question Types','Step-by-step question labs',14],['Advanced Strategies','Distractors and speed tactics',34],['Exam Mastery','Band 8.0+ mock and polish',54]];
const TIPS=[['booster','booster'],['remember','takeaway'],['trap','trap']];
function hub(s,n){
  const next=full(s.last)&&!s.done[s.last]?s.last:'listening-9',goal=Math.min(54,(Math.floor(n/5)+1)*5),at=STEPS.findIndex(x=>n<x[2]),pct=Math.round(n/54*100);
  const L=LESSONS['writing-2'],step=at<0?3:at;
  return `<section class="mc-hero mx-hero"><span class="mc-ring" style="--p:${pct}">${pct}%</span><div><h1>IELTS Masterclass</h1><p>${n} / 54 done · ${n<54?`next goal ${goal}`:'all complete'}</p></div>${link('masterclass-'+next,'Continue','mc-btn gold')}</section>
<nav class="mx-tracks" aria-label="Masterclass modules">${TRACKS.map(t=>`<a class="mc-${t.key}" href="#masterclass-${t.key}">${svg('180 90',ART[t.key])}<b>${t.name}</b><small>${t.classes.length} classes</small></a>`).join('')}</nav>
<section class="mc-box mx-road"><h3>Your Learning Roadmap</h3><ol>${STEPS.map(([a,,g],i)=>`<li class="${n>=g?'done':i===at?'now':''}"><i>${n>=g?'✓':i+1}</i><span>${a}</span></li>`).join('')}</ol><p>${STEPS[step][1]}</p></section>
<section class="mc-box mc-writing mx-fx">${CHART}<div><small>Writing, class 02</small><h3>Task 1: Understanding Charts</h3><p>${L.intro}</p></div>${link('masterclass-writing-2','Preview')}</section>
<div class="mx-tips">${TIPS.map(([k,f])=>`<button type="button" data-tip="${k}" aria-expanded="false" aria-controls="mx-${k}">${CALLOUTS[k][2]}<b>${CALLOUTS[k][0]}</b><i aria-hidden="true"></i></button>`).join('')}</div>
${TIPS.map(([k,f])=>`<div class="mx-panel" id="mx-${k}" inert><div><div class="mc-fx-tips">${callout(k,L[f])}</div></div></div>`).join('')}`;
}
const t0=c=>c.track[0].toUpperCase()+c.track.slice(1);
const prevBtn=c=>{const p=CLASSES.find(x=>x.track===c.track&&x.no===c.no-1);return p?`<button type="button" class="alt" data-prev="${p.id}">← Previous lesson</button>`:''};
const mark=(c,s)=>`<button type="button" class="alt" data-save aria-pressed="${!!s.saved[c.id]}">${s.saved[c.id]?'★ Bookmarked':'☆ Bookmark lesson'}</button>`;
function hero(c,L,s){
  const t=TRACKS.find(x=>x.key===c.track),n=t.classes.filter(x=>s.done[x.id]).length,total=t.classes.length,pct=Math.round(n/total*100);
  return `<header class="mc-lhero mc-t-${c.track}"><div class="mc-lhero-text"><span class="mc-pill">Class ${String(c.no).padStart(2,'0')} · ${t.name}</span><h1>${c.title}</h1><p>${BENCH[c.id]?.subtitle||L.intro.split(/(?<=[.!?])\s/)[0]}</p><ul><li>${c.mins} min lesson</li><li>${t.level}</li><li>Target Band 8.0+</li></ul>${sayBar()}</div><div class="mc-done" style="--p:${pct}" role="img" aria-label="${n} of ${total} ${t.name} classes complete"><span><b>${n} / ${total}</b><small>${t.name}<br>done</small></span></div></header>`;
}
function lesson(c,L,s,frame){
  const head=`${link('masterclass-'+c.track,'← '+c.track[0].toUpperCase()+c.track.slice(1)+' track','mc-back')}<h1>${c.title}</h1><p class="mute">Class ${String(c.no).padStart(2,'0')} · ${c.track}</p>`;
  if(L.preview)return `${head}<section class="mc-box"><p>${L.intro}</p>${CHART}${callout('booster',L.booster)}${callout('remember',L.takeaway)}${callout('trap',L.trap)}<p class="mute">This is a preview. The full lesson is coming in a later batch.</p>${mark(c,s)}</section>`;
  const got=obj(s.practice[c.id]);
  return `${backLink(c)}${hero(c,L,s)}`+frame(`<section class="mc-box mc-learn"><h2>Learn</h2>${summary(L,got,obj(s.drills[c.id]))}${BENCH[c.id]?.body||lessonBody(L)}<div class="mc-split"><div class="mc-sec mc-deep" data-sec="Worked examples" tabindex="-1"><h3>Worked examples</h3>${L.examples.map((x,i)=>workedExample(!i&&BENCH[c.id]?.example||x,i,L.examples.length)).join('')}</div><div class="mc-stack">${['booster','trap'].map(k=>calloutSection(k,L)).join('')}</div></div>${['insight','tip','remember'].map(k=>k==='remember'&&BENCH[c.id]?.remember||calloutSection(k,L)).join('')}</section>
<section class="mc-box mc-practice mc-quiz" data-sec="Practice Zone" tabindex="-1"><h2>Practice Zone</h2><h3>Level 1 · Lesson checks</h3>${L.practice.map(([q,opts,a,why],i)=>{const g=got[i],has=Number.isInteger(g);return `<fieldset><legend>${i+1}. ${q}</legend>${opts.map((o,j)=>`<button type="button" data-q="${i}" data-a="${j}" class="${has&&j===a?'ok':has&&j===g?'no':''}"${has?' disabled':''}>${o}</button>`).join('')}${has?`<p role="status"><b>${g===a?'Correct.':'Not quite.'}</b> ${why}</p>${g===a?'':`<button type="button" data-rev="${i}">Add to Revision</button>`} <button type="button" data-retry="${i}">Retry</button>`:''}</fieldset>`}).join('')}${drillZone(L,obj(s.drills[c.id]))}<button type="button" data-reset>Try again</button></section>
${c.track==='listening'?`<p><b>Build your words:</b> ${link('vocabulary','Vocabulary Bank','')} · ${link('vocabulary-compounds','Compound Words','')}</p>`:''}${c.track==='speaking'?`<p><b>Practise:</b> ${link('pronunciation','Pronunciation Academy','')} · ${link('speaking','Speaking Tests','')} · ${link('notebook','Error &amp; Revision Notebook','')} · ${link('masterclass-revision','Revision Centre','')}</p>`:''}${c.track==='reading'?`<p><b>Keep going:</b> ${link('reading','Reading Practice','')} · ${link('masterclass-revision','Revision Centre','')}</p>`:''}`,`<section class="mc-card-notes"><label for="mc-note">My notes</label><textarea id="mc-note" maxlength="3000"></textarea><p class="mute" id="mc-msg" role="status"></p></section><div class="mc-actions">${prevBtn(c)}${mark(c,s)}<button type="button" class="alt" data-rev="lesson">Add to Revision</button><button type="button" class="mc-complete" data-done aria-pressed="${!!s.done[c.id]}">${s.done[c.id]?'✓ Completed (undo)':'Mark as Complete & Continue →'}</button></div>`);
}
export function masterclass(el,sub,{toast=()=>{}}={}){
  const s=load(),save=()=>{try{localStorage.setItem(KEY,JSON.stringify(s));return true}catch{toast('Could not save on this device.');return false}};
  const t=TRACKS.find(x=>x.key===sub),c=CLASSES.find(x=>x.id===sub),L=c&&canonical(LESSONS[c.id]),box=document.createElement('div');box.className='mc'+(c?' mc-k-'+c.track:'');el.append(box);
  const nav=lessonNav(box,c&&s.view[c.id],m=>{if(c){s.view[c.id]=m;save();disc.refresh(m)}});
  const disc=disclosure(box,id=>{if(!c)return;const a=Array.isArray(s.exploredNodeIds[c.id])?s.exploredNodeIds[c.id]:[];if(!a.includes(id)){s.exploredNodeIds[c.id]=[...a,id];save()}});
  let filter='all';
  const fit=()=>{if(box.querySelector('.mx-hero')){const top=box.getBoundingClientRect().top+scrollY,pad=parseFloat(getComputedStyle(el).paddingBottom)||0;box.style.setProperty('--mx-h',`${Math.floor(innerHeight-top-pad)}px`);box.classList.add('mx-page')}};
  requestAnimationFrame(fit);
  const draw=()=>{const playing=box.querySelector('.mc-say.on');box.innerHTML=L?lesson(c,L,s,nav.frame):t?trackView(t,s,svg('180 90',ART[t.key])):sub==='revision'?revision(s,filter):hub(s,CLASSES.filter(x=>s.done[x.id]).length);const n=box.querySelector('#mc-note');if(n)n.value=s.notes[c.id]||'';if(t)wireTrack(box);if(playing)box.querySelector('.mc-say')?.replaceWith(playing);disc.refresh(null,L?.expansion?.nodes);nav.refresh()};
  if(L&&!L.preview){s.last=c.id;s.opened[c.id]=1;save()}
  draw();
  box.addEventListener('input',e=>{if(e.target.id!=='mc-note')return;e.stopPropagation();s.notes[c.id]=e.target.value;box.querySelector('#mc-msg').textContent=save()?'Notes saved':''});
  box.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset.type){e.preventDefault();box.querySelector(`[data-check="${e.target.dataset.type}"]`)?.click()}});
  // Redraw in place and keep keyboard focus on the answered or retried item.
  const redraw=k=>{save();const y=scrollY;draw();scrollTo(0,y);if(k)box.querySelector(`[data-item="${k}"]`)?.focus({preventScroll:true})};
  box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
    if(d.tip){const open=b.getAttribute('aria-expanded')!=='true';box.querySelectorAll('[data-tip]').forEach(x=>{const on=x===b&&open;x.setAttribute('aria-expanded',on);const q=box.querySelector('#mx-'+x.dataset.tip);q.classList.toggle('open',on);q.inert=!on});return}
    if(c&&sayClick(b,c,L))return;
    if(d.filter){filter=d.filter;draw();box.querySelector(`[data-filter="${filter}"]`)?.focus();return}
    if(d.prev){go('masterclass-'+d.prev);scrollTo(0,0);return}
    if('save' in d||d.unsave){const id=d.unsave||c.id;if(s.saved[id])delete s.saved[id];else s.saved[id]=new Date().toISOString();save();const y=scrollY;draw();scrollTo(0,y);box.querySelector('[data-save]')?.focus();return}
    if(d.rev){const q=L.practice[d.rev],r=notebook.add({skill:c.track,title:`${c.title}${q?' · Q'+(+d.rev+1):''}`,myMistake:q?q[0]:'Lesson marked for review',correction:q?`${q[1][q[2]]}. ${q[3]}`:L.trap,note:s.notes[c.id]||'',sourceModule:'masterclass',attemptId:c.id,questionId:d.rev});return toast(!r.ok?r.message:r.added?'Added to your revision notebook.':'Already in your revision notebook.')}
    if(d.dk||d.check){const k=d.dk||d.check,v=d.dk?+d.a:box.querySelector(`[data-type="${k}"]`).value.trim();if(v==='')return;(s.drills[c.id]=obj(s.drills[c.id]))[k]=v;return redraw(k)}
    if(d.dretry){delete obj(s.drills[c.id])[d.dretry];return redraw(d.dretry)}
    if(d.retry){delete obj(s.practice[c.id])[d.retry];s.retried[c.id]=1;return redraw()}
    if(d.drev){const x=drills(L).find(i=>i.k===d.drev),r=notebook.add({skill:c.track,title:`${c.title} · Drill`,myMistake:x.q.replace(/<[^>]*>/g,' '),correction:x.why.replace(/<[^>]*>/g,''),note:s.notes[c.id]||'',sourceModule:'masterclass',attemptId:c.id,questionId:'drill-'+x.k});return toast(!r.ok?r.message:r.added?'Added to your revision notebook.':'Already in your revision notebook.')}
    if(d.q){const g=s.practice[c.id]=obj(s.practice[c.id]);g[d.q]=+d.a;if(!s.retried[c.id]&&Object.keys(g).length===L.practice.length)s.history[c.id]=[...(Array.isArray(s.history[c.id])?s.history[c.id]:[]),{at:new Date().toISOString(),score:L.practice.filter((x,i)=>g[i]===x[2]).length,total:L.practice.length}].slice(-10)}else if('reset' in d){delete s.practice[c.id];delete s.drills[c.id];delete s.retried[c.id]}else if('done' in d){if(s.done[c.id])delete s.done[c.id];else s.done[c.id]=new Date().toISOString()}else return;
    const ok=save();
    if('done' in d&&s.done[c.id]&&ok){const nx=CLASSES.find(x=>x.track===c.track&&x.no===c.no+1);go('masterclass-'+(nx?nx.id:c.track));scrollTo(0,0);return}
    const y=scrollY;draw();scrollTo(0,y)});
}
