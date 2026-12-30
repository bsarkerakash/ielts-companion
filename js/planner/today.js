// Study Planner part 2A: Today's Study Plan. Manual tasks only (add, check, edit title/duration, delete, reset checklist).
// No recommendations yet: part 2B will add generated tasks (isCustom:false) to the same list.
// Fills the slot  [data-slot="today"]  made by planner.js. Tasks live in kv record "planner:tasks" (see store.js).
// Part 2C-3: when the page opens it reads saved progress once (read-only) and, if no module has a saved band estimate, shows the engine's
// "No module data yet" notice with Dismiss and Check again. Nothing is written, and no scores, counts or dates are invented.
// After every save it dispatches a bubbling "planner:tasks" event on the slot, detail {tasks, total, done, plannedMin, doneMin}.
import {loadTasks,saveTasks,rollover,validateTask,makeTask,toggleTask,editTask,removeTask,resetChecklist,taskStats,dayKey,loadSettings,effectiveGoal,
  TASK_MODULES,MODULE_LABEL,TITLE_MAX,DESC_MAX,DUR_MIN,DUR_MAX} from './store.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=p=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
const IC={edit:'M4 20l4-1L19 8l-3-3L5 16z',trash:'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6',plus:'M12 5v14M5 12h14',refresh:'M20 11a8 8 0 00-14.5-4M4 4v4h4M4 13a8 8 0 0014.5 4M20 20v-4h-4',x:'M6 6l12 12M18 6L6 18',list:'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2'};
const DEFAULT_MIN=30;

