// Study Planner part 3B: study totals, daily-goal bar and the list of completed focus sessions, under the Focus Timer.
// Read-only view of the "sessions" store (see sessions-core.js). It refreshes when the timer saves a session ("planner:sessions"),
// when the header changes the goal ("planner:change"), and when the tab becomes visible again (new day, other tab).
import * as DB from '../db.js';
import {loadSettings,effectiveGoal} from './store.js';
import {MODULE_LABEL} from './timer-core.js';
import {totals,focusSessions,modClass} from './sessions-core.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SHOWN=8;
const when=(ms,now)=>{
  const d=new Date(ms),t=d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
  if(d.toLocaleDateString('en-CA')===new Date(now).toLocaleDateString('en-CA'))return 'Today, '+t;
  return d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})+', '+t;
};

export function focusLog(slot,{getProfile}){
  const box=document.createElement('section');box.className='pl-fl';box.setAttribute('aria-labelledby','pl-fl-h');slot.append(box);
  const st={rows:[],goal:null,failed:false};

  const draw=()=>{
    const now=Date.now(),t=totals(st.rows,now,st.goal),list=focusSessions(st.rows);
    const bar=t.goal?`<div class="pl-pb" role="progressbar" aria-label="Today’s study minutes toward your daily goal" aria-valuemin="0" aria-valuemax="${t.goal}" aria-valuenow="${Math.min(t.todayMin,t.goal)}"><i style="width:${t.pct}%"></i></div>
      <p class="pl-fl-n">${t.reached?'Daily goal reached':`${t.leftMin} min left to reach your ${t.goal}-minute goal`}</p>`
      :`<p class="pl-fl-n">No daily goal yet. Set one in Quick controls above to see your progress.</p>`;
    box.innerHTML=`<h3 id="pl-fl-h">Study minutes</h3>
      ${st.failed?'<p class="pl-fl-n pl-err" role="alert">Your study log could not be read right now.</p>':''}
      <div class="pl-fl-tot"><div><span class="l">Today</span><b>${t.todayMin}<small> min</small></b></div><div><span class="l">This week (Mon–Sun)</span><b>${t.weekMin}<small> min</small></b></div></div>
      ${bar}
      <p class="pl-fl-n">Totals include every study session you saved, from the timer or the Dashboard.</p>
      <h3 id="pl-fl-lh">Completed focus sessions</h3>
      ${list.length?`<ul class="pl-fl-list" aria-labelledby="pl-fl-lh">${list.slice(0,SHOWN).map(r=>`<li class="${modClass(r.module)}"><span class="pl-fl-b"><i aria-hidden="true"></i>${esc(MODULE_LABEL[r.module])}</span><span class="pl-fl-m">${r.minutes} min</span><span class="pl-fl-w">${esc(when(r.completedAt,now))}</span></li>`).join('')}</ul>${list.length>SHOWN?`<p class="pl-fl-n">Showing the latest ${SHOWN} of ${list.length}.</p>`:''}`
      :`<div class="empty pl-fl-empty"><b>No focus sessions yet</b><span>Finish a full timer session and it will be saved here. Paused or reset time is never counted.</span></div>`}`;
  };

  const refresh=async goal=>{
    try{
      const [rows,settings,profile]=await Promise.all([DB.all('sessions'),loadSettings(),getProfile?getProfile():null]);
      st.rows=rows;st.goal=Number.isFinite(goal)?goal:effectiveGoal(settings,profile);st.failed=false;
    }catch{st.failed=true}
    draw();
  };
  const off=()=>{document.removeEventListener('visibilitychange',onVis);slot.closest('.pl')?.removeEventListener('planner:change',onChange)};
  const onVis=()=>{if(!slot.isConnected)return off();if(!document.hidden)refresh()};
  const onChange=e=>{if(!slot.isConnected)return off();refresh(e.detail&&e.detail.goal)};
  document.addEventListener('visibilitychange',onVis);
  slot.closest('.pl')?.addEventListener('planner:change',onChange);
  slot.addEventListener('planner:sessions',()=>refresh());
  return refresh();
}
