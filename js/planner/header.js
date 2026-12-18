// Study Planner header (part 1): greeting, exam countdown, target / goal / today stats, quick controls, active study days.
// Reads profile (name, target, examDate, dailyMinutes) and sessions; writes target + examDate to profile/me (shared with the
// Dashboard and Profile) and the daily goal + active days to the kv record "planner:settings" (see store.js).
// After any save it dispatches a bubbling "planner:change" event on the host, detail {profile, settings, todayMinutes, goal, active},
// so the Today's Plan, Focus Timer and Weekly Overview parts can react without this file knowing about them.
import * as DB from '../db.js';
import {loadSettings,saveSettings,normSettings,effectiveGoal,daysUntil,minutesOn,isActiveDay,greeting,longDate,validate,dayKey,DAYS,GOAL_MIN,GOAL_MAX} from './store.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=p=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
const IC={target:'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 100 8 4 4 0 000-8z',clock:'M12 4a8 8 0 100 16 8 8 0 000-16zM12 8v4l3 2',today:'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5M9 15l2 2 4-4'};
const bn=n=>n.toLocaleString('bn-BD');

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
    const sub=(active?'Today is an active study day.':'Today is a rest day, so it won’t count as missed.')+(p.name?'':' <a href="#profile">Add your name</a> to personalise this page.');
    let count;
    if(left===null)count=`<div class="pl-count none"><span class="k">Exam countdown</span><span class="n">No date set</span><span class="d">Add your exam date to start the countdown.</span><button type="button" class="alt" data-focus="pl-date">Set exam date</button></div>`;
    else if(left>0)count=`<div class="pl-count"><span class="k">Exam countdown</span><span class="n">${left}<small>${left===1?'day':'days'} to go</small></span><span class="d">${esc(longDate(p.examDate))}</span><span class="bn" lang="bn">পরীক্ষার আর ${bn(left)} দিন বাকি</span></div>`;
    else if(left===0)count=`<div class="pl-count"><span class="k">Exam countdown</span><span class="n">Today</span><span class="d">Exam day. ${esc(longDate(p.examDate))}</span><span class="bn" lang="bn">আজই পরীক্ষা</span></div>`;
    else count=`<div class="pl-count pass"><span class="k">Exam countdown</span><span class="n">Date passed</span><span class="d">${esc(longDate(p.examDate))} was ${-left} ${left===-1?'day':'days'} ago. Set your next exam date.</span><button type="button" class="alt" data-focus="pl-date">Update exam date</button></div>`;
    put('pl-top',`<div class="pl-top"><div class="pl-hello"><span class="pl-eye">Study Planner</span><h1 id="pl-h1">${greeting(new Date(now).getHours())}${name}!</h1><p class="pl-sub">${sub}</p></div>${count}</div>`);
  };

  const stats=()=>{
    const p=st.profile,t=+p.target||0,goal=effectiveGoal(st.settings,p),mins=minutesOn(st.sessions,dayKey(Date.now())),active=isActiveDay(st.settings);
    const note=goal?(mins>=goal?'Goal reached':`${goal-mins} min left today`):'No daily goal yet';
    put('pl-stats',`<ul class="pl-stats">
      <li><span class="ib" style="--c:var(--acc)">${svg(IC.target)}</span><div><span class="l">Target band</span><b>${t?t.toFixed(1):'Not set'}</b><small>${t?'Overall IELTS band goal':'Set one below'}</small></div></li>
      <li><span class="ib" style="--c:var(--acc)">${svg(IC.clock)}</span><div><span class="l">Daily study goal</span><b>${goal?goal+' min':'Not set'}</b><small>${goal?'On each active study day':'Choose one below'}</small></div></li>
      <li><span class="ib" style="--c:var(--acc)">${svg(IC.today)}</span><div class="pl-today"><span class="l">Studied today</span><b>${mins}${goal?` / ${goal}`:''} min</b>${goal?`<div class="pl-pb" role="progressbar" aria-label="Today’s study minutes" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${Math.min(mins,goal)}"><i style="width:${Math.min(100,mins/goal*100)}%"></i></div>`:''}<small>${note}${active?'':' · Rest day'}</small></div></li></ul>`);
  };

  const form=()=>{
    const p=st.profile,goal=effectiveGoal(st.settings,p),d=st.draft,e=st.errors;
    const val=(k,cur)=>esc(d?d[k]:cur);
    const fld=(k,id,label,hint,input)=>`<div><label for="${id}">${label}</label>${input.replace('>',` aria-describedby="${id}-h${e[k]?` ${id}-e`:''}"${e[k]?' aria-invalid="true"':''}>`)}<small class="pl-hint" id="${id}-h">${hint}</small>${e[k]?`<small class="pl-err" id="${id}-e" role="alert">${esc(e[k])}</small>`:''}</div>`;
    put('pl-form',`<form class="pl-ctl" id="pl-f" novalidate aria-labelledby="pl-ch"><h2 id="pl-ch">Quick controls</h2><div class="pl-fields">
      ${fld('target','pl-target','Target band','Shared with Dashboard and Profile.',`<input id="pl-target" name="target" type="number" min="4" max="9" step="0.5" inputmode="decimal" placeholder="Not set" value="${val('target',+p.target||'')}">`)}
      ${fld('examDate','pl-date','Exam date','Shared with Dashboard and Profile.',`<input id="pl-date" name="examDate" type="date" value="${val('examDate',p.examDate||'')}">`)}
      ${fld('goal','pl-goal','Daily study goal (minutes)','Used by the planner only.',`<input id="pl-goal" name="goal" type="number" min="${GOAL_MIN}" max="${GOAL_MAX}" step="5" inputmode="numeric" placeholder="e.g. 60" value="${val('goal',goal??'')}">`)}
      <div class="pl-save"><span class="pl-sp" aria-hidden="true">&nbsp;</span><button type="submit" id="pl-save">Save changes</button></div></div></form>`);
  };

  const days=()=>{
    const on=st.settings.activeDays,today=new Date().getDay()||7,rest=DAYS.filter(([n])=>!on.includes(n)).map(([,s])=>s);
    put('pl-days',`<div class="pl-dh"><h2 id="pl-dh">Active study days</h2><p class="pl-dsum" aria-live="polite">${on.length} active ${on.length===1?'day':'days'} a week · ${rest.length?'Rest: '+rest.join(', '):'No rest days'}</p></div>
      <div class="pl-dl" role="group" aria-labelledby="pl-dh">${DAYS.map(([n,s,l])=>`<button type="button" class="pl-day${n===today?' today':''}" id="pl-day-${n}" data-d="${n}" aria-pressed="${on.includes(n)}" aria-label="${l}${n===today?' (today)':''}"><span>${s}</span><small>${on.includes(n)?'Study':'Rest'}</small></button>`).join('')}</div>
      <p class="pl-hint">Turn a day off to make it a rest day. Rest days are never counted as missed.</p>`);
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
