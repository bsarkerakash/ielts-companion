// Study Planner part 4: Weekly Overview (Mon-Sun), Weekly Targets & Goals and Quick Navigation. Fills [data-slot="week"].
// Reads real saved data only (see week-core.js). The only things this file writes are two kv records:
//   planner:history  the task list of each day (so past days can show their tasks); written when today's tasks change,
//                    and once on open for a day that was left behind (see keepLastDay). Opening the page never changes today's tasks.
//   planner:weekly   the weekly targets, written when the learner saves the targets form.
import * as DB from '../db.js';
import {loadSettings,effectiveGoal,loadTasks,normTasks,TASKS_KEY,dayKey,longDate,MODULE_LABEL} from './store.js';
import {WEEKLY_KEY,HIST_KEY,MAX_OFFSET,GOAL_FIELDS,STATUS_LABEL,QUICK,FOCUS_LABEL,
  weekStart,shiftWeek,weekOffset,offsetLabel,rangeLabel,parseKey,addDays,normHist,setDay,sameDay,weekModel,dayModel,normGoals,validateGoals,weeklyProgress,focusClass,rowFocus} from './week-core.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dShort=k=>parseKey(k).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
const wd=k=>parseKey(k).toLocaleDateString('en-GB',{weekday:'short'});
const wdLong=k=>parseKey(k).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'});
const svg=p=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
const IC={prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7'};

export async function week(slot,{toast,getProfile}){
  slot.querySelector('.pl-sh .tag')?.remove();           // "Coming soon"
  slot.querySelector(':scope > .empty')?.remove();       // part 1 placeholder
  const body=document.createElement('div');body.className='pl-wk';slot.append(body);

  const st={rows:[],vocab:[],settings:null,profile:null,hist:normHist(null),goals:normGoals(null),liveTasks:[],evSeen:false,
    start:weekStart(dayKey(Date.now())),sel:dayKey(Date.now()),draft:null,errors:{},savingGoals:false,failed:false,loaded:false};
  const today=()=>dayKey(Date.now());
  const root=()=>slot.closest('.pl');

  /* ---------- saved task history (serialised, so quick toggles never race) ---------- */
  let chain=Promise.resolve();
  const writeDay=(key,tasks)=>{chain=chain.then(async()=>{
    const h=normHist(await DB.get('kv',HIST_KEY));
    if(sameDay(h.days[key],setDay(h,key,tasks).days[key]))return h;                 // nothing changed: no write
    const n=setDay(h,key,tasks);await DB.put('kv',n);return n;
  }).then(h=>{if(h)st.hist=h},e=>toast('Could not save the weekly record: '+(e&&e.message||e),'err'));return chain};

  // Today's list was last used on an earlier day and never recorded: save it as that day's record, once, before it is unchecked.
  async function keepLastDay(){
    const raw=normTasks(await DB.get('kv',TASKS_KEY));
    if(raw.day&&raw.day<today()&&raw.tasks.length&&!st.hist.days[raw.day])await writeDay(raw.day,raw.tasks);
  }

  const ctx=()=>({today:today(),settings:st.settings,goal:effectiveGoal(st.settings,st.profile),rows:st.rows,liveTasks:st.liveTasks,hist:st.hist});

  /* ---------- views ---------- */
  const navBar=()=>{
    const o=weekOffset(st.start,today());
    return `<div class="pl-wnav"><button type="button" class="alt pl-ib" id="pl-w-prev" data-a="prev" aria-label="Previous week" title="Previous week"${o<=-MAX_OFFSET?' disabled':''}>${svg(IC.prev)}</button>
      <div class="pl-wrange"><b id="pl-w-range">${esc(rangeLabel(st.start))}</b><span>${esc(offsetLabel(o))}</span></div>
      <button type="button" class="alt pl-ib" id="pl-w-next" data-a="next" aria-label="Next week" title="Next week"${o>=MAX_OFFSET?' disabled':''}>${svg(IC.next)}</button>
      <button type="button" class="alt" id="pl-w-this" data-a="this"${o===0?' disabled':''}>This week</button></div>`;
  };

  const dayCard=d=>{
    const st_=d.status,f=d.focus;
    const label=`${wdLong(d.key)}${d.isToday?' (today)':''}. ${STATUS_LABEL[st_]}. Studied ${d.studiedMin} minutes${d.plannedMin!==null?`, planned ${d.plannedMin} minutes`:''}${d.total?`, ${d.done} of ${d.total} tasks done`:''}.`;
    return `<li><button type="button" class="pl-wd s-${st_}${d.isToday?' today':''}${st.sel===d.key?' sel':''}" id="pl-wd-${d.key}" data-day="${d.key}" aria-pressed="${st.sel===d.key}" aria-label="${esc(label)}">
      <span class="pl-wd-h"><b>${wd(d.key)}</b><small>${dShort(d.key)}</small>${d.isToday?'<em>Today</em>':''}</span>
      <span class="pl-wd-f ${f?focusClass(f.key):'none'}"${f&&f.source==='planned'?' title="Based on your planned tasks"':''}>${f?`<i aria-hidden="true"></i>${esc(f.label)}${f.source==='planned'?' <small>planned</small>':''}`:'No focus yet'}</span>
      <span class="pl-wd-m"><span>Studied</span><strong>${d.studiedMin} min</strong></span>
      <span class="pl-wd-m"><span>Planned</span><strong>${d.plannedMin!==null?d.plannedMin+' min':'—'}</strong></span>
      <span class="pl-wd-m"><span>Tasks done</span><strong>${d.total?`${d.done}/${d.total}`:'—'}</strong></span>
      <span class="pl-wd-s">${STATUS_LABEL[st_]}</span></button></li>`;
  };

  const detail=d=>{
    const g=d.goal,pct=g&&d.active?Math.min(100,Math.round(d.studiedMin/g*100)):null;
    const tasks=d.total?`<ul class="pl-wt">${d.tasks.map(t=>`<li class="${t.module}${t.completed?' done':''}"><span class="pl-wt-k" aria-hidden="true">${t.completed?'✓':''}</span><span class="pl-wt-t">${esc(t.title)}</span><span class="pl-wt-m"><i aria-hidden="true"></i>${esc(MODULE_LABEL[t.module])}</span><span class="pl-wt-n">${t.durationMin} min</span><span class="pl-wt-s">${t.completed?'Done':'Not done'}</span></li>`).join('')}</ul>`
      :`<p class="pl-wn">${d.isToday?'No tasks for today yet. Add or generate them in Today’s Study Plan.':d.isFuture?'No tasks are planned for this day yet. Tasks are planned on the day itself in Today’s Study Plan.':'No task record was saved for this day.'}</p>`;
    const sess=d.rows.length?`<ul class="pl-ws">${d.rows.map(r=>{const k=rowFocus(r);return `<li class="${k?focusClass(k):'tm-general'}"><span class="pl-wt-m"><i aria-hidden="true"></i>${esc(k?FOCUS_LABEL[k]:String(r.area||'Study'))}</span><span class="pl-wt-n">${+r.minutes||0} min</span><span class="pl-wt-s">${r.src==='timer'?'Focus timer':esc(r.note||'Logged session')}</span></li>`}).join('')}</ul>`
      :`<p class="pl-wn">${d.isFuture?'Nothing saved yet.':'No study sessions were saved for this day.'}</p>`;
    return `<section class="pl-wdet s-${d.status}" id="pl-wdet" aria-labelledby="pl-wdet-h"><div class="pl-wdet-h"><h3 id="pl-wdet-h">${esc(longDate(d.key))}</h3><span class="pl-st">${STATUS_LABEL[d.status]}</span>${d.isToday?'<button type="button" class="alt" data-a="to-today">Open Today’s Study Plan</button>':''}</div>
      <ul class="pl-wst"><li><span>Studied</span><strong>${d.studiedMin} min</strong></li><li><span>Planned (tasks)</span><strong>${d.plannedMin!==null?d.plannedMin+' min':'None saved'}</strong></li><li><span>Tasks done</span><strong>${d.total?`${d.done} of ${d.total}`:'None'}</strong></li><li><span>Daily goal</span><strong>${g?g+' min':'Not set'}</strong></li></ul>
      ${pct!==null?`<div class="pl-pb" role="progressbar" aria-label="Study minutes toward the daily goal" aria-valuemin="0" aria-valuemax="${g}" aria-valuenow="${Math.min(d.studiedMin,g)}"><i style="width:${pct}%"></i></div>`:''}
      ${d.active?'':'<p class="pl-wn">This is a rest day, so it is not counted as missed. Any study you saved is still shown.</p>'}
      <h4>Tasks</h4>${tasks}<h4>Study sessions</h4>${sess}</section>`;
  };

  const goalsCard=()=>{
    const e=st.errors,d=st.draft,prog=weeklyProgress(st.start,st.rows,st.vocab,st.goals),byId=Object.fromEntries(prog.map(p=>[p.id,p]));
    const cur=k=>MODULE_LABEL[k]?st.goals.sessions[k]:st.goals[k];
    const fld=([k,label,lo,hi,unit])=>`<div><label for="pl-g-${k}">${label}</label><input id="pl-g-${k}" name="${k}" type="number" min="${lo}" max="${hi}" step="1" inputmode="numeric" placeholder="No target" value="${esc(d?d[k]:cur(k)??'')}"${e[k]?` aria-invalid="true" aria-describedby="pl-g-${k}-e"`:''}>${e[k]?`<small class="pl-err" id="pl-g-${k}-e" role="alert">${esc(e[k])}</small>`:''}</div>`;
    const row=p=>`<li class="${MODULE_LABEL[p.id]?p.id:''}"><div class="pl-gp-h"><span>${esc(p.label)}</span><strong>${p.done}${p.target?` / ${p.target}`:''} <small>${p.unit}</small></strong></div>${p.target?`<div class="pl-pb" role="progressbar" aria-label="${esc(p.label)}" aria-valuemin="0" aria-valuemax="${p.target}" aria-valuenow="${Math.min(p.done,p.target)}"><i style="width:${p.pct}%"></i></div><small class="pl-hint">${p.reached?'Target reached':`${p.target-p.done} ${p.unit} to go`}</small>`:'<small class="pl-hint">No target set</small>'}</li>`;
    const any=prog.some(p=>p.target);
    return `<div class="pl-wg"><div class="pl-wg-h"><h3 id="pl-wg-h">Weekly targets &amp; goals</h3><span>Progress for ${esc(rangeLabel(st.start))}</span></div>
      <div class="pl-wg-b"><form class="pl-wgf" id="pl-wgf" novalidate aria-labelledby="pl-wg-h"><div class="pl-wgg">${GOAL_FIELDS.map(fld).join('')}</div>
        <div class="pl-fa"><button type="submit"${st.savingGoals?' disabled aria-busy="true"':''}>${st.savingGoals?'Saving…':'Save targets'}</button><button type="button" class="alt" data-a="clear-goals">Clear all targets</button></div>
        <p class="pl-hint">Targets apply to every week. Leave a field empty for no target.</p></form>
      <div><ul class="pl-gp" aria-label="Weekly progress">${prog.map(row).join('')}</ul>${any?'':'<p class="pl-wn">Set a target to see a progress bar. Your totals are shown now.</p>'}
        <p class="pl-hint">Counted from saved study sessions (timer runs and Dashboard entries, each once). Ticking a task does not add minutes or sessions. Vocabulary counts each word once, by its latest review.</p></div></div></div>`;
  };

  const quick=()=>`<nav class="pl-wq" aria-labelledby="pl-wq-h"><h3 id="pl-wq-h">Quick navigation</h3><ul>${QUICK.map(([r,l,s,m])=>`<li><a href="${r}" class="${m}"><span class="pl-wq-t"><i aria-hidden="true"></i>${esc(l)}</span><small>${esc(s)}</small></a></li>`).join('')}</ul></nav>`;

  const draw=focus=>{
    const f=focus||(slot.contains(document.activeElement)?document.activeElement.id:'');
    if(!st.loaded){body.innerHTML='<p class="pl-wn" role="status">Loading your week…</p>';return}
    const wm=weekModel(st.start,ctx()),sel=wm.days.find(d=>d.key===st.sel)||wm.days[0];
    body.innerHTML=`${st.failed?'<p class="pl-wn pl-err" role="alert">Some saved data could not be read, so totals may be incomplete.</p>':''}
      <div class="pl-wtop">${navBar()}<ul class="pl-wsum" aria-label="Week summary"><li><span>Studied</span><strong>${wm.studiedMin} min</strong></li><li><span>Planned (saved tasks)</span><strong>${wm.plannedMin?wm.plannedMin+' min':'—'}</strong></li><li><span>Tasks done</span><strong>${wm.tasksTotal?`${wm.tasksDone}/${wm.tasksTotal}`:'—'}</strong></li><li><span>Completed days</span><strong>${wm.completedDays}/${wm.activeDays}</strong></li></ul></div>
      <ul class="pl-wgrid" aria-label="Days of the week">${wm.days.map(dayCard).join('')}</ul>${detail(sel)}${goalsCard()}${quick()}`;
    if(f)slot.querySelector('#'+CSS.escape(f))?.focus();
  };

  /* ---------- data ---------- */
  async function load(initial){
    const ok=await Promise.allSettled([DB.all('sessions'),DB.all('vocab'),loadSettings(),getProfile?getProfile():null,DB.get('kv',HIST_KEY),DB.get('kv',WEEKLY_KEY),loadTasks()]);
    const v=i=>ok[i].status==='fulfilled'?ok[i].value:null;
    st.failed=[0,1,4,5,6].some(i=>ok[i].status==='rejected');
    st.rows=v(0)||st.rows;st.vocab=v(1)||st.vocab;st.settings=v(2)||st.settings||{activeDays:[1,2,3,4,5,6,7],dailyMinutes:null};st.profile=v(3)||st.profile;
    if(ok[4].status==='fulfilled')st.hist=normHist(v(4));if(ok[5].status==='fulfilled')st.goals=normGoals(v(5));
    if(ok[6].status==='fulfilled'&&!st.evSeen)st.liveTasks=v(6).tasks;
    st.loaded=true;draw();
  }

  /* ---------- events ---------- */
  slot.addEventListener('click',e=>{
    const b=e.target.closest('[data-a],[data-day]');if(!b||!slot.contains(b))return;
    if(b.dataset.day){st.sel=b.dataset.day;draw('pl-wd-'+b.dataset.day);return}
    const a=b.dataset.a;
    if(a==='prev'||a==='next'){
      const n=shiftWeek(st.start,a==='prev'?-1:1);if(Math.abs(weekOffset(n,today()))>MAX_OFFSET)return;
      st.start=n;st.sel=weekOffset(n,today())===0?today():n;st.draft=null;st.errors={};draw('pl-w-'+a);
    }else if(a==='this'){st.start=weekStart(today());st.sel=today();st.draft=null;st.errors={};draw('pl-w-range')}
    else if(a==='to-today')root()?.querySelector('[data-slot="today"]')?.scrollIntoView({behavior:'smooth',block:'start'});
    else if(a==='clear-goals')saveGoals(normGoals(null),'Weekly targets cleared.');
  });
  slot.addEventListener('submit',e=>{
    if(e.target.id!=='pl-wgf')return;e.preventDefault();
    const fd=new FormData(e.target),raw=Object.fromEntries(GOAL_FIELDS.map(([k])=>[k,fd.get(k)])),v=validateGoals(raw);
    if(!v.ok){st.errors=v.errors;st.draft=raw;draw();slot.querySelector('#pl-wgf [aria-invalid="true"]')?.focus();return}
    saveGoals(v.goals,'Weekly targets saved.');
  });
  async function saveGoals(goals,msg){
    st.savingGoals=true;draw();
    try{await DB.put('kv',goals);st.goals=goals;st.errors={};st.draft=null;toast(msg)}catch(err){toast('Could not save: '+(err&&err.message||err),'err')}
    st.savingGoals=false;draw();
    slot.dispatchEvent(new CustomEvent('planner:weekly',{bubbles:true,detail:{goals:st.goals}}));
  }

  // Live updates from the rest of the page. Cleaned up automatically once the page is left.
  const pl=root();
  const off=()=>{document.removeEventListener('visibilitychange',onVis);pl?.removeEventListener('planner:tasks',onTasks);pl?.removeEventListener('planner:change',onRefresh);pl?.removeEventListener('planner:sessions',onRefresh)};
  const onTasks=e=>{if(!slot.isConnected)return off();st.evSeen=true;st.liveTasks=(e.detail&&e.detail.tasks)||[];draw();writeDay(today(),st.liveTasks).then(()=>draw())};
  const onRefresh=()=>{if(!slot.isConnected)return off();load()};
  const onVis=()=>{if(!slot.isConnected)return off();if(!document.hidden)load()};
  document.addEventListener('visibilitychange',onVis);
  pl?.addEventListener('planner:tasks',onTasks);pl?.addEventListener('planner:change',onRefresh);pl?.addEventListener('planner:sessions',onRefresh);

  draw();
  try{await load();await keepLastDay();draw()}catch{st.failed=true;st.loaded=true;draw()}
}
