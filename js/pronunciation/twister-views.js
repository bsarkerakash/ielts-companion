// Tongue Twisters tab: the three views (Challenge, Practice Library, My Performance).
// Library and Performance only read saved data; rounds and self-assessments are written by twister-arena.js.
import {TONGUE_TWISTERS} from './tongue-twisters.js';
import {twisterStore,WINDOWS} from './tongue-twisters-store.js';
import {POOLS,parFor} from './twister-arena-core.js';
import {STAGES,stage,filterLibrary,performance} from './twister-stats-core.js';
import {arenaHtml,bindArena,SELF} from './twister-arena.js';
import {PHONEMES} from '../pron-data.js';
import {audio} from '../pron-audio.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const SYMBOLS=Object.fromEntries(PHONEMES.map(p=>[p.id,p.ipa]));
const LEVEL=Object.fromEntries(POOLS);
const VIEWS=[['challenge','Challenge'],['library','Practice Library'],['performance','My Performance']];
const pills=(attr,label,items)=>`<div class="pn-fp" role="group" aria-label="${label}">${items.map(([k,l])=>`<button type="button" data-${attr}="${k}" aria-pressed="${k==='all'}">${l}</button>`).join('')}</div>`;

function card(t){
  return `<details class="card tt-item" data-id="${t.id}"><summary><span class="tt-sum">${esc(t.format==='paragraph'?t.text.split(/(?<=[.!?])\s/)[0]+' …':t.text)}</span><span class="tt-tags"><span class="tag">${LEVEL[t.difficulty]}</span> <span class="tt-stage" data-stage></span></span></summary>
    <div class="tt-body">${t.format==='paragraph'?`<p class="tt-full">${esc(t.text)}</p>`:''}
    <p class="tt-row"><button type="button" class="btn sec tt-uk" data-play="en-GB">Listen UK</button><button type="button" class="btn sec tt-us" data-play="en-US">Listen US</button><label class="tt-slow"><input type="checkbox" data-slow> Slow</label><button type="button" class="btn" data-load>Load into Challenge</button></p>
    <p class="pn-cs" data-msg role="status"></p>
    <dl class="pn-vd"><dt>IPA focus</dt><dd>${esc(t.ipaFocus)}</dd><dt>Target sounds</dt><dd>${t.targetSounds.map(id=>`/${esc(SYMBOLS[id])}/`).join(' ')}</dd><dt>Tip</dt><dd>${esc(t.articulationTip)}</dd><dt>Common mistakes</dt><dd>${t.commonMistakes.map(esc).join('; ')}</dd></dl>
    <table class="tt-table"><thead><tr><th scope="col">Round</th>${WINDOWS.map(s=>`<th scope="col">${s}s</th>`).join('')}</tr></thead><tbody><tr><th scope="row">Par</th>${WINDOWS.map(s=>`<td>${parFor(t,s)}</td>`).join('')}</tr><tr><th scope="row">Your best</th>${WINDOWS.map(s=>`<td data-pr="${s}">–</td>`).join('')}</tr></tbody></table></div></details>`;
}
export const libraryHtml=(list=TONGUE_TWISTERS)=>`<h2>Practice Library</h2>
  <div class="tt-filters"><label class="sr" for="tt-q">Search twisters by word, sound symbol, tip or mistake</label><input id="tt-q" type="search" data-lq placeholder="Search: sheep, θ, lips…" autocomplete="off" maxlength="40">
  ${pills('level','Level',POOLS)}
  <label class="tt-sel">Mastery <select data-mastery><option value="all">All stages</option>${STAGES.map(s=>`<option>${s}</option>`).join('')}</select></label></div>
  <p class="pn-fc" data-lcount role="status"></p>
  <p class="tt-note">Mastery: <b>Practising</b> = tried; <b>Cleared</b> = par reached in one round length; <b>Mastered</b> = par reached in 30, 45 and 60 seconds.</p>
  <div class="tt-list">${list.map(card).join('')}</div>
  <p class="pn-em" data-none hidden>No twisters match. Change the search or filters.</p>`;

