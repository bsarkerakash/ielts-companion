// Study Planner part 3A: Focus Timer UI. Fills  [data-slot="timer"]  made by planner.js. Engine and storage: timer-core.js.
// The display is recomputed from saved timestamps on every tick, so leaving the page, a background tab or a refresh never loses time.
// Dispatches a bubbling "planner:timer" on the slot after every change: detail {event, status, module, durationMin, startTimestamp,
// pausedAt, accumulatedPausedMs, completedAt}, event = start | pause | resume | reset | complete | config | sync.
// Part 3B: when a run genuinely completes it is saved ONCE to the study log (sessions-core.js, existing IndexedDB store "sessions") and the slot dispatches
// "planner:sessions" {sid, module, minutes, duplicate}. Start again / Reset are held back until a finished run is saved, so nothing completed is lost.
import * as DB from '../db.js';
import {MODULES,MODULE_LABEL,PRESETS,DUR_MIN,DUR_MAX,KEY,loadTimer,saveTimer,view,start,pause,resume,reset,finish,configure,validMinutes,fmt,markLogged,canLeave} from './timer-core.js';
import {logSession} from './sessions-core.js';

const svg=p=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
const IC={play:'M8 5l11 7-11 7z',pause:'M8 5v14M16 5v14',reset:'M4 4v5h5M5.5 15a7 7 0 100-6'};
const BUILT=['listening','reading','writing','speaking'];            // these four use the shared module colour classes
const cls=m=>BUILT.includes(m)?m:m==='general'?'tm-general':'tm-accent';

