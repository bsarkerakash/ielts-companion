// Pronunciation Academy > Tongue Twisters tab: Challenge Arena, results and the How to Practise guide.
// Saved data goes only through tongue-twisters-store.js. Nothing is recorded or listened to: reps are counted by the learner.
import {TONGUE_TWISTERS} from './tongue-twisters.js';
import {twisterStore,WINDOWS} from './tongue-twisters-store.js';
import {POOLS,inPool,pickTwister,parFor,tier,createRound} from './twister-arena-core.js';
import {audio} from '../pron-audio.js';
import {WATCH_LIST,mountWatch,createBeeper,readVolume,saveVolume} from './twister-watches.js';
import {galleryHtml,createGallery} from './twister-watch-gallery.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const SELF=[['needs-improvement','Needs Improvement'],['fair','Fair'],['clear','Clear']];
const STEPS=[
  ['Listen and read','Play the UK or US voice, then read the line silently and find the target sounds.'],
  ['Shape the sounds','Say the difficult words on their own, slowly, using the articulation tip.'],
  ['Go slow and clean','Say the whole line slowly until you manage three clean repetitions in a row.'],
  ['Build speed','Get a little faster each time. When you slip, drop back to the last speed that was clean.'],
  ['Take the challenge','Run a timed round, count only clean repetitions, then rate your own clarity.']
];