export const performanceHtml=()=>`<h2>My Performance</h2>
  <div class="tt-filters">${pills('dur','Round length',[['all','All lengths'],...WINDOWS.map(s=>[String(s),s+'s'])])}${pills('tier','Level',POOLS)}</div>
  <div data-report></div>`;

const clarityName=v=>SELF.find(x=>x[0]===v)?.[1]||'Not rated';
const short=t=>t.text.length>60?t.text.slice(0,57).trimEnd()+'…':t.text;
const changeText=r=>r.change===null?'First saved run':r.change===0?`Same as last (${r.previous})`:`${r.change>0?'Up':'Down'} ${Math.abs(r.change)} from ${r.previous}`;
const when=at=>new Date(at).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const tile=(v,l)=>`<li><strong>${v}</strong><span>${l}</span></li>`;

export function reportHtml(p,seconds='all'){
  const cols=seconds==='all'?WINDOWS:[seconds];
  const bests=p.bests.length?`<h3>Personal bests</h3><p class="tt-note">All-time, in clean reps.</p><div class="tt-scroll"><table class="tt-table"><thead><tr><th scope="col">Twister</th>${cols.map(s=>`<th scope="col">${s}s</th>`).join('')}</tr></thead><tbody>${p.bests.map(x=>`<tr><th scope="row">${esc(short(x.twister))}</th>${cols.map(s=>`<td>${x.best[s]?x.best[s].reps:'–'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'';
  if(!p.count)return `<p class="pn-em">No saved runs for this filter yet. Finish a timed round in Challenge to see your results here.</p>${bests}`;
  const last=p.runs[0];
  return `<p class="tt-note">Based on your saved runs (the latest 50 are kept).</p>
    <ul class="tt-tiles">${tile(p.count,'Runs')}${tile(p.avgPct+'%','Average of par')}${tile(p.cleared,'Runs at or above par')}${p.avgReps.map(x=>tile(+x.avg.toFixed(1),`Average reps, ${x.seconds}s`)).join('')}</ul>
    <h3>Latest run</h3><p>${esc(short(last.twister))} (${last.seconds}s): <b>${last.reps}</b> reps. ${changeText(last)}.</p>
    <div class="tt-two"><div><h3>Best twister</h3><p>${esc(short(p.best.twister))} <span class="mute">${p.best.pct}% of par, ${p.best.runs} run${p.best.runs===1?'':'s'}</span></p></div>
    <div><h3>Hardest twister</h3><p>${p.hardest?`${esc(short(p.hardest.twister))} <span class="mute">${p.hardest.pct}% of par, ${p.hardest.runs} run${p.hardest.runs===1?'':'s'}</span>`:'<span class="mute">Not enough difference between twisters to say yet.</span>'}</p></div></div>
    <h3>Clarity (your own ratings)</h3><ul class="tt-clar">${[...SELF,['unrated','Not rated']].map(([k,l])=>`<li><span>${l}</span><span class="tt-bar" aria-hidden="true"><i style="width:${p.clarity[k]/p.count*100}%"></i></span><b>${p.clarity[k]}</b></li>`).join('')}</ul>
    ${bests}
    <h3>Run history</h3><div class="tt-scroll"><table class="tt-table"><thead><tr><th scope="col">Twister</th><th scope="col">When</th><th scope="col">Round</th><th scope="col">Reps / par</th><th scope="col">Compared with last</th><th scope="col">App rating</th><th scope="col">Clarity</th></tr></thead>
    <tbody>${p.runs.map(r=>`<tr><th scope="row">${esc(short(r.twister))}</th><td>${when(r.at)}</td><td>${r.seconds}s</td><td>${r.reps} / ${r.par}</td><td>${changeText(r)}</td><td>${r.rating}</td><td>${clarityName(r.clarity)}</td></tr>`).join('')}</tbody></table></div>`;
}

export const twistersHtml=()=>`<div class="ttm">
  <div class="pn-fp tt-views" role="group" aria-label="Tongue Twisters view">${VIEWS.map(([k,l],i)=>`<button type="button" data-view="${k}" aria-pressed="${!i}">${l}</button>`).join('')}</div>
  <div data-pane="challenge">${arenaHtml()}</div>
  <div class="tt-lib" data-pane="library" hidden>${libraryHtml()}</div>
  <div class="tt-perf" data-pane="performance" hidden>${performanceHtml()}</div></div>`;

// deps are passed on to the arena. Returns {hide, show}: called when the Pronunciation sub-tab changes.
export function bindTwisters(root,deps={}){
  const {store=twisterStore,au=audio,list=TONGUE_TWISTERS}=deps;
  const $=s=>root.querySelector(s), $$=s=>[...root.querySelectorAll(s)];
  const arena=bindArena($('.tt'),{...deps,store,au,list});
  const lib={q:'',level:'all',mastery:'all'}, perf={seconds:'all',level:'all'};
  let view='challenge', tabShown=true;
  const press=(attr,value)=>$$(`[data-${attr}]`).forEach(b=>b.setAttribute('aria-pressed',b.dataset[attr]===String(value)));
  const warning=status=>status==='damaged'?'Your saved twister data could not be read, so it shows as empty.':status==='newer'?'Your saved data is from a newer version of the app. Update to see it.':'';

  function drawLibrary(){
    const {data,status}=store.read(), ok=new Set(filterLibrary(list,data,lib,SYMBOLS));
    for(const c of $$('.tt-item')){
      const t=list.find(x=>x.id===c.dataset.id);
      c.hidden=!ok.has(t.id);
      c.querySelector('[data-stage]').textContent=stage(t,data);
      for(const s of WINDOWS)c.querySelector(`[data-pr="${s}"]`).textContent=data.personalBests[t.id]?.[s]?.reps??'–';
    }
    $('[data-none]').hidden=ok.size>0;
    $('[data-lcount]').textContent=warning(status)||`Showing ${ok.size} of ${list.length} twisters.`;
  }
  function drawPerformance(){
    const {data,status}=store.read(), note=warning(status);
    $('[data-report]').innerHTML=(note?`<p class="pn-cs">${note}</p>`:'')+reportHtml(performance(list,data,perf),perf.seconds);
  }
  function open(next){
    view=next;au.stop();try{globalThis.history?.replaceState({...globalThis.history.state,ttView:view},'')}catch{}press('view',view);
    $$('[data-pane]').forEach(p=>{p.hidden=p.dataset.pane!==view});
    if(view==='library')drawLibrary();
    if(view==='performance')drawPerformance();
    if(view==='challenge'&&tabShown)arena.show();else arena.hide();
  }

  // The arena has its own click handler on .tt; everything here is outside that element.
  root.addEventListener('click',async e=>{
    const b=e.target.closest('button');if(!b||b.closest('.tt'))return;
    const d=b.dataset;
    if('view' in d)open(d.view);
    else if('level' in d){lib.level=d.level;press('level',d.level);drawLibrary()}
    else if('dur' in d){perf.seconds=d.dur==='all'?'all':+d.dur;press('dur',d.dur);drawPerformance()}
    else if('tier' in d){perf.level=d.tier;press('tier',d.tier);drawPerformance()}
    else if('load' in d){
      if(arena.load(b.closest('.tt-item').dataset.id)){open('challenge');$('[data-pane=challenge]').scrollIntoView?.({block:'start'})}
    }
    else if('play' in d){
      const c=b.closest('.tt-item'), t=list.find(x=>x.id===c.dataset.id);
      const r=await au.play({kind:'sentence',text:t.text,accent:d.play,btn:b,rate:b.parentElement.querySelector('[data-slow]')?.checked?.7:.9});
      c.querySelector('[data-msg]').textContent=r.notice||'';
    }
  });
  $('[data-lq]').addEventListener('input',e=>{lib.q=e.target.value;drawLibrary()});
  $('[data-mastery]').addEventListener('change',e=>{lib.mastery=e.target.value;drawLibrary()});

  // Come back to the same view after a reload.
  try{const v=globalThis.history?.state?.ttView;if(v&&v!=='challenge'&&VIEWS.some(x=>x[0]===v))open(v)}catch{}
  return {
    hide(){tabShown=false;arena.hide()},
    show(){tabShown=true;if(view==='challenge')arena.show();else if(view==='library')drawLibrary();else drawPerformance()},
    open,dispose:arena.dispose
  };
}
