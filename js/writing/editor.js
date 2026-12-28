// Writing editor: computer-delivered style Exam Mode and the Practice workspace. Rules live in engine.js and store.js.
// Exam Mode markup never contains hints, outlines, model answers, vocabulary or the reference panel.
import {writingStore as store} from './db-store.js';
import {createDraftSaver,recoverJournal,hasWork} from './store.js';
import * as E from './engine.js';
import {visualHtml,bindVisualFallback,esc} from './visual.js';
import {openWritingReview} from './review.js';
import {enterSub} from '../nav.js';
import {TASKS} from '../qbank/writing/index.js';

const PREFS='ielts_writing_display_v1';
const DEF={size:1,contrast:'standard',split:50,spell:{exam:false,practice:true}};
const prefs=()=>{try{const p=JSON.parse(localStorage.getItem(PREFS))||{};return {...DEF,...p,spell:{...DEF.spell,...p.spell}}}catch{return structuredClone(DEF)}};
const SIZES=['15px','17px','19px','22px'];
const CONTRASTS=[['standard','Standard'],['bw','Black on white'],['wb','White on black'],['yb','Yellow on black']];
let current=null,opening=false; // only one studio can be open

export async function mountStudio(s){
  if(opening)return;
  opening=true;
  try{return await mount(s)}finally{opening=false}
}
async function mount(s){
  current?.destroy();
  const exam=s.mode==='exam',P=prefs(),el=s.el;
  const goBack=()=>s.back?.();
  try{await recoverJournal(store)}catch{}
  if(await store.getAttempt(s.attemptId)){await store.discardDraft(s.mode,s.questionId,s.attemptId);return openWritingReview(s.attemptId,{el,back:goBack})}
  const saved=await store.getDraft(s.mode,s.questionId,s.attemptId);

  const responses=Object.fromEntries(s.tasks.map(t=>[t.id,{text:saved?.responses[t.id]?.text||'',notes:saved?.responses[t.id]?.notes||''}]));
  const plans=Object.fromEntries(s.tasks.map(t=>[t.id,{...saved?.plans?.[t.id]}]));
  let timer=saved?.timer?E.restore(saved.timer):null;
  let task=s.tasks.find(t=>t.id===saved?.activeTask)||s.tasks[0];
  const hist=Object.fromEntries(s.tasks.map(t=>[t.id,E.createHistory(responses[t.id].text)]));

  const root=document.createElement('div');
  root.className=`lib wx ${exam?'wx-exam':'wx-practice'}`;
  document.body.append(root);document.body.classList.add('wx-open');
  const $=q=>root.querySelector(q),$$=q=>[...root.querySelectorAll(q)];
  const ac=new AbortController(),on=(t,type,fn)=>t?.addEventListener(type,fn,{signal:ac.signal});
  let tick=0,finished=false,dead=false,handOff=false,leaving=false,ready=false,lastSave=Date.now(),saver=null;

  const destroy=()=>{
    if(dead)return;dead=true;clearInterval(tick);ac.abort();
    if(document.fullscreenElement===root)document.exitFullscreen().catch(()=>{});
    root.remove();document.body.classList.remove('wx-open');if(current?.destroy===destroy)current=null;
  };
  current={destroy};

  const applyPrefs=()=>{
    root.style.setProperty('--wx-size',SIZES[P.size]);root.style.setProperty('--wx-split',P.split+'%');
    if(exam||P.contrast!=='standard')root.dataset.contrast=P.contrast;else delete root.dataset.contrast;
    $$('.wx-answer').forEach(a=>a.spellcheck=P.spell[s.mode]);
    try{localStorage.setItem(PREFS,JSON.stringify(P))}catch{}
  };

  /* ---------- saving ---------- */
  const setStatus=state=>{const x=$('#wx-save');if(x){x.textContent={saving:'Saving…',saved:'Saved',error:'Not saved. Copy your answer now.'}[state];x.dataset.s=state}};
  saver=createDraftSaver(store,{onState:setStatus});
  const draft=()=>({questionId:s.questionId,attemptId:s.attemptId,mode:s.mode,responses,plans,activeTask:task.id,custom:s.custom,
    timer:timer&&{...timer,lastSeenAt:Date.now()},elapsedSeconds:Math.round(E.elapsedMs(timer)/1000)});
  const save=()=>{if(ready&&!finished){lastSave=Date.now();saver.schedule(draft())}};
  const saveNow=()=>{save();return saver.flush()};

  /* ---------- dialogs (inside the root so they also show in full screen) ---------- */
  // A fresh <dialog> each time, so a late close event from an earlier one can never answer a new question.
  function ask(title,body,buttons){
    $$('dialog').forEach(x=>x.close());
    const d=document.createElement('dialog');d.setAttribute('aria-label',title);
    d.innerHTML=`<div class="dh"><div><h2>${esc(title)}</h2></div><button type="button" data-v="" aria-label="Close">✕</button></div><div class="db">${body}</div><div class="df">${buttons.map(([v,l,c])=>`<button type="button" class="${c||'clr'}" data-v="${v}">${l}</button>`).join('')}</div>`;
    root.append(d);d.showModal();
    return new Promise(res=>{
      d.onclick=e=>{const b=e.target.closest('[data-v]');if(b){d.returnValue=b.dataset.v;d.close()}};
      d.oncancel=()=>{d.returnValue=''};
      d.addEventListener('close',()=>{d.remove();res(d.returnValue||'')},{once:true,signal:ac.signal});
    });
  }

  /* ---------- leaving ---------- */
  const exit=async()=>{
    if(timer&&!exam)timer=E.pause(timer);
    await saveNow();leaving=true;history.back();
  };
  const confirmExit=async()=>{
    if(!ready||finished||!exam)return ready&&!finished?exit():(leaving=true,history.back());
    const v=await ask('Leave the test?','<p>Your answer is saved. <b>The exam timer keeps running</b> while you are away, and you can resume from the Writing Studio.</p>',[['','Stay in test','go'],['leave','Save and leave'],['discard','Discard this attempt','clr danger']]);
    if(v==='leave')return exit();
    if(v==='discard'){finished=true;saver.cancel();await saver.flush();await store.discardDraft(s.mode,s.questionId,s.attemptId);leaving=true;history.back()}
  };
  enterSub();
  on(window,'popstate',()=>{
    if(handOff){destroy();openWritingReview(s.attemptId,{el,back:goBack});return}
    if(leaving||!ready){destroy();goBack();return}
    if(finished){enterSub();return} // submitting: ignore Back until it has finished
    enterSub();confirmExit(); // device or browser Back: stay until the person chooses
  });
  on(window,'hashchange',()=>{saveNow();destroy()});

  /* ---------- start screen ---------- */
  if(!timer){
    const full=s.kind==='full',min=Math.round((s.timeLimitSeconds||s.tasks.reduce((n,t)=>n+t.estimatedMinutes,0)*60)/60);
    root.innerHTML=`<div class="wx-start"><h1>Academic Writing: ${esc(s.title)}</h1>
      ${exam?`<ul><li>${full?'Two tasks share one 60-minute timer. Spend about 20 minutes on Task 1 and 40 minutes on Task 2. Task 2 carries more marks.':`One ${TASKS[task.task].label} answer of at least ${task.minWords} words.`}</li>
        <li>The timer keeps running if you switch apps or leave the test. When it reaches zero, your answer is submitted.</li><li>No hints or corrections are given.</li></ul>
        ${full?'<p><b>Time allowed: 60 minutes</b></p>':`<label>Time allowed (minutes)<input type="number" id="wx-min" min="5" max="120" value="${min}"></label>`}`
      :`<p>Practise with a planning scratchpad and a reference panel. Timing is optional.</p>
        ${full?`<label>What to practise<select id="wx-part"><option value="">Full test (Task 1 and Task 2)</option>${s.tasks.map((t,i)=>`<option value="${i}">Task ${i+1} only: ${esc(t.title)}</option>`).join('')}</select></label>`:''}
        <label>Timing<select id="wx-type"><option value="none">Untimed</option><option value="stopwatch">Stopwatch</option><option value="countdown">Countdown</option></select></label>
        <label hidden>Minutes<input type="number" id="wx-min" min="1" max="180" value="${min}"></label>`}
      <p class="wx-row"><button type="button" class="clr" data-act="cancel">Cancel</button><button type="button" class="go" data-act="start">${exam?'Start test':'Start writing'}</button></p></div>`;
    applyPrefs();
    opening=false;
    on($('#wx-type'),'change',e=>$('#wx-min').parentElement.hidden=e.target.value!=='countdown');
    on($('#wx-part'),'change',e=>{const t=s.tasks[e.target.value];$('#wx-min').value=e.target.value===''?min:t.estimatedMinutes});
    const chosen=await new Promise(res=>{
      $('[data-act=start]').onclick=()=>{
        const type=exam?'exam':$('#wx-type').value,m=s.kind==='full'&&exam?60:Number($('#wx-min')?.value||min);
        if((type==='exam'||type==='countdown')&&!(m>=1&&m<=180))return $('#wx-min').focus();
        res([type,Math.round(m*60),$('#wx-part')?.value||'']);
      };
      $('[data-act=cancel]').onclick=()=>{leaving=true;history.back()};
    });
    const [type,seconds,part]=chosen;let prior=null;
    if(part!==''){
      // One task from a full test: continue as a normal single-task session, picking up that task's draft if there is one.
      const t=s.tasks[+part];
      prior=(await store.drafts()).find(x=>x.mode===s.mode&&x.questionId===t.id)||null;
      for(const x of s.tasks)if(x!==t){delete responses[x.id];delete plans[x.id];delete hist[x.id]}
      Object.assign(s,{kind:'task',questionId:t.id,title:t.title,tasks:[t]});task=t;
      if(prior){
        s.attemptId=prior.attemptId;
        Object.assign(responses[t.id],prior.responses[t.id]);Object.assign(plans[t.id],prior.plans?.[t.id]);
        hist[t.id]=E.createHistory(responses[t.id].text);
      }
    }
    timer=prior?.timer?E.resume(E.restore(prior.timer)):E.newTimer(type,seconds);
  }else timer=E.resume(timer);

  /* ---------- workspace ---------- */
  const tn=t=>t.task==='task1'?'Task 1':'Task 2';
  const reference=async()=>{
    const {CHECKLIST,DEVICES}=await import('./reference.js');
    return Object.fromEntries(s.tasks.map(t=>[t.id,`<details class="wx-fold"><summary>Reference panel</summary><h3>Band 8+ checklist</h3>
      ${[...CHECKLIST[t.task],...CHECKLIST.both].map(([h,items])=>`<h4>${h}</h4><ul class="wx-check">${items.map(i=>`<li><label><input type="checkbox"> ${i}</label></li>`).join('')}</ul>`).join('')}
      <h3>Cohesive devices</h3><dl>${DEVICES[t.task].map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl><p class="wx-muted">Use only the links your ideas need.</p></details>`]));
  };
  const refs=exam?{}:await reference();
  if(dead)return;
  const question=t=>`<section data-q="${t.id}"><p class="wx-ins">You should spend about ${TASKS[t.task].minutes} minutes on this task.</p>
    <div class="wx-prompt">${esc(t.promptText)}</div><p>${esc(t.instructions)}</p><p>Write at least <b>${t.minWords}</b> words.</p>
    ${t.visualAsset?`${visualHtml(t.visualAsset)}<button type="button" class="clr" data-act="zoom">Enlarge picture</button>`:''}${refs[t.id]||''}</section>`;
  const answer=t=>`<section data-a="${t.id}">${exam?'':`<details class="wx-fold wx-plan"><summary>Planning scratchpad (not part of your answer)</summary>${E.PLAN_FIELDS[t.task].map(([k,l])=>`<label>${l}<textarea rows="2" data-plan="${k}" maxlength="5000">${esc(plans[t.id][k]||'')}</textarea></label>`).join('')}</details>`}
    <textarea class="wx-answer" maxlength="20000" aria-label="Your answer for ${tn(t)}" autocomplete="off" autocorrect="${exam?'off':'on'}" autocapitalize="sentences"></textarea></section>`;

  root.innerHTML=`<header class="wx-head"><div class="wx-id"><b>Academic Writing</b><span>${esc(s.title)}</span></div>
      <div class="wx-time"><span id="wx-clock" role="timer"></span>${!exam&&timer.type!=='none'?'<button type="button" data-act="pause">Pause</button>':''}</div>
      <div class="wx-tools"><button type="button" data-act="help">Help</button><button type="button" data-act="settings">Settings</button>${document.fullscreenEnabled?'<button type="button" data-act="full">Full screen</button>':''}<button type="button" data-act="exit">${exam?'Leave':'Save and close'}</button></div></header>
    <div class="wx-band"><b id="wx-task"></b><button type="button" data-act="q" aria-expanded="true">Hide question</button></div>
    <p class="wx-alert" role="alert" hidden></p>
    <div class="wx-main"><div class="wx-q" tabindex="0" role="region" aria-label="Question">${s.tasks.map(question).join('')}</div>
      <div class="wx-split" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Resize question and answer" aria-valuemin="30" aria-valuemax="70"></div>
      <div class="wx-a">${exam?'':`<div class="wx-bar"><button type="button" class="clr" data-act="undo">Undo</button><button type="button" class="clr" data-act="redo">Redo</button><button type="button" class="clr" data-act="copy">Copy prompt and draft</button><button type="button" class="clr" data-act="spell" aria-pressed="${P.spell.practice}">Spellcheck</button><button type="button" class="clr" data-act="reset">Reset task</button></div>`}
        ${s.tasks.map(answer).join('')}
        <div class="wx-count">${exam?'<span class="wx-touch"><button type="button" class="clr" data-act="undo">Undo</button><button type="button" class="clr" data-act="redo">Redo</button></span>':''}<span id="wx-words"></span><span id="wx-wstate"></span><span id="wx-save" role="status">Saved</span></div></div></div>
    <footer class="wx-foot"><div class="wx-tabs" role="group" aria-label="Task">${s.tasks.map(t=>`<button type="button" data-task="${t.id}">${tn(t)} <small></small></button>`).join('')}</div><button type="button" class="go" data-act="submit">${exam?'Finish and submit':'Submit'}</button></footer>
    <div class="wx-sr" aria-live="assertive"></div>`;
  s.tasks.forEach(t=>$(`[data-a="${t.id}"] .wx-answer`).value=responses[t.id].text);
  bindVisualFallback(root);applyPrefs();ready=true;

  const area=()=>$(`[data-a="${task.id}"] .wx-answer`);
  const counts=()=>{
    const w=E.wordStatus(responses[task.id].text,task.task,task.minWords);
    $('#wx-words').textContent=`Words: ${w.n}. ${tn(task)} minimum: ${task.minWords} words`;
    $('#wx-wstate').textContent=w.label;$('#wx-wstate').dataset.k=w.key;
    s.tasks.forEach(t=>$(`[data-task="${t.id}"] small`).textContent=`${E.wordStatus(responses[t.id].text,t.task,t.minWords).n} words`);
    $$('[data-act=undo]').forEach(b=>b.disabled=!hist[task.id].canUndo);$$('[data-act=redo]').forEach(b=>b.disabled=!hist[task.id].canRedo);
  };
  const show=id=>{
    task=s.tasks.find(t=>t.id===id);
    $$('[data-q],[data-a]').forEach(x=>x.hidden=(x.dataset.q||x.dataset.a)!==id);
    $$('[data-task]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.task===id));
    $('#wx-task').textContent=s.kind==='full'?`${tn(task)} of 2`:tn(task);
    counts();
  };
  show(task.id);

  const setText=()=>{const a=area();if(a.readOnly)return;responses[task.id].text=a.value;hist[task.id].record(a.value,a.selectionStart);counts();save()};
  const step=dir=>{const a=area();if(a.readOnly)return;const x=hist[task.id][dir]();if(!x)return;a.value=x.v;responses[task.id].text=x.v;a.focus();a.setSelectionRange(x.c,x.c);counts();save()};

  /* ---------- time ---------- */
  const warn=msg=>{const a=$('.wx-alert');a.textContent=msg;a.hidden=false;$('.wx-sr').textContent=msg;setTimeout(()=>{if(a.textContent===msg)a.hidden=true},12000)};
  const paint=()=>{
    const c=$('#wx-clock');if(!c)return;
    const paused=timer.type!=='none'&&!timer.runningSince;
    c.textContent=timer.type==='none'?'Untimed':timer.limitSeconds?`${E.clock(E.remainingMs(timer))} left`:E.clock(E.elapsedMs(timer));
    if(paused)c.textContent+=' (paused)';
    c.dataset.low=timer.limitSeconds&&E.remainingMs(timer)<=300000?'1':'';
  };
  const heartbeat=()=>{
    if(finished||dead)return;
    if(E.expired(timer)){
      if(exam)return void finish('time-expired');
      timer=E.pause(timer);timer.limitSeconds=0;timer.type='stopwatch';timer=E.resume(timer);warn('Practice time is up. You can keep writing.');save();
    }
    const due=E.dueWarnings(timer);
    if(due.length){timer.warned.push(...due);warn(`${Math.min(...due)/60} minutes remaining.`);save()}
    paint();
    if(Date.now()-lastSave>15000)save();
  };

  /* ---------- submit ---------- */
  async function finish(reason){
    if(finished)return;
    finished=true;clearInterval(tick);
    $$('dialog').forEach(x=>x.close());
    $$('textarea').forEach(a=>a.readOnly=true);
    const used=Math.min(timer.limitSeconds||Infinity,Math.round(E.elapsedMs(timer)/1000));
    try{
      await saver.flush();
      if(!hasWork(responses)){
        // an empty paper is not an attempt: nothing is added to history
        await store.discardDraft(s.mode,s.questionId,s.attemptId);
        await ask('Time is up','<p>Nothing was written, so no attempt was saved.</p>',[['ok','Return to Writing Studio','go']]);
        leaving=true;history.back();return;
      }
      await store.completeAttempt({...draft(),elapsedSeconds:used,meta:{title:s.title,kind:s.kind,source:s.source,finishReason:reason,timing:timer.type,timeLimitSeconds:timer.limitSeconds,startedAt:new Date(timer.startedAt).toISOString(),
        tasks:s.tasks.map(t=>({id:t.id,task:t.task,title:t.title,promptText:t.promptText,minWords:t.minWords}))}});
    }catch(e){
      finished=false;
      if(!exam||!E.expired(timer))$$('textarea').forEach(a=>a.readOnly=false);
      tick=reason==='submitted'?setInterval(heartbeat,500):0;
      const v=await ask('Your answer could not be submitted',`<p class="wx-retry">${esc(e.message)}</p><p>Your text is still on screen. Copy it before closing the app.</p>`,[['copy','Copy answer'],['retry','Try again','go']]);
      if(v==='copy')await copy();else if(v==='retry')await finish(reason);
      return;
    }
    // drop the workspace's history entry first (popstate then hands over to the review)
    handOff=true;history.back();
  }

  async function copy(){
    const text=E.exportText(s.tasks,responses);
    try{const cap=globalThis.Capacitor?.Plugins?.Clipboard;if(cap?.write)await cap.write({string:text});else await navigator.clipboard.writeText(text);return warn('Prompt and draft copied.')}catch{}
    const t=document.createElement('textarea');t.value=text;t.readOnly=true;t.className='wx-sr';root.append(t);t.select();
    let ok=false;try{ok=document.execCommand('copy')}catch{}t.remove();
    if(ok)return warn('Prompt and draft copied.');
    await ask('Copy manually',`<p>Automatic copying is blocked here. Select all of this text and copy it.</p><textarea rows="10" readonly>${esc(text)}</textarea>`,[['','Done','go']]);
  }

  function zoom(){
    const img=$(`[data-q="${task.id}"] .wv img`);if(!img)return;
    ask('Picture',`<div class="wx-zoomctl"><button type="button" class="clr" data-z="-1" aria-label="Zoom out">−</button><output>100%</output><button type="button" class="clr" data-z="1" aria-label="Zoom in">+</button></div><div class="wx-zoom" tabindex="0"><img src="${esc(img.getAttribute('src'))}" alt="${esc(img.alt)}"></div>`,[['','Close','go']]);
    let z=100;$$('[data-z]').forEach(b=>b.onclick=()=>{z=Math.min(300,Math.max(100,z+50*b.dataset.z));$('.wx-zoom img').style.width=z+'%';$('.wx-zoomctl output').textContent=z+'%'});
  }

  async function settings(){
    const p=ask('Settings',`<div class="wform"><label>Text size<select id="wx-fs">${['Small','Standard','Large','Extra large'].map((l,i)=>`<option value="${i}"${i===P.size?' selected':''}>${l}</option>`).join('')}</select></label>
      <label>Colours<select id="wx-ct">${CONTRASTS.map(([v,l])=>`<option value="${v}"${v===P.contrast?' selected':''}>${!exam&&v==='standard'?'App theme':l}</option>`).join('')}</select></label>
      <label class="wx-inline"><input type="checkbox" id="wx-sp"${P.spell[s.mode]?' checked':''}> Browser spellcheck</label><p class="wx-muted">Test centres may differ. Your phone keyboard can have its own suggestions, which this app cannot switch off.</p></div>`,[['','Done','go']]);
    $('#wx-fs').onchange=e=>{P.size=+e.target.value;applyPrefs()};$('#wx-ct').onchange=e=>{P.contrast=e.target.value;applyPrefs()};
    $('#wx-sp').onchange=e=>{P.spell[s.mode]=e.target.checked;applyPrefs();$('[data-act=spell]')?.setAttribute('aria-pressed',e.target.checked)};
    await p;
  }
  const help=()=>ask('Help',`<ul><li>Type your answer in the answer box. Cut, copy, paste, undo (Ctrl+Z) and redo (Ctrl+Y) work as usual.</li>
    ${s.kind==='full'?'<li>Use Task 1 and Task 2 at the bottom to switch. Both answers are kept and the timer does not restart.</li>':''}
    <li>Drag the divider between the question and the answer to resize them. It also moves with the arrow keys.</li><li>Words are separated by spaces. The "healthy working range" is a Companion guide, not an IELTS rule; longer answers are not penalised here.</li></ul>`,[['','Close','go']]);

  /* ---------- events ---------- */
  on(root,'input',e=>{
    if(e.target.classList.contains('wx-answer'))setText();
    else if(e.target.dataset.plan){plans[task.id][e.target.dataset.plan]=e.target.value;save()}
  });
  on(root,'beforeinput',e=>{if(e.target.classList.contains('wx-answer')&&/^history(Undo|Redo)$/.test(e.inputType)){e.preventDefault();step(e.inputType==='historyUndo'?'undo':'redo')}});
  on(root,'keydown',e=>{
    if(!e.target.classList.contains('wx-answer')||!(e.ctrlKey||e.metaKey))return;
    const k=e.key.toLowerCase(),dir=k==='z'?(e.shiftKey?'redo':'undo'):k==='y'?'redo':'';
    if(dir){e.preventDefault();step(dir)}
  });
  on(root,'click',async e=>{
    if(e.target.closest('dialog'))return;
    const tab=e.target.closest('[data-task]');
    if(tab){show(tab.dataset.task);save();return}
    if(e.target.closest('.wv img'))return zoom();
    const b=e.target.closest('[data-act]');if(!b)return;
    const act=b.dataset.act;
    if(act==='undo'||act==='redo')step(act);
    else if(act==='zoom')zoom();
    else if(act==='help')help();
    else if(act==='settings')settings();
    else if(act==='exit')confirmExit();
    else if(act==='copy')copy();
    else if(act==='q'){const off=root.classList.toggle('wx-noq');b.textContent=off?'Show question':'Hide question';b.setAttribute('aria-expanded',!off)}
    else if(act==='spell'){P.spell.practice=!P.spell.practice;b.setAttribute('aria-pressed',P.spell.practice);applyPrefs()}
    else if(act==='pause'){timer=timer.runningSince?E.pause(timer):E.resume(timer);b.textContent=timer.runningSince?'Pause':'Resume';paint();save()}
    else if(act==='full'){try{document.fullscreenElement?await document.exitFullscreen():await root.requestFullscreen()}catch{warn('Full screen is not available on this device.')}}
    else if(act==='reset'){
      if(await ask('Reset this task?',`<p>This clears your ${tn(task)} answer and scratchpad. Undo can bring back the answer, not the scratchpad.</p>`,[['','Cancel'],['yes','Reset','go']])!=='yes')return;
      const a=area();a.value='';setText();plans[task.id]={};$$(`[data-a="${task.id}"] [data-plan]`).forEach(x=>x.value='');saveNow();
    }
    else if(act==='submit'){
      if(!hasWork(responses))return void ask('Nothing to submit yet','<p>Write an answer before submitting.</p>',[['','Keep writing','go']]);
      const rows=s.tasks.map(t=>({t,w:E.wordStatus(responses[t.id].text,t.task,t.minWords)})),bad=rows.filter(r=>r.w.n<r.t.minWords);
      const v=await ask('Submit your answers?',`<ul>${rows.map(({t,w})=>`<li>${tn(t)}: ${w.n} words${w.n===0?'. <b>This answer is empty.</b>':w.n<t.minWords?`. <b>Below the ${t.minWords}-word minimum.</b>`:''}</li>`).join('')}</ul><p>You cannot edit after submitting.</p>`,[['','Keep writing'],['yes',bad.length?'Submit anyway':'Submit','go']]);
      if(v==='yes')finish('submitted');
    }
  });

  // divider
  const sep=$('.wx-split'),setSplit=v=>{P.split=Math.round(Math.min(70,Math.max(30,v)));sep.setAttribute('aria-valuenow',P.split);applyPrefs()};
  setSplit(P.split);
  on(sep,'pointerdown',e=>{sep.setPointerCapture(e.pointerId);sep.onpointermove=m=>{const r=$('.wx-main').getBoundingClientRect();setSplit((m.clientX-r.left)/r.width*100)};sep.onpointerup=sep.onpointercancel=()=>sep.onpointermove=null});
  on(sep,'keydown',e=>{const d={ArrowLeft:-2,ArrowRight:2}[e.key];if(d){e.preventDefault();setSplit(P.split+d)}});

  // keyboard-safe height: follow the visible viewport so the bottom bar stays above an on-screen keyboard
  const vv=window.visualViewport;
  const fit=()=>{if(!vv)return;root.style.height=vv.height+'px';root.style.top=vv.offsetTop+'px';
    root.classList.toggle('wx-kb',window.innerHeight-vv.height>150||(vv.height<500&&!!document.activeElement?.matches?.('.wx textarea')))};
  on(vv,'resize',fit);on(vv,'scroll',fit);on(root,'focusin',fit);on(root,'focusout',()=>setTimeout(()=>{if(!dead)fit()},100));fit();

  // backgrounding and interruption
  on(document,'visibilitychange',()=>{if(finished)return;if(document.hidden)saveNow();else heartbeat()});
  on(window,'pagehide',()=>saveNow());
  on(document,'fullscreenchange',()=>{const b=$('[data-act=full]');if(b)b.textContent=document.fullscreenElement?'Exit full screen':'Full screen'});

  tick=setInterval(heartbeat,500);
  save();paint();heartbeat();
}