const svg=d=>`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
// One icon per step, in STEPS order.
const ICONS=[
  '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M4 14h3v6H6a2 2 0 0 1-2-2zM20 14h-3v6h1a2 2 0 0 0 2-2z"/>',
  '<path d="M3 12c3-5 6-6 9-3 3-3 6-2 9 3-3 5-6 6-9 6s-6-1-9-6z"/><path d="M3 12h18"/>',
  '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
  '<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5"/>',
  '<circle cx="12" cy="14" r="7"/><path d="M12 14v-4M9 3h6"/>'
];

export const guideHtml=()=>`<details class="pn-gd tt-guide"><summary>How to Practise<small>5 steps and the clean-rep rule</small></summary><div class="pn-gb">
  <ol class="tt-steps">${STEPS.map(([h,d],i)=>`<li><span class="tt-ic">${svg(ICONS[i])}</span><p><em>Step ${i+1}</em><strong>${h}</strong><span>${d}</span></p></li>`).join('')}</ol>
  <div class="tt-notes">
    <section class="tt-note often"><h3>How often</h3><p class="tt-big">3 to 5 <span>times a week</span></p><p class="tt-week" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></p><p>A few short, careful rounds are enough.</p></section>
    <section class="tt-note rule"><h3>Clean-rep rule</h3><p>Count a repetition only if you said the whole text with:</p>
      <ul><li>every word clear</li><li>no swapped or dropped sounds</li><li>no restart</li></ul>
      <p>For a marathon paragraph, one repetition is one full read-through. Choose your total when the timer ends, or switch to <strong>Tap each rep</strong> to count as you go.</p></section>
    <section class="tt-note keep"><h3>A supplement, not a replacement</h3><p>Tongue twisters warm up your mouth and sharpen particular sounds. They do not replace speaking practice or feedback from a teacher, and nothing here is an IELTS score.</p></section>
  </div></div></details>`;

const SPEAKER='<path d="M4 9v6h4l5 4V5L8 9z"/>';
const volumeIcon=v=>svg(SPEAKER+(v<=0?'<path d="M17 9l5 6M22 9l-5 6"/>':v<50?'<path d="M17 9a4 4 0 0 1 0 6"/>':'<path d="M17 9a4 4 0 0 1 0 6M20 6a8 8 0 0 1 0 12"/>'));
const volumeHtml=()=>`<div class="tt-vol" role="group" aria-labelledby="tt-vol-h">
        <p class="tt-vol-head"><strong id="tt-vol-h">Alarm volume</strong><output data-vol-out></output></p>
        <p class="tt-vol-row"><button type="button" class="tt-mute" data-mute></button><input type="range" min="0" max="100" step="5" data-vol aria-label="Alarm volume"><button type="button" class="tt-test" data-test>Test</button></p>
      </div>`;

export function arenaHtml(){
  return `<div class="tt">
  <section class="tt-arena" aria-labelledby="tt-h"><h2 id="tt-h" class="sr">Challenge Arena</h2>
    <div class="tt-opts">
      <label class="tt-field">Time<select data-sec-sel>${WINDOWS.map(s=>`<option value="${s}">${s} seconds</option>`).join('')}</select></label>
      <label class="tt-field">Level<select data-pool-sel>${POOLS.map(([k,l])=>`<option value="${k}">${l} (${inPool(TONGUE_TWISTERS,k).length})</option>`).join('')}</select></label>
    </div>
    <div class="card tt-card">
      <p class="tt-meta"><span class="tag" data-level></span> <span data-focus></span></p>
      <p class="tt-text" data-text></p>
      <p class="tt-row"><button type="button" class="btn sec tt-uk" data-say="en-GB">Listen UK</button><button type="button" class="btn sec tt-us" data-say="en-US">Listen US</button><label class="tt-slow"><input type="checkbox" data-slow> Slow</label><button type="button" class="btn sec" data-new>New Random Twister</button></p>
      <p class="pn-cs" data-audio role="status"></p>
      <p class="tt-tip" data-tip></p>
      <details class="tt-miss"><summary>Common mistakes</summary><ul data-miss></ul></details>
    </div>
    <div class="card tt-play">
      <div class="tt-setup"><div class="pn-fp tt-mode" role="group" aria-label="How to count reps"><button type="button" data-mode="after">Enter total after</button><button type="button" data-mode="tap">Tap each rep</button></div>
      <button type="button" class="tt-choose" data-watch-open aria-haspopup="dialog"><span>Watch<strong data-watch-name></strong></span><b>Change</b></button></div>
      <div class="tt-skin" data-skin hidden></div>
      <div class="tt-watch">
        <svg viewBox="0 0 200 200" aria-hidden="true"><circle class="ticks" cx="100" cy="100" r="94" pathLength="240"/><circle class="track" cx="100" cy="100" r="82"/><circle class="arc" cx="100" cy="100" r="82" pathLength="100" data-bar/></svg>
        <p><strong role="timer"><span data-time></span><small data-ms></small></strong><span>seconds left</span></p>
      </div>
      <div class="tt-nums"><p><strong data-reps aria-live="polite">0</strong><span>clean reps</span></p></div>
      <p class="tt-goal" data-goal></p>
      <p class="tt-row"><button type="button" class="btn tt-rep" data-add>+1 Clean Rep</button><button type="button" class="btn sec" data-undo>-1 Undo</button><button type="button" class="btn" data-toggle>Start</button><button type="button" class="btn sec" data-restart>Reset</button></p>
      <p class="tt-say" data-status role="status"></p>
      ${volumeHtml()}
    </div>
    <div class="card tt-res" data-result hidden></div>
    ${galleryHtml()}
  </section>
  ${guideHtml()}</div>`;
}

const fx=()=>`<span class="tt-fx" aria-hidden="true">${'<i></i>'.repeat(14)}</span>`;
export function resultHtml({reps,par,seconds,best,newBest,firstBest,saved}){
  const cleared=reps>=par, party=cleared||newBest;
  return `${party?fx():''}<h3 tabindex="-1">Results</h3>
    <p><strong>${reps}</strong> clean rep${reps===1?'':'s'} in ${seconds} seconds. Par is ${par}.</p>
    <p class="tt-badges">${cleared?'<span class="tt-badge">Standard Cleared</span>':''}${newBest?'<span class="tt-badge pb">New Personal Best</span>':''}</p>
    <p>App rating: <strong>${tier(reps,par)}</strong> <span class="mute">(from your rep count only; the app does not hear you)</span></p>
    <p>${firstBest?'First result saved as your personal best for this twister and round length.':best?`Personal best: ${best} rep${best===1?'':'s'} in ${seconds} seconds.`:''}</p>
    ${saved?`<fieldset class="tt-self"><legend>How clear did you sound?</legend><div class="pn-fp">${SELF.map(([v,l])=>`<button type="button" data-self="${v}" aria-pressed="false">${l}</button>`).join('')}</div></fieldset>`:'<p class="pn-cs">This result could not be saved on this device.</p>'}
    <p class="pn-cs" data-self-msg role="status"></p>`;
}

// deps are injectable for tests. Returns {hide, show, load, dispose}.
export function bindArena(root,{store=twisterStore,au=audio,list=TONGUE_TWISTERS,now=Date.now,random=Math.random,doc=globalThis.document,win=globalThis,every=(f,ms)=>setInterval(f,ms/5),cancel=h=>clearInterval(h),beeper=createBeeper()}={}){
  const $=s=>root.querySelector(s), $$=s=>[...root.querySelectorAll(s)];
  const pref=store.read().data.preferences;
  let mode='after';try{if(globalThis.localStorage?.getItem('ttCountMode')==='tap')mode='tap'}catch{}
  let pool=pref.difficulty, seconds=pref.seconds, cur=pickTwister(list,pool,null,random), timer=null, shown=true, attempt=null, warned=false;
  const round=createRound(seconds,now);
  const say=m=>{$('[data-status]').textContent=m};
  const stopTimer=()=>{if(timer!==null){cancel(timer);timer=null}};
  const startTimer=()=>{stopTimer();timer=every(frame,200)};
  const bestOf=()=>store.read().data.personalBests[cur.id]?.[seconds]?.reps||0;

  let volume=readVolume(), lastVolume=volume||60;
  function showVolume(){
    const range=$('[data-vol]');if(!range)return;
    range.value=String(volume);range.style?.setProperty('--v',volume+'%');
    $('[data-vol-out]').textContent=volume?volume+'%':'Muted';
    const m=$('[data-mute]');m.innerHTML=volumeIcon(volume);m.setAttribute('aria-label',volume?'Mute alarm':'Unmute alarm');m.setAttribute('aria-pressed',!volume);
    $('[data-test]').disabled=!volume;
  }
  function setVolume(v){volume=v;if(v)lastVolume=v;saveVolume(v);showVolume()}
  let watch='classic',skin=null;try{watch=globalThis.localStorage?.getItem('ttWatch')||watch}catch{}
  const gal=$('[data-gallery]'),gallery=gal?createGallery(gal,{win,seconds:()=>seconds}):null;
  function pickWatch(id){
    const box=$('[data-skin]'),dial=$('.tt-watch'),label=$('[data-watch-name]');
    watch=WATCH_LIST.some(w=>w[0]===id)?id:'classic';
    if(label)label.textContent=WATCH_LIST.find(w=>w[0]===watch)[1];
    skin=box?mountWatch(box,watch):null;
    try{localStorage.setItem('ttSeconds',seconds);dispatchEvent(new Event('ielts:watch'))}catch{}
    if(box)box.hidden=!skin;
    if(dial)dial.hidden=!!skin;
  }
  function clock(){
    const ms=round.msLeft();
    const cs=Math.ceil(ms/10);
    try{if(localStorage.getItem('ttSeconds')!==String(seconds)){localStorage.setItem('ttSeconds',seconds);dispatchEvent(new Event('ielts:watch'))}}catch{}
    $('[data-time]').textContent=String(Math.floor(cs/100)).padStart(2,'0');
    $('[data-ms]').textContent='.'+String(cs%100).padStart(2,'0');
    $('[data-bar]').style.strokeDashoffset=String(100-ms/(seconds*10));
    skin?.(cs/100,seconds);
    $('.tt-watch')?.classList.toggle('low',round.status!=='idle'&&ms<=10000);
  }
  function controls(){
    const s=round.status, busy=s==='running'||s==='paused';
    $('[data-reps]').textContent=round.reps;
    const tap=mode==='tap';
    $('[data-add]').hidden=$('[data-undo]').hidden=!tap;
    $('[data-reps]').parentElement.hidden=!tap;
    $$('[data-mode]').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.mode===mode);b.disabled=busy});
    $('[data-add]').disabled=s!=='running';
    $('[data-undo]').disabled=!busy||!round.reps;
    const w=$('.tt-watch');w?.classList.toggle('spin',s!=='idle');w?.classList.toggle('hold',s!=='running');
    const t=$('[data-toggle]');t.textContent=s==='running'?'Pause':s==='paused'?'Resume':'Start';t.disabled=s==='done';
    $$('[data-sec-sel],[data-pool-sel]').forEach(b=>{b.disabled=busy});
    clock();
  }
  function goal(){const best=bestOf();$('[data-goal]').textContent=`Par: ${parFor(cur,seconds)} clean reps in ${seconds} seconds.`+(best?` Your best: ${best}.`:'')}
  function options(){
    $('[data-sec-sel]').value=String(seconds);
    $('[data-pool-sel]').value=pool;
  }
  function twister(){
    $('[data-level]').textContent=POOLS.find(p=>p[0]===cur.difficulty)[1];
    $('[data-focus]').textContent='Focus: '+cur.ipaFocus;
    $('[data-text]').textContent=cur.text;
    $('[data-text]').className='tt-text'+(cur.format==='paragraph'?' para':'');
    $('[data-tip]').textContent=cur.articulationTip;
    $('[data-miss]').innerHTML=cur.commonMistakes.map(m=>`<li>${esc(m)}</li>`).join('');
    $('[data-audio]').textContent='';
  }
  // Back to a fresh round; an unfinished one is not saved.
  function clear(msg=''){stopTimer();round.reset(seconds);attempt=null;warned=false;const r=$('[data-result]');r.hidden=true;r.innerHTML='';goal();controls();say(msg)}

  function finish(){
    stopTimer();au.stop();clock();beeper.beep();
    if(mode!=='after')return record();
    const box=$('[data-result]');
    box.innerHTML=`<h3 tabindex="-1">Time is up. How many clean reps did you say?</h3><div class="tt-pick">${Array.from({length:16},(_,n)=>`<button type="button" data-count="${n}">${n}</button>`).join('')}</div><p class="tt-row"><label>More than 15 <input type="number" min="16" max="999" inputmode="numeric" data-more></label><button type="button" class="btn sec" data-more-save>Save</button></p>`;
    box.hidden=false;controls();say('Time is up. Choose your total.');
    if(shown){box.querySelector('h3')?.focus?.();box.scrollIntoView?.({block:'nearest'})}
  }
  function record(){
    const par=parFor(cur,seconds), before=bestOf(), r=store.recordAttempt({twisterId:cur.id,seconds,reps:round.reps});
    attempt=r.ok?r.id:null;
    const box=$('[data-result]');
    box.innerHTML=resultHtml({reps:round.reps,par,seconds,saved:r.ok,best:Math.max(before,r.ok?round.reps:0),newBest:r.ok&&before>0&&round.reps>before,firstBest:r.ok&&!before&&round.reps>0});
    box.hidden=false;controls();goal();say('Time is up.');
    if(shown)box.querySelector('h3')?.focus?.();
  }
  function frame(){
    if(!root.isConnected)return dispose();
    if(round.tick())return finish();
    clock();
    if(!warned&&round.status==='running'&&round.msLeft()<=10000){warned=true;say('10 seconds left.')}
  }
  function hold(){if(round.pause('auto')){stopTimer();controls();say('Paused while you were away.')}else frame0()}
  // Time can run out between two ticks; finish it instead of pausing at zero.
  function frame0(){if(round.tick())finish()}
  function back(){if(shown&&!doc?.hidden&&round.autoResume()){startTimer();controls();say('Resumed.')}}

  root.addEventListener('click',async e=>{
    const b=e.target.closest('button');if(!b||!root.contains(b)||b.disabled)return;
    const d=b.dataset;
    if('watchOpen' in d){gallery?.open(watch,b,$('.tt-arena'))}
    else if('galClose' in d)gallery?.close();
    else if('pick' in d){try{globalThis.localStorage?.setItem('ttWatch',d.pick)}catch{}pickWatch(d.pick);clock();gallery?.close()}
    else if('add' in d){if(round.add())controls();else frame0()}
    else if('mute' in d)setVolume(volume?0:lastVolume)
    else if('test' in d){beeper.unlock();beeper.beep()}
    else if('mode' in d){mode=d.mode;try{globalThis.localStorage?.setItem('ttCountMode',mode)}catch{}clear()}
    else if('count' in d){if(round.setReps(+d.count))record()}
    else if('moreSave' in d){const n=Number($('[data-more]').value);if(Number.isInteger(n)&&n>15&&round.setReps(n))record();else say('Enter a whole number from 16 to 999.')}
    else if('undo' in d){if(round.undo())controls();else frame0()}
    else if('toggle' in d){
      if(round.status==='running'){if(round.pause()){stopTimer();controls();say('Paused.')}else frame0()}
      else if(round.start()){beeper.unlock();au.stop();startTimer();controls();say('Go.')}
    }
    else if('restart' in d)clear('Round reset.');
    else if('new' in d){au.stop();cur=pickTwister(list,pool,cur.id,random);twister();clear('New twister.')}
    else if('say' in d){
      const r=await au.play({kind:'sentence',text:cur.text,accent:d.say,btn:b,rate:$('[data-slow]').checked?.7:.9});
      $('[data-audio]').textContent=r.notice||'';
    }
    else if('self' in d&&attempt){
      const r=store.assess(attempt,d.self);
      if(r.ok)$$('[data-self]').forEach(x=>x.setAttribute('aria-pressed',x===b));
      $('[data-self-msg]').textContent=r.ok?'Self-assessment saved.':'Could not save on this device.';
    }
  });

  root.addEventListener('change',e=>{
    const t=e.target;
    if(t.matches('[data-sec-sel]')){seconds=+t.value;store.setPreferences({seconds});options();clear()}
    else if(t.matches('[data-pool-sel]')){au.stop();pool=t.value;store.setPreferences({difficulty:pool});cur=pickTwister(list,pool,cur.id,random);options();twister();clear()}
  });
  root.addEventListener('input',e=>{if(e.target.matches('[data-vol]'))setVolume(+e.target.value)});
  const onVis=()=>doc.hidden?hold():back();
  const onRoute=()=>{if(!root.isConnected||win.location?.hash.slice(1)!=='pronunciation')dispose()};
  function dispose(){stopTimer();gallery?.close();win.removeEventListener?.('resize',onResize);doc?.removeEventListener?.('visibilitychange',onVis);win.removeEventListener?.('hashchange',onRoute)}
  const onResize=()=>gallery?.close();win.addEventListener?.('resize',onResize);
  doc?.addEventListener?.('visibilitychange',onVis);win.addEventListener?.('hashchange',onRoute);
  // Puts a chosen twister into the arena (from the Practice Library). Asks before dropping a round in progress.
  function load(id){
    const t=list.find(x=>x.id===id);if(!t)return false;
    if((round.status==='running'||round.status==='paused')&&!win.confirm?.('A round is in progress. Load this twister and end that round without saving it?'))return false;
    au.stop();cur=t;if(!inPool([t],pool).length)pool='all';
    options();twister();clear('Loaded from the library.');return true;
  }
  pickWatch(watch);showVolume();options();twister();clear();
  return {load,hide(){shown=false;gallery?.close();hold()},show(){shown=true;back()},dispose};
}
