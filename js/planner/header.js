// Study Planner header (part 1): greeting, exam countdown, target / goal / today stats, quick controls, active study days.
// Reads profile (name, target, examDate, dailyMinutes) and sessions; writes target + examDate to profile/me (shared with the
// Dashboard and Profile) and the daily goal + active days to the kv record "planner:settings" (see store.js).
// After any save it dispatches a bubbling "planner:change" event on the host, detail {profile, settings, todayMinutes, goal, active},
// so the Today's Plan, Focus Timer and Weekly Overview parts can react without this file knowing about them.
import * as DB from '../db.js';
import {bandStepperHtml,bindBandSteppers,snapBand} from '../band-stepper.js';
import {loadSettings,saveSettings,normSettings,effectiveGoal,daysUntil,minutesOn,isActiveDay,greeting,longDate,validate,dayKey,DAYS,GOAL_MIN,GOAL_MAX} from './store.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export async function header(host,{getProfile,onProfile,toast}){
  const st={profile:await getProfile(),settings:await loadSettings(),sessions:await DB.all('sessions'),errors:{},draft:null};
  host.innerHTML=`<section class="card plh" aria-labelledby="pl-h1"><div id="pl-top"></div><div id="pl-stats"></div><div id="pl-form"></div><div id="pl-days" class="pl-days"></div></section>`;

  const snap=()=>{const goal=effectiveGoal(st.settings,st.profile);return {profile:st.profile,settings:st.settings,goal,todayMinutes:minutesOn(st.sessions,dayKey(Date.now())),active:isActiveDay(st.settings)}};
  const notify=()=>host.dispatchEvent(new CustomEvent('planner:change',{bubbles:true,detail:snap()}));
  // Replace one region and keep keyboard focus on the same control.
  const put=(id,html)=>{const n=host.querySelector('#'+id),f=n.contains(document.activeElement)?document.activeElement.id:'';n.innerHTML=html;if(f)n.querySelector('#'+f)?.focus()};

  const top=()=>{
    const p=st.profile,now=Date.now(),active=isActiveDay(st.settings,now),left=daysUntil(p.examDate,now);
    const name=p.name?`, ${esc(p.name)}`:'';
    const sub=(active?'Active study day':'Rest day, not counted as missed')+(p.name?'':' · <a href="#profile">Add your name</a>');
    put('pl-top',`<div class="pl-hello"><h1 id="pl-h1">${greeting(new Date(now).getHours())}${name}!</h1><p class="pl-sub">${sub}</p></div>`);
  };

  // The countdown is the first of the four square tiles. With no upcoming date the whole tile focuses the date field.
  const countdown=()=>{
    const p=st.profile,left=daysUntil(p.examDate,Date.now());
    const tile=(v,note,label)=>`<li class="pl-cd"${label?` title="${esc(label)}"`:''}><span class="l">Exam</span><b>${v}</b><small>${note}</small></li>`;
    const act=(v,note,label)=>`<li class="pl-cd"><button type="button" data-focus="pl-date" aria-label="${label}"><span class="l">Exam</span><b>${v}</b><small>${note}</small></button></li>`;
    if(left===null)return act('Set','add date','Set exam date');
    if(left<0)return act('Passed','update','Exam date passed. Update exam date');
    return tile(left?left:'Today',left?(left===1?'day left':'days left'):'exam day',longDate(p.examDate));
  };

  const stats=()=>{
    const p=st.profile,t=+p.target||0,goal=effectiveGoal(st.settings,p),mins=minutesOn(st.sessions,dayKey(Date.now())),active=isActiveDay(st.settings);
    const note=!active?'Rest day':goal?(mins>=goal?'Goal reached':`${goal-mins} min left`):'no goal';
    put('pl-stats',`<ul class="pl-stats">${countdown()}
      <li><span class="l">Target</span><b>${t?t.toFixed(1):'–'}</b><small>${t?'band':'not set'}</small></li>
      <li><span class="l">Goal</span><b>${goal||'–'}</b><small>${goal?'min a day':'not set'}</small></li>
      <li><span class="l">Today</span><b>${mins}${goal?`<i>/${goal}</i>`:' <i>min</i>'}</b>${goal?`<div class="pl-pb" role="progressbar" aria-label="Today’s study minutes" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${Math.min(mins,goal)}"><i style="width:${Math.min(100,mins/goal*100)}%"></i></div>`:''}<small>${note}</small></li></ul>`);
  };

  const form=()=>{
    const p=st.profile,goal=effectiveGoal(st.settings,p),d=st.draft,e=st.errors;
    const val=(k,cur)=>esc(d?d[k]:cur);
    // Errors sit under the whole row, so a long message never squeezes into one narrow column.
    const fld=(k,id,label,input)=>`<div><label for="${id}">${label}</label>${input.replace('>',` aria-describedby="pl-shared${e[k]?` ${id}-e`:''}"${e[k]?' aria-invalid="true"':''}>`)}</div>`;
    const errs=[['examDate','pl-date'],['goal','pl-goal']].filter(([k])=>e[k]).map(([k,id])=>`<small class="pl-err" id="${id}-e" role="alert">${esc(e[k])}</small>`).join('');
    put('pl-form',`<form class="pl-ctl" id="pl-f" novalidate aria-labelledby="pl-ch"><h2 id="pl-ch">Quick controls</h2><div class="pl-fields">
      <div><label for="pl-target">Target band</label>${bandStepperHtml({id:'pl-target',value:val('target',snapBand(p.target||'')??''),label:'Target band'}).replace('data-band ','data-band name="target" ')}</div>
      ${fld('examDate','pl-date','Exam date',`<input id="pl-date" name="examDate" type="date" value="${val('examDate',p.examDate||'')}">`)}
      ${fld('goal','pl-goal','Daily mins',`<input id="pl-goal" name="goal" type="number" min="${GOAL_MIN}" max="${GOAL_MAX}" step="5" inputmode="numeric" placeholder="60" value="${val('goal',goal??'')}">`)}
      </div>${errs}<small class="pl-hint" id="pl-shared">Band and date also update Dashboard and Profile.</small><button type="submit" id="pl-save">Save changes</button></form>`);
    bandLimits();
  };

  // Target band uses arrows only, limited to 4–9: the arrow that would pass a limit is not shown.
  const bandLimits=()=>{
    const box=host.querySelector('#pl-f .bstep'),inp=box.querySelector('input'),[up,down]=box.querySelectorAll('button');
    bindBandSteppers(host.querySelector('#pl-f'));
    const sync=()=>{const n=snapBand(inp.value);up.style.visibility=n===9?'hidden':'';down.style.visibility=n===4?'hidden':''};
    // The shared stepper clears the value when stepping down from 4; here it stops at 4.
    const step=down.onclick;down.onclick=()=>{if(snapBand(inp.value)!==4)step()};
    const keys=inp.onkeydown;inp.onkeydown=e=>{if(e.key==='Backspace'||e.key==='Delete'||(e.key==='ArrowDown'&&snapBand(inp.value)===4))return e.preventDefault();keys(e)};
    inp.addEventListener('input',sync);sync();
  };

  const days=()=>{
    const on=st.settings.activeDays,today=new Date().getDay()||7,rest=DAYS.filter(([n])=>!on.includes(n)).map(([,s])=>s);
    put('pl-days',`<div class="pl-dh"><h2 id="pl-dh">Active study days</h2><p class="pl-dsum" aria-live="polite">${on.length} active ${on.length===1?'day':'days'} a week · ${rest.length?'Rest: '+rest.join(', '):'No rest days'}</p></div>
      <div class="pl-dl" role="group" aria-labelledby="pl-dh">${DAYS.map(([n,s,l])=>`<button type="button" class="pl-day${n===today?' today':''}" id="pl-day-${n}" data-d="${n}" aria-pressed="${on.includes(n)}" aria-label="${l}${n===today?' (today)':''}"><span>${s}</span><small aria-hidden="true">${on.includes(n)?'✓':'–'}</small></button>`).join('')}</div>
      <p class="pl-hint">Tap a day to switch study or rest. Rest days never count as missed.</p>`);
  };

  const all=()=>{top();stats();form();days()};

  host.onclick=async e=>{
    const f=e.target.closest('[data-focus]');if(f){host.querySelector('#'+f.dataset.focus)?.focus();return}
    const b=e.target.closest('.pl-day');if(!b)return;
    const d=+b.dataset.d,cur=st.settings.activeDays,next=cur.includes(d)?cur.filter(x=>x!==d):[...cur,d];
    if(!next.length)return toast('Keep at least one active study day.','err');
    const prev=st.settings;st.settings=normSettings({...prev,activeDays:next});
    top();stats();days();                                   // instant; the half-typed controls below are left alone
    try{await saveSettings(st.settings);notify()}catch(err){st.settings=prev;top();stats();days();toast('Could not save: '+err.message,'err')}
  };

  host.onsubmit=async e=>{
    if(e.target.id!=='pl-f')return;e.preventDefault();
    const fd=new FormData(e.target),raw={target:fd.get('target'),examDate:fd.get('examDate'),goal:fd.get('goal')},v=validate(raw);
    if(!v.ok){st.errors=v.errors;st.draft=raw;form();host.querySelector('#pl-f [aria-invalid="true"]')?.focus();return}
    st.errors={};st.draft=null;
    const p=st.profile,curT=p.target===''||p.target==null?'':+p.target;
    const profileChanged=v.values.target!==curT||v.values.examDate!==(p.examDate||''),goalChanged=v.values.goal!==effectiveGoal(st.settings,p);
    if(!profileChanged&&!goalChanged){toast('No changes to save.');form();return}
    try{
      if(profileChanged){const np={...await getProfile(),target:v.values.target,examDate:v.values.examDate};await DB.put('profile',np);st.profile=np;onProfile(np)}
      if(goalChanged){const ns=normSettings({...st.settings,dailyMinutes:v.values.goal});await saveSettings(ns);st.settings=ns}
    }catch(err){all();return toast('Could not save: '+err.message,'err')}
    toast('Planner saved.');top();stats();form();notify();
  };

  all();
  // Part 3B: the planner page calls this after a focus session is saved, so "Studied today" updates without a reload.
  return {refresh:async()=>{try{st.sessions=await DB.all('sessions')}catch{return}stats();notify()}};
}