export async function today(slot,{toast,getProfile}){
  slot.querySelector('.pl-sh .tag')?.remove();           // the "Coming soon" badge
  slot.querySelector(':scope > .empty')?.remove();       // part 1 placeholder
  const act=document.createElement('div');act.className='pl-sact';slot.querySelector('.pl-sh').append(act);
  const body=document.createElement('div');body.className='pl-tb';slot.append(body);

  const st={rec:await loadTasks(),busy:false,notice:null,checking:false,adding:false,draft:null,errors:{},editId:null,editDraft:null,editErrors:{},confirmId:null};
  const fresh=()=>{st.rec=rollover(st.rec,dayKey(Date.now()))};   // page left open past midnight: start the new day unchecked

  const notify=()=>slot.dispatchEvent(new CustomEvent('planner:tasks',{bubbles:true,detail:{tasks:st.rec.tasks,...taskStats(st.rec.tasks)}}));

  /* ---------- views ---------- */
  const actions=()=>{
    const s=taskStats(st.rec.tasks);
    act.innerHTML=`<button type="button" class="alt" id="pl-regen" data-a="regen" aria-label="Regenerate recommendations"${st.busy?' disabled aria-busy="true"':''} title="Add or refresh recommended tasks. Your own tasks and completed tasks are never changed.">${svg(IC.refresh)}${st.busy?'Working…':'Regenerate'}</button><button type="button" class="alt" data-a="reset"${s.done?'':' disabled'} aria-label="Reset checklist">Reset</button><button type="button" id="pl-add" data-a="add" aria-expanded="${st.adding}" aria-controls="pl-addf">${svg(IC.plus)}Add task</button>`;
  };

  const addForm=()=>{
    const d=st.draft||{title:'',module:'',durationMin:DEFAULT_MIN,description:''},e=st.errors;
    const fld=(k,id,label,input)=>`<div class="pl-f-${k}"><label for="${id}">${label}</label>${input.replace('>',e[k]?` aria-invalid="true" aria-describedby="${id}-e">`:'>')}${e[k]?`<small class="pl-err" id="${id}-e" role="alert">${esc(e[k])}</small>`:''}</div>`;
    return `<form class="pl-af" id="pl-addf" data-f="add" novalidate aria-label="Add a custom task"><div class="pl-ff">
      ${fld('title','pl-nt','Task title',`<input id="pl-nt" name="title" maxlength="${TITLE_MAX}" autocomplete="off" placeholder="e.g. Reading passage 2" value="${esc(d.title)}">`)}
      ${fld('module','pl-nm','Module',`<select id="pl-nm" name="module"><option value="">Choose module</option>${TASK_MODULES.map(([k,l])=>`<option value="${k}"${d.module===k?' selected':''}>${l}</option>`).join('')}</select>`)}
      ${fld('durationMin','pl-nd','Minutes',`<input id="pl-nd" name="durationMin" type="number" min="${DUR_MIN}" max="${DUR_MAX}" step="5" inputmode="numeric" value="${esc(d.durationMin)}">`)}
      ${fld('description','pl-nn','Note (optional)',`<input id="pl-nn" name="description" maxlength="${DESC_MAX}" autocomplete="off" placeholder="e.g. Timed, 20 minutes" value="${esc(d.description)}">`)}
    </div><div class="pl-fa"><button type="submit">Add to today</button><button type="button" class="alt" data-a="cancel-add">Cancel</button></div></form>`;
  };

  const row=t=>{
    const label=MODULE_LABEL[t.module],gen=t.isCustom===false,meta=`<span class="pl-mod"><i aria-hidden="true"></i>${label}</span><span class="pl-min">${t.durationMin} min</span>${gen?'<span class="pl-rec">Recommended</span>':''}${gen&&t.route?`<a class="pl-open" href="${esc(t.route)}" aria-label="Open ${esc(t.title)}">Open →</a>`:''}`;
    if(st.editId===t.id){
      const d=st.editDraft||{title:t.title,durationMin:t.durationMin},e=st.editErrors;
      return `<li class="pl-task ${t.module} editing" data-id="${t.id}"><form class="pl-ef" data-f="edit" novalidate aria-label="Edit task">
        <div class="pl-ff"><div><label for="pl-et">Title</label><input id="pl-et" name="title" maxlength="${TITLE_MAX}" autocomplete="off" value="${esc(d.title)}"${e.title?' aria-invalid="true"':''}>${e.title?`<small class="pl-err" role="alert">${esc(e.title)}</small>`:''}</div>
        <div><label for="pl-ed">Minutes</label><input id="pl-ed" name="durationMin" type="number" min="${DUR_MIN}" max="${DUR_MAX}" step="5" inputmode="numeric" value="${esc(d.durationMin)}"${e.durationMin?' aria-invalid="true"':''}>${e.durationMin?`<small class="pl-err" role="alert">${esc(e.durationMin)}</small>`:''}</div></div>
        <div class="pl-fa"><button type="submit">Save</button><button type="button" class="alt" data-a="cancel-edit">Cancel</button><span class="pl-meta">${meta}</span></div></form></li>`;
    }
    if(st.confirmId===t.id)
      return `<li class="pl-task ${t.module}" data-id="${t.id}"><div class="pl-del"><span id="pl-dq-${t.id}">Delete “${esc(t.title)}”?</span><div class="pl-fa"><button type="button" class="danger" id="pl-dy-${t.id}" data-a="delete-yes" aria-describedby="pl-dq-${t.id}">Delete</button><button type="button" class="alt" data-a="delete-no">Keep</button></div></div></li>`;
    return `<li class="pl-task ${t.module}${t.completed?' done':''}" data-id="${t.id}">
      <input type="checkbox" class="pl-ck" id="pl-c-${t.id}" data-a="toggle" aria-label="${esc(t.title)}"${t.completed?' checked':''}>
      <div class="pl-tx"><label for="pl-c-${t.id}" class="pl-tt">${esc(t.title)}</label><div class="pl-meta">${meta}</div>${t.description?`<p class="pl-td">${esc(t.description)}</p>`:''}</div>
      <div class="pl-ta"><button type="button" class="alt pl-ib" id="pl-e-${t.id}" data-a="edit" aria-label="Edit ${esc(t.title)}" title="Edit">${svg(IC.edit)}</button><button type="button" class="alt pl-ib" id="pl-d-${t.id}" data-a="delete" aria-label="Delete ${esc(t.title)}" title="Delete">${svg(IC.trash)}</button></div></li>`;
  };

  const noticeBox=()=>{const n=st.notice;if(!n)return '';
    return `<div class="pl-notice ${esc(n.level)}" id="pl-notice" role="${n.level==='warning'?'alert':'status'}"><div class="pl-nb"><b>${esc(n.title)}</b><span>${esc(n.message)}</span></div><div class="pl-na">${n.code==='no-module-data'?`<button type="button" class="alt pl-nact" id="pl-recheck" data-a="recheck"${st.checking?' disabled aria-busy="true"':''}>${st.checking?'Checking…':'Check again'}</button>`:''}${n.action?`<a class="pl-nact" href="${esc(n.action.route)}">${esc(n.action.label)}</a>`:''}<button type="button" class="alt pl-ib" id="pl-nd" data-a="dismiss-notice" aria-label="Dismiss message" title="Dismiss">${svg(IC.x)}</button></div></div>`};

  const summary=()=>{
    const s=taskStats(st.rec.tasks),pct=s.plannedMin?Math.round(s.doneMin/s.plannedMin*100):0;
    return `<div class="pl-sum"><p aria-live="polite"><b>${s.done} of ${s.total}</b> ${s.total===1?'task':'tasks'} done · ${s.doneMin} of ${s.plannedMin} min</p><div class="pl-pb" role="progressbar" aria-label="Today’s checklist progress" aria-valuemin="0" aria-valuemax="${s.plannedMin}" aria-valuenow="${s.doneMin}"><i style="width:${pct}%"></i></div></div>`;
  };

  const empty=()=>`<div class="empty pl-empty"><span class="ib" style="--c:var(--acc)">${svg(IC.list)}</span><b>No tasks for today yet</b><span>Add your own task, or let the planner suggest tasks from your saved progress.</span><span class="pl-ea"><button type="button" data-a="add">Add a task</button><button type="button" class="alt" data-a="regen"${st.busy?' disabled':''}>Generate recommendations</button></span></div>`;

  // Re-draw; keep keyboard focus on a given control id (or the one that had it).
  const draw=focus=>{
    const f=focus||(slot.contains(document.activeElement)?document.activeElement.id:'');
    actions();
    const ts=st.rec.tasks;
    body.innerHTML=noticeBox()+(st.adding?addForm():'')+(ts.length?summary()+`<ul class="pl-list">${ts.map(row).join('')}</ul>`:st.adding?'':empty());
    if(f)(slot.querySelector('#'+CSS.escape(f)))?.focus();
  };

  /* ---------- saving (optimistic, rolled back if the write fails) ---------- */
  const commit=async(tasks,okMsg,focus)=>{
    const prev=st.rec;st.rec={...st.rec,day:dayKey(Date.now()),tasks};
    draw(focus);
    try{await saveTasks(st.rec);if(okMsg)toast(okMsg);notify()}
    catch(err){st.rec=prev;draw();toast('Could not save: '+err.message,'err')}
  };
  // Regenerate recommendations (part 2C-2). Reads saved progress, merges with the pure js/planner/regen.js rules, saves once.
  // Loaded on demand so the planner page does not fetch the engine until it is used.
  const regen=async()=>{
    if(st.busy)return;
    st.busy=true;st.notice=null;st.editId=st.confirmId=null;draw('pl-regen');
    try{
      const [{loadSummary},{regenerate}]=await Promise.all([import('./summary.js'),import('./regen.js')]);
      const [summary,settings,profile]=await Promise.all([loadSummary(),loadSettings(),getProfile?getProfile():null]);
      fresh();                                   // use the list as it is NOW (the learner may have changed it while this was loading)
      const res=regenerate(st.rec.tasks,summary,effectiveGoal(settings,profile));
      st.notice=res.notice;st.busy=false;
      if(res.changed)await commit(res.tasks,res.message,'pl-regen');
      else{draw('pl-regen');toast(res.message)}
    }catch(err){st.busy=false;draw('pl-regen');toast('Could not generate recommendations: '+err.message,'err')}
  };
  // Part 2C-3: read-only check for module data. Used on open (quiet) and by "Check again" (manual, always answers with a message).
  // A newer notice (for example from Regenerate) always wins over a slow quiet check; unreadable data never shows an alarming notice here.
  const recheck=async manual=>{
    if(st.checking||(!manual&&st.busy))return;
    st.checking=true;if(manual)draw('pl-recheck');
    let n=null,failed=false;
    try{
      const [{loadSummary},{emptyDataNotice}]=await Promise.all([import('./summary.js'),import('./regen.js')]);
      const sm=await loadSummary();
      failed=Object.values(sm?.bands?.modules||{}).some(m=>m&&m.reason==='read-failed');
      if(!failed)n=emptyDataNotice(sm);
    }catch{failed=true}
    st.checking=false;
    if(manual){
      if(failed)toast('Could not read your module data. Try again later.','err');
      else{st.notice=n;toast(n?'Still no module data. Save a band estimate first.':'Module data found.')}
      draw(st.notice?'pl-recheck':'pl-regen');
    }else if(!failed&&n&&!st.notice&&!st.busy&&!st.dismissed){st.notice=n;draw()}   // a notice from Regenerate (or a dismissal) always wins over this quiet check
  };
  const find=id=>st.rec.tasks.find(t=>t.id===id);
  const idOf=el=>el.closest('.pl-task')?.dataset.id;

  /* ---------- events ---------- */
  slot.addEventListener('click',e=>{
    const b=e.target.closest('[data-a]');if(!b||!slot.contains(b)||b.type==='checkbox')return;
    fresh();const a=b.dataset.a,id=idOf(b);
    if(a==='add'){st.adding=true;st.editId=st.confirmId=null;draw('pl-nt')}
    else if(a==='cancel-add'){st.adding=false;st.draft=null;st.errors={};draw('pl-add')}
    else if(a==='reset'){if(!taskStats(st.rec.tasks).done)return;commit(resetChecklist(st.rec.tasks),'Checklist reset. All tasks are unchecked.','pl-add')}
    else if(a==='regen'){regen()}
    else if(a==='recheck'){recheck(true)}
    else if(a==='dismiss-notice'){st.dismissed=st.notice?.code==='no-module-data'||st.dismissed;st.notice=null;draw('pl-regen')}
    else if(a==='edit'){st.editId=id;st.editDraft=null;st.editErrors={};st.confirmId=null;st.adding=false;draw('pl-et')}
    else if(a==='cancel-edit'){const k=st.editId;st.editId=null;draw('pl-e-'+k)}
    else if(a==='delete'){st.confirmId=id;st.editId=null;draw('pl-dy-'+id)}
    else if(a==='delete-no'){const k=st.confirmId;st.confirmId=null;draw('pl-d-'+k)}
    else if(a==='delete-yes'){const k=st.confirmId;st.confirmId=null;if(find(k))commit(removeTask(st.rec.tasks,k),'Task deleted.','pl-add');else draw('pl-add')}
  });
  slot.addEventListener('change',e=>{
    if(e.target.dataset.a!=='toggle')return;
    fresh();const id=idOf(e.target);if(find(id))commit(toggleTask(st.rec.tasks,id),'',e.target.id);else draw()
  });
  slot.addEventListener('submit',e=>{
    const f=e.target.closest('form[data-f]');if(!f)return;e.preventDefault();fresh();
    const raw=Object.fromEntries(new FormData(f));
    if(f.dataset.f==='add'){
      const v=validateTask(raw);
      if(!v.ok){st.draft=raw;st.errors=v.errors;draw();slot.querySelector('#pl-addf [aria-invalid="true"]')?.focus();return}
      st.adding=false;st.draft=null;st.errors={};commit([...st.rec.tasks,makeTask(v.values)],'Task added.','pl-add');
    }else{
      const id=st.editId,v=validateTask(raw,{edit:true});
      if(!find(id)){st.editId=null;draw();return}
      if(!v.ok){st.editDraft=raw;st.editErrors=v.errors;draw();slot.querySelector('.pl-ef [aria-invalid="true"]')?.focus();return}
      st.editId=null;st.editDraft=null;st.editErrors={};
      const t=find(id);
      if(t.title===v.values.title&&t.durationMin===v.values.durationMin){draw('pl-e-'+id);return}
      commit(editTask(st.rec.tasks,id,v.values),'Task updated.','pl-e-'+id);
    }
  });
  slot.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    if(st.editId){const k=st.editId;st.editId=null;draw('pl-e-'+k)}
    else if(st.confirmId){const k=st.confirmId;st.confirmId=null;draw('pl-d-'+k)}
    else if(st.adding&&slot.querySelector('#pl-addf')?.contains(e.target)){st.adding=false;st.draft=null;st.errors={};draw('pl-add')}
  });

  draw();
  recheck(false);   // quiet, read-only: shows the empty-data notice only when there really is no module data
}