export function timer(slot,{toast}){
  slot.querySelector('.pl-sh .tag')?.remove();           // the "Coming soon" badge
  slot.querySelector(':scope > .empty')?.remove();       // part 1 placeholder
  const body=document.createElement('div');body.className='pl-tm';slot.append(body);

  const ui={s:loadTimer(),custom:null,err:'',iv:0,logging:false};       // ui.custom: text in the custom box while it is being typed
  const emit=event=>slot.dispatchEvent(new CustomEvent('planner:timer',{bubbles:true,detail:{event,status:view(ui.s,Date.now()).status,module:ui.s.module,durationMin:ui.s.durationMin,
    startTimestamp:ui.s.startTimestamp,pausedAt:ui.s.pausedAt,accumulatedPausedMs:ui.s.accumulatedPausedMs,completedAt:ui.s.completedAt}}));
  const set=(s,event)=>{ui.s=s;if(!saveTimer(s))toast('This browser would not save the timer. It will not survive a refresh.','err');draw();emit(event)};

  const isOn=()=>ui.s.status==='running'||ui.s.status==='paused';
  const customOpen=()=>ui.custom!==null||ui.s.custom;

  const draw=focus=>{
    const f=focus||(slot.contains(document.activeElement)?document.activeElement.id:'');
    const s=ui.s,v=view(s,Date.now()),lock=isOn()?' disabled':'',c=cls(s.module);
    const stText={idle:'Ready',running:'Focusing',paused:'Paused',done:s.logged?'Session complete · saved to your study log':'Session complete'}[v.status];
    const ctl=v.status==='running'?`<button type="button" id="pl-tm-pause" data-a="pause">${svg(IC.pause)}Pause</button>`
      :v.status==='paused'?`<button type="button" id="pl-tm-resume" data-a="resume">${svg(IC.play)}Resume</button>`
      :`<button type="button" id="pl-tm-start" data-a="start">${svg(IC.play)}${v.status==='done'?'Start again':'Start'}</button>`;
    const val=ui.custom!==null?ui.custom:s.custom?String(s.durationMin):'';
    body.innerHTML=`<div class="pl-tm-row"><label for="pl-tm-mod">Focus on</label><select id="pl-tm-mod" data-a="module"${lock}>${MODULES.map(([k,l])=>`<option value="${k}"${s.module===k?' selected':''}>${l}</option>`).join('')}</select></div>
      <div class="pl-tm-pre" role="group" aria-label="Session length">${PRESETS.map(m=>`<button type="button" class="alt" data-a="preset" data-m="${m}" aria-pressed="${!customOpen()&&s.durationMin===m}"${lock}>${m} min</button>`).join('')}<button type="button" class="alt" id="pl-tm-cb" data-a="custom" aria-pressed="${customOpen()}"${lock}>Custom</button></div>
      ${customOpen()?`<form class="pl-tm-cf" data-f="custom" novalidate><label for="pl-tm-cm">Custom minutes</label><input id="pl-tm-cm" name="m" type="number" inputmode="numeric" min="${DUR_MIN}" max="${DUR_MAX}" step="1" value="${val}"${ui.err?' aria-invalid="true" aria-describedby="pl-tm-ce"':''}${lock}><button type="submit" class="alt"${lock}>Set</button>${ui.err?`<small class="pl-err" id="pl-tm-ce" role="alert">${ui.err}</small>`:''}</form>`:''}
      <div class="pl-tm-face ${c} ${v.status}"><div class="pl-tm-mt"><i aria-hidden="true"></i>${MODULE_LABEL[s.module]} · ${s.durationMin} min</div>
        <div class="pl-tm-time" id="pl-tm-time" role="timer" aria-live="off">${fmt(v.remainingMs)}</div><div class="pl-tm-st" id="pl-tm-st" role="status">${stText}</div>
        <div class="pl-pb pl-tm-bar" aria-hidden="true"><i id="pl-tm-bar" style="width:${v.pct}%"></i></div></div>
      <div class="pl-tm-ctl">${ctl}<button type="button" class="alt" id="pl-tm-reset" data-a="reset"${v.status==='idle'?' disabled':''}>${svg(IC.reset)}Reset</button></div>`;
    if(f)slot.querySelector('#'+CSS.escape(f))?.focus();
    schedule();
  };

  // Tick only touches the time and bar (never re-renders), so focus and typing are not disturbed. The tick is only a repaint:
  // the numbers always come from timestamps. It stops when the page is left (slot no longer in the document).
  const paint=()=>{
    if(!slot.isConnected){clearInterval(ui.iv);ui.iv=0;document.removeEventListener('visibilitychange',paint);removeEventListener('storage',onStore);return}
    if(ui.s.status==='running'&&view(ui.s,Date.now()).status==='done'){const live=!document.hidden;ui.s=finish(ui.s);saveTimer(ui.s);draw();emit('complete');logDone(!live);return}
    const v=view(ui.s,Date.now()),t=body.querySelector('#pl-tm-time'),b=body.querySelector('#pl-tm-bar');
    if(t)t.textContent=fmt(v.remainingMs);if(b)b.style.width=v.pct+'%';
  };
  // Save a genuinely finished run to the study log, once. Safe to call any number of times (refresh, second tab, repeated completion):
  // the row id comes from the run's sid, and `logged` is stored on the timer state after the write succeeds.
  const logDone=async quiet=>{
    if(ui.logging||ui.s.status!=='done'||ui.s.logged)return ui.s.logged===true;
    ui.logging=true;const snap=ui.s;
    try{
      const r=await logSession(snap,DB);
      if(ui.s.sid===snap.sid&&ui.s.status==='done'){ui.s=markLogged(ui.s);saveTimer(ui.s);draw()}
      ui.logging=false;
      if(r.ok){
        slot.dispatchEvent(new CustomEvent('planner:sessions',{bubbles:true,detail:{sid:snap.sid,module:snap.module,minutes:snap.durationMin,duplicate:r.duplicate}}));
        if(!quiet&&!r.duplicate)toast(`Session saved: ${snap.durationMin} min of ${MODULE_LABEL[snap.module]}.`);
      }
      return r.ok;
    }catch(err){ui.logging=false;toast('Could not save your finished session: '+err.message+'. It will be retried.','err');return false}
  };
  // Start again / Reset after a finished run: save it first; if that fails, keep the finished run on screen.
  const leave=async()=>{
    if(canLeave(ui.s))return true;
    if(await logDone(true)&&canLeave(ui.s))return true;
    toast('Your finished session is not saved yet. Try again in a moment.','err');return false;
  };
  const schedule=()=>{clearInterval(ui.iv);ui.iv=ui.s.status==='running'?setInterval(paint,250):0};
  const onStore=e=>{if(e.key!==KEY&&e.key!==null)return;ui.s=loadTimer();ui.custom=null;ui.err='';draw();emit('sync');logDone(true)};   // another tab changed the timer
  document.addEventListener('visibilitychange',paint);addEventListener('storage',onStore);

  /* ---------- events ---------- */
  slot.addEventListener('click',async e=>{
    const b=e.target.closest('[data-a]');if(!b||!body.contains(b))return;
    const a=b.dataset.a;let now=Date.now();
    if((a==='start'||a==='reset')&&!(await leave()))return;
    now=Date.now();
    if(a==='start'){ui.custom=null;ui.err='';set(start(ui.s,now),'start')}
    else if(a==='pause'){const n=pause(ui.s,now);if(n!==ui.s)set(n,'pause');else paint()}
    else if(a==='resume')set(resume(ui.s,now),'resume');
    else if(a==='reset'){ui.custom=null;ui.err='';set(reset(ui.s),'reset')}
    else if(a==='preset'){ui.custom=null;ui.err='';set(configure(ui.s,{durationMin:+b.dataset.m,custom:false}),'config')}
    else if(a==='custom'){ui.custom=ui.s.custom?String(ui.s.durationMin):'';ui.err='';draw('pl-tm-cm');slot.querySelector('#pl-tm-cm')?.focus()}
  });
  slot.addEventListener('change',e=>{if(e.target.dataset.a==='module')set(configure(ui.s,{module:e.target.value}),'config')});
  slot.addEventListener('input',e=>{if(e.target.id==='pl-tm-cm'){ui.custom=e.target.value;ui.err=''}});
  slot.addEventListener('submit',e=>{
    const f=e.target.closest('form[data-f="custom"]');if(!f)return;e.preventDefault();
    const m=validMinutes(new FormData(f).get('m'));
    if(m===null){ui.custom=String(new FormData(f).get('m')??'');ui.err=`Enter whole minutes from ${DUR_MIN} to ${DUR_MAX}.`;draw('pl-tm-cm');return}
    ui.custom=null;ui.err='';set(configure(ui.s,{durationMin:m,custom:true}),'config');
  });

  // A run that finished while the page was closed is stored as done (silently) so the panel shows it right away.
  if(ui.s.status==='running'&&view(ui.s,Date.now()).status==='done'){ui.s=finish(ui.s);saveTimer(ui.s)}
  draw();
  logDone(true);   // finished while the page was closed (or saving failed last time): save it now, once
}
