// Study Planner (#planner). Loaded on demand by the router in app.js, like vocab.js and grammar.js.
// Part 1 (this file + js/planner/): page shell and header. Part 2A fills the "today" slot (js/planner/today.js).
// Part 2C-2 adds Regenerate recommendations to that slot. Part 3A fills the timer slot (js/planner/timer.js); 3B adds the focus log under it (focuslog.js).
// Part 4 fills the week slot (js/planner/week.js: Weekly Overview, weekly targets, quick navigation; logic in week-core.js).
//
// How a later part plugs in: find its container with  el.querySelector('[data-slot="today|timer|week"]'),
// replace the placeholder inside it, and listen for the header's "planner:change" event (bubbles to the .pl wrapper)
// to refresh when the target, exam date, daily goal or active days change.
import {header} from './planner/header.js';
import {today} from './planner/today.js';
import {timer} from './planner/timer.js';
import {focusLog} from './planner/focuslog.js';
import {week} from './planner/week.js';

const svg=p=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
// [slot, grid class, title, icon path, empty-state text]
const SLOTS=[
  ['today','pl-s-today','Today’s Study Plan','M4 6h16v15H4zM4 10h16M8 3v5M16 3v5M9 15l2 2 4-4','Your tasks for today will appear here.'],
  ['timer','pl-s-timer','Focus Timer','M12 5a8 8 0 100 16 8 8 0 000-16zM12 9v4l2.5 1.5M9 2h6','Your study timer will appear here.'],
  ['week','pl-s-week','Weekly Overview','M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6','Your week at a glance will appear here.']];

export async function planner(el,{toast,getProfile,onProfile}){
  el.innerHTML=`<div class="pl"><div id="pl-head"></div><div class="pl-grid">${SLOTS.map(([k,c,t,ic,msg])=>
    `<section class="card pl-slot ${c}" data-slot="${k}" aria-labelledby="pl-t-${k}"><div class="pl-sh"><span class="ib" style="--c:var(--acc)">${svg(ic)}</span><h2 id="pl-t-${k}">${t}</h2><span class="tag">Coming soon</span></div><p class="empty">${msg}</p></section>`).join('')}</div></div>`;
  const head=await header(el.querySelector('#pl-head'),{toast,getProfile,onProfile});
  // Part 4 starts first (not awaited) so it can keep an earlier day's task list before Today's plan is touched; it handles its own errors.
  const wk=week(el.querySelector('[data-slot="week"]'),{toast,getProfile});
  await today(el.querySelector('[data-slot="today"]'),{toast,getProfile});
  const ts=el.querySelector('[data-slot="timer"]');
  timer(ts,{toast});
  focusLog(ts,{getProfile});                                                       // part 3B: totals, goal bar and completed sessions under the timer
  el.addEventListener('planner:sessions',()=>head.refresh());                      // keep the header's "Studied today" in step
  await wk;
}
