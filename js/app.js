import * as DB from './db.js';
import {bandRound} from './bands-core.js';
import {bandStepperHtml,bindBandSteppers,snapBand} from './band-stepper.js';
import {MOCKS} from './bank.js';
import {library,resetLibraryUi} from './library.js';
import {iconById,getIconId,setIconId,getIconBg,setIconBg,ICON_SURFACES,iconAccent,ICONS,DEFAULT_ICON,scoreCode} from './appicon.js';
import {init as initNav,go} from './nav.js';
import {stop as stopVoice} from './speech.js';
import {notebook as errorNotebook} from './notebook-core.js';
import {library as personalLibrary} from './personal-library-core.js';
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast=(m,t='')=>{const e=document.createElement('div');e.className='toast '+t;e.textContent=m;$('#toasts').append(e);setTimeout(()=>e.remove(),3800)};
const debounce=(f,ms)=>{let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>f(...a),ms)}};
const dayKey=d=>new Date(d).toLocaleDateString('en-CA');
const MODS=['listening','reading','writing','speaking'];
// Official rule: mean of four module bands, rounded to nearest half band (x.25 -> x.5, x.75 -> next whole).
// Sidebar badge = live SVG: the chosen icon (style + colour + dark/white background, Settings) + target band and progress arc (Profile).
let lastTarget=0;
const badge=p=>{if(p){lastTarget=+p.target||0;syncLauncher()}const b=document.querySelector('.brand b');if(b){b.classList.add('bsvg');b.innerHTML=iconById(getIconId(),{score:lastTarget,text:false,surface:getIconBg()});b.title=lastTarget?'Target band '+lastTarget.toFixed(1):'Target band not set'}};
// Android app only: the native AppIcon plugin swaps the home-screen icon. In a browser it does not exist.
const nativeIcon=()=>globalThis.Capacitor?.isNativePlatform?.()?globalThis.Capacitor.Plugins?.AppIcon:null;
// The home-screen icon shows the target band too: one pre-drawn icon per half band (4.0-9.0) plus "not set", so the plugin gets {score}.
// 'iconApplied' remembers what is on the home screen, so nothing is switched unless the icon or the target really changed.
// The key gets a '|white' tail only for the white background, so installs that never touch it keep their old 'id|score' value and are not re-applied.
const appliedKey=id=>id+'|'+scoreCode(lastTarget)+(getIconBg()==='white'?'|white':'');
async function applyLauncherIcon(id){const P=nativeIcon();if(!P?.setIcon)return 'web';const{style,theme}=ICONS[id]||ICONS[DEFAULT_ICON],score=scoreCode(lastTarget),bg=getIconBg();
  try{await P.setIcon({id,style,theme,score,bg});try{localStorage.setItem('iconApplied',appliedKey(id))}catch{}return 'ok'}catch{return 'fail'}}
let launcherTimer=0;
function syncLauncher(now){if(!nativeIcon())return;clearTimeout(launcherTimer);
  const run=()=>{let last=null;try{last=localStorage.getItem('iconApplied')}catch{}const id=getIconId();if(last!==appliedKey(id))applyLauncherIcon(id)};
  if(now)run();else launcherTimer=setTimeout(run,2000)} // wait while the target is still being typed
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(document.hidden)syncLauncher(true)});
const PLAN=[['listening','Listening','About 30 min + transfer time where applicable'],['reading','Reading','60 min'],['writing','Writing','60 min'],['speaking','Speaking','11–14 min']];
const ready=()=>MOCKS.filter(m=>MODS.every(k=>m[k]));
const results=async()=>(await DB.all('attempts')).filter(a=>typeof a.band==='number'&&a.date).sort((a,b)=>b.date.localeCompare(a.date));
function mockCard(tests){
  const [a,b]=tests.filter(t=>t.module==='overall'),n=ready().length,d=a&&b?a.band-b.band:null;
  return `<section class="card mockhero" aria-labelledby="mh"><div class="mh-top"><h2 id="mh">Full IELTS Academic Mock Test</h2><p>One complete examination covering all four modules, about 2 hours 45 minutes.</p></div>
  <ul class="mh-mods">${PLAN.map(([k,l,t])=>`<li class="${k}"><span class="ib">${icon(k)}</span><span><b>${l}</b><small>${t}</small></span></li>`).join('')}</ul>
  <div class="mh-foot"><p class="mute">${n} complete mock test${n===1?'':'s'} available. ${a?`Latest result: estimated band ${a.band} (${esc(a.date.slice(0,10))}).`:'No mock results yet.'}${d===null?'':` Change from previous: ${d>0?'+':''}${d.toFixed(1)}.`}</p>
  <div class="mh-act"><a class="btn" href="#mocks">Start Full Mock Test</a><a class="btn sec" href="#history">Test History</a></div></div></section>`;
}
async function mocks(el){
  el.innerHTML=`<h1>Full IELTS Academic Mock Test</h1>
  <div class="card"><h2>Available tests</h2>${ready().length?`<ul>${ready().map(m=>`<li>${esc(m.title)}</li>`).join('')}</ul>`:'<p>No complete mock test is installed yet, so an examination cannot be started.</p><p class="mute">Still needed: genuine Listening recordings with matching questions and answer keys, three Reading passages, Writing Task 1 and 2 prompts, a Speaking set, and the examination screens.</p>'}</div>
  <div class="card"><h2>Sequence and timing</h2><ol>${PLAN.map(([,l,t])=>`<li><b>${l}</b>: ${t}</li>`).join('')}</ol></div>
  <div class="card"><h2>Examination instructions</h2><ul><li>Use a quiet place, headphones and a working microphone.</li><li>Take the modules in order, without notes or dictionaries.</li><li>Listening recordings are heard once.</li><li>Writing Task 2 counts twice as much as Task 1.</li><li>Any score from this app is an estimate, not an official IELTS result.</li></ul></div>
  <p><a href="#history">View Test History</a></p>`;
}
// Reading attempts of the first test show no label (as before); attempts of later tests say which test, e.g. " (Test 2)".
const testTag=a=>{const n=/^reading-0*(\d+)$/.exec(a.testId||'');return n&&n[1]!=='1'?` (Test ${n[1]})`:''};
async function historyPage(el){
  const t=await results(),parts=(await DB.all('attempts')).filter(a=>a.total).reverse();
  el.innerHTML=`<h1>Test History</h1>${parts.length?`<div class="card"><h2>Reading passages</h2><table>${parts.map(a=>`<tr><td>${esc(a.date.slice(0,10))}</td><td>${a.full?esc(a.title)+' · Full test':'Passage '+a.part+testTag(a)+(a.testId?.startsWith('c10')?' ('+esc(a.title||a.testId)+')':'')}, ${esc(a.mode)}</td><td>${a.score}/${a.total}</td></tr>`).join('')}</table></div>`:''}<div class="card">${t.length?`<table><tr><th>Date</th><th>Test</th><th>Estimated band</th></tr>${t.map(a=>`<tr><td>${esc(a.date.slice(0,10))}</td><td>${a.module==='overall'?'Full mock':esc(a.module)}</td><td>${a.band}</td></tr>`).join('')}</table>`:'<p>No completed tests yet. Results appear here only after you finish a real test.</p><a class="btn" href="#mocks">See the mock test</a>'}</div>`;
}

// [route, label, build stage, what it will contain]
const SECTIONS=[
['dashboard','Dashboard',1],
['mocks','Mock Examinations',1,'Full timed Listening, Reading, Writing and Speaking mocks.'],
['listening','Listening Practice',2,'Section-by-section practice with replayable audio and automatic marking.'],
['reading','Reading Practice',1,'Passages and all question types with evidence highlighting.'],
['writing','Writing Practice',2,'Timed Task 1 and Task 2 with word count, planning area and autosave.'],
['speaking','Speaking Practice',1,'Parts 1–3 simulator with microphone recording.'],
['tips','Tips & Tricks',1,'Practical strategies for Listening, Reading, Writing and Speaking.'],
['masterclass','IELTS Masterclass',1,'Strategy lessons for every question type, with sample answers.'],
['pronunciation','Pronunciation Academy',1,'IPA, sounds, stress, intonation and connected speech.'],
['vocabulary','Vocabulary Bank',1,'Flashcards, spaced repetition and your own word lists.'],
['grammar','Grammar Academy',1,'Lessons and exercises, with mistakes saved to your notebook.'],
['tutor','Personal AI Tutor',4,'Offline tutoring tools; optional AI connection for feedback.'],
['bands','Band Score Engine',1,'Transparent estimated bands from official public criteria.'],
['notebook','Error & Revision Notebook',1,'Every mistake you make, collected into revision quizzes.'],
['planner','Study Planner',1,'Daily and weekly targets driven by your weaknesses.'],
['analytics','Progress & Analytics',1,'Band history, accuracy by question type and study time.'],
['library','Personal Library',1,'Your saved materials and added test packages.'],
['history','Test History',1,'Every saved test attempt with answers and scores.'],
['settings','Settings & Backup',1]];

const PROFILE0={id:'me',name:'',target:8,examDate:'',dailyMinutes:60,dailyWords:10,selfL:'',selfR:'',selfW:'',selfS:'',strengths:'',weaknesses:'',goals:''};
// Older versions let people type any number (8.6, 7.3). Show and use the nearest half band; the file is only rewritten when the person saves.
const getProfile=async()=>{const q={...PROFILE0,...(await DB.get('profile','me'))};const t=snapBand(q.target);q.target=t===null?'':t;
  for(const k of ['selfL','selfR','selfW','selfS']){const v=snapBand(q[k],0,9);q[k]=v===null?'':v}return q};

const GROUPS=[['Learning','dashboard listening reading writing speaking'],['Masterclass','masterclass tips pronunciation vocabulary grammar'],['Personal development','tutor notebook planner analytics'],['Examination','mocks history bands'],['Personal','library profile settings']];
const ICON={dashboard:'M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z',listening:'M4 15v-3a8 8 0 0116 0v3M4 14h3v6H4zM17 14h3v6h-3z',reading:'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zv14',writing:'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3',speaking:'M9 6a3 3 0 016 0v5a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v3',masterclass:'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5',pronunciation:'M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4',vocabulary:'M4 8h12v12H4zM8 4h12v12',tips:'M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0012 3z',grammar:'M4 6h16M4 12h10M4 18h7M15 17l2 2 4-5',tutor:'M4 5h16v11H9l-5 4z',notebook:'M6 3h13v18H6zM10 8h5M10 12h5M3 7h3M3 17h3',planner:'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',analytics:'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6',mocks:'M12 8v5l3 2M12 5a8 8 0 100 16 8 8 0 000-16zM9 2h6',history:'M4 12a8 8 0 103-6L4 8M4 3v5h5M12 8v4l3 2',bands:'M4 18a8 8 0 1116 0M12 18l4-5',library:'M5 4v16M10 4v16M14 5l5 15',profile:'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c1-8 15-8 16 0',settings:'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6'};
const icon=r=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[r]}"/></svg>`;
function buildNav(){
  const item=r=>{const [,l,s]=SECTIONS.find(x=>x[0]===r)||[r,'My Profile',1];return `<a href="#${r}" data-r="${r}" title="${esc(l)}"${s>1?' class="soon"':''}>${icon(r)}<span>${esc(l)}</span>${s>1?'<small>Soon</small>':''}</a>`};
  $('#nav').innerHTML='<div class="brand"><b>–</b><span>IELTS Companion<em class="credit">Built by Bishal</em></span></div>'+GROUPS.map(([g,rs])=>`<h2>${g}</h2>${rs.split(' ').map(item).join('')}`).join('')+'<a class="who" href="#profile"><span id="who">My profile</span></a><button id="fold" type="button"></button>';
  const fold=c=>{document.body.classList.toggle('folded',c);$('#fold').textContent=c?'»':'Collapse sidebar';$('#fold').setAttribute('aria-label',c?'Expand sidebar':'Collapse sidebar')};
  fold(localStorage.getItem('navFolded')==='1');
  $('#fold').onclick=()=>{const c=!document.body.classList.contains('folded');localStorage.setItem('navFolded',c?'1':'0');fold(c)};
}
function setActive(r){document.querySelectorAll('#nav a').forEach(a=>a.dataset.r===(r.startsWith('tips-')?'tips':r==='vocabulary-compounds'?'vocabulary':r.startsWith('masterclass-')?'masterclass':r)?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'))}

/* ---------- charts (inline SVG, no libraries) ---------- */
function lineChart(pts,target){
  const W=560,H=200,p=32,x=i=>p+(pts.length>1?i*(W-2*p)/(pts.length-1):(W-2*p)/2),y=v=>H-p-v/9*(H-2*p);
  const grid=[0,3,5,6,7,8,9].map(v=>`<line x1="${p}" x2="${W-p}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="4" y="${y(v)+4}">${v}</text>`).join('');
  const tl=!target?'':`<line x1="${p}" x2="${W-p}" y1="${y(target)}" y2="${y(target)}" stroke="var(--acc)" stroke-dasharray="5 4"/>`;
  const path=pts.map((q,i)=>`${i?'L':'M'}${x(i)} ${y(q.band)}`).join(' ');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Estimated overall band over time, target ${target||'not set'}">${grid}${tl}<path d="${path}" fill="none" stroke="var(--ink)" stroke-width="2"/>${pts.map((q,i)=>`<circle cx="${x(i)}" cy="${y(q.band)}" r="4" fill="var(--acc)"><title>${esc(q.date)}: ${q.band}</title></circle>`).join('')}</svg>`;
}
function barChart(vals,labels){
  const W=560,H=150,p=24,m=Math.max(30,...vals),bw=(W-2*p)/vals.length;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Study minutes per day, last 7 days">${vals.map((v,i)=>{const h=v/m*(H-2*p);return `<rect x="${p+i*bw+8}" y="${H-p-h}" width="${bw-16}" height="${h}" fill="var(--acc)" rx="3"><title>${labels[i]}: ${v} min</title></rect><text x="${p+i*bw+bw/2}" y="${H-8}" text-anchor="middle">${labels[i].slice(5)}</text>${v?`<text x="${p+i*bw+bw/2}" y="${H-p-h-4}" text-anchor="middle">${v}</text>`:''}`}).join('')}</svg>`;
}

/* ---------- dashboard ---------- */
async function dashboard(el){
  const [p,att,ses,voc,mis,bk]=await Promise.all([getProfile(),DB.all('attempts'),DB.all('sessions'),DB.all('vocab'),DB.all('mistakes'),DB.get('kv','lastBackup')]);
  badge(p);
  const tests=att.filter(x=>typeof x.band==='number'&&x.date).sort((x,y)=>x.date.localeCompare(y.date));
  const of=m=>tests.filter(t=>t.module===m),cap=s=>s[0].toUpperCase()+s.slice(1),target=+p.target||0;
  const latest={};MODS.forEach(m=>latest[m]=of(m).at(-1)?.band);
  const overall=MODS.every(m=>latest[m]!=null)?bandRound(MODS.reduce((s,m)=>s+latest[m],0)/4):null;
  const today=dayKey(Date.now()),days=[...Array(7)].map((_,i)=>dayKey(Date.now()-(6-i)*864e5));
  const mins=days.map(d=>ses.filter(s=>s.day===d).reduce((t,s)=>t+s.minutes,0)),studied=new Set(ses.map(s=>s.day));
  let streak=0,d=Date.now();if(!studied.has(today))d-=864e5;while(studied.has(dayKey(d))){streak++;d-=864e5}
  const weak={};mis.forEach(m=>weak[m.category]=(weak[m.category]||0)+(m.frequency||1));
  const top=Object.entries(weak).sort((x,y)=>y[1]-x[1]).slice(0,3);
  const left=p.examDate?Math.round((new Date(p.examDate+'T00:00')-new Date(today+'T00:00'))/864e5):null;
  const recs=[];
  if(!p.name)recs.push('<a href="#profile">Complete your profile</a>');
  if(!bk)recs.push('<a href="#settings">Back up your browser data</a>');
  if(top.length)recs.push(`Revise ${esc(top[0][0])}, your most frequent mistake area`);
  recs.push(mins[6]<p.dailyMinutes?`${p.dailyMinutes-mins[6]} minutes left to reach today’s goal`:'Today’s study goal is met');
  const empty=t=>`<p class="empty">${t}</p>`,card=(c,h,b)=>`<section class="card ${c}"><h2>${h}</h2>${b}</section>`,list=x=>`<ul class="plain">${x.map(i=>`<li>${i}</li>`).join('')}</ul>`;
  const goal=(l,v,g,u)=>`<div class="goal"><div class="gl"><span>${l}</span><b>${v} / ${g}${u?' '+u:''}</b></div><div class="gbar" role="progressbar" aria-label="${l}" aria-valuemin="0" aria-valuemax="${g||1}" aria-valuenow="${Math.min(v,g||1)}"><i style="width:${Math.min(100,v/(g||1)*100)}%"></i></div></div>`;
  const scale=v=>`<div class="scale">${v!=null?`<u style="width:${v/9*100}%"></u>`:''}${target?`<em style="left:${target/9*100}%" title="Target ${target}"></em>`:''}</div>`;
  const tile=m=>{const t=of(m),avg=t.length?t.reduce((s,x)=>s+x.band,0)/t.length:null,soon=m!=='reading';return `<section class="card tile ${m}"><h3><span class="ib">${icon(m)}</span>${cap(m)}${soon?'<small class="soonpill">Soon</small>':''}</h3><p class="avg">${avg!=null?avg.toFixed(1):'—'}<small>average</small>${target?`<span class="tgt">Target ${target.toFixed(1)}</span>`:''}</p>${scale(avg)}<p class="mute help">${t.length?`${t.length} test${t.length>1?'s':''} saved.`:soon?'':'No tests yet.'}${soon?' Practice is not built yet.':''}</p><a class="btn pb" href="#${m}">Practice →</a><a class="tlink" href="#tips-${m}">Tips &amp; Tricks for ${cap(m)}</a></section>`};
  const activity=[...tests.map(t=>[t.date.slice(0,10),`${esc(cap(t.module||'test'))} test, band ${t.band}`]),...ses.map(s=>[s.day,`${esc(cap(s.area))} study, ${s.minutes} min`])].sort((x,y)=>y[0].localeCompare(x[0])).slice(0,6);
  el.innerHTML=`<header class="head"><div class="hl"><h1>${p.name?`Welcome back, ${esc(p.name)}!`:'Welcome!'}</h1><div class="hmeta"><span class="streak" title="Consecutive days with a logged study session"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 .3 1.5 1 2 2 2-.5-3 .5-5 1-8z"/></svg>${streak} day study streak</span>${left>0?`<span class="mute">${left} days until your exam</span>`:left===0?'<span class="mute">Your exam is today</span>':''}</div></div>
   <form id="gf" class="gctl"><label>Target band${bandStepperHtml({id:'gt',value:target,label:'Target band'})}</label><label>Exam date<input id="gd" type="date" value="${esc(p.examDate)}"></label><button>Save</button></form></header>
  ${mockCard([...tests].reverse())}
  <h2>Individual module practice</h2><div class="tiles">${MODS.map(tile).join('')}</div>
  <div class="dash">
  <section class="card w8"><div class="chd"><h2>Your bands against the target</h2><span class="pill">Overall: ${overall!=null?overall.toFixed(1):'Needs 4 modules'}</span></div>${MODS.map(m=>`<div class="ruler ${m}"><span>${cap(m)}</span>${scale(latest[m])}<b class="${latest[m]==null?'none':''}">${latest[m]??'No test'}</b></div>`).join('')}<p class="mute foot">Latest result per module, on a 0–9 scale. ${target?'The marker is your target.':'No target set.'} Estimated overall: ${overall?.toFixed(1)??'needs all four modules'}.</p></section>
  ${card('w4','Today’s goals',goal('Study',mins[6],p.dailyMinutes,'min')+goal('New words',voc.filter(v=>v.createdAt&&dayKey(v.createdAt)===today).length,p.dailyWords,'')+'<p class="glink"><a href="#profile">Edit study plan goals</a></p>')}
  ${card('w4','Recommended next',list(recs))}
  ${card('w4','Study calendar','<div id="cal"></div>')}
  ${card('w4','Strengths and weaknesses',`<h3>Strengths</h3><p>${esc(p.strengths)||'<a href="#profile">Add in your profile</a>'}</p><h3>Weaknesses</h3><p>${esc(p.weaknesses)||'<a href="#profile">Add in your profile</a>'}</p>${top.length?`<h3>From marked practice</h3><p>${top.map(([c,n])=>`${esc(c)} (${n})`).join(', ')}</p>`:''}`)}
  ${card('w8','Overall progress',of('overall').length>1?lineChart(of('overall'),target):empty('Your progress line appears after two saved mock results.<br><a href="#mocks">View the full mock test</a>'))}
  ${card('w4','Recent activity',activity.length?list(activity.map(([k,t])=>`${t}<span class="mute"> ${k}</span>`)):empty('Nothing yet. Log a study session below.'))}
  ${card('w8','Study minutes, last 7 days',barChart(mins,days))}
  ${card('w4','Vocabulary progress',voc.length?goal('Learned',voc.filter(v=>v.status==='learned').length,voc.length,'words'):empty('No words saved yet.'))}
  ${card('w12','Log a study session',`<form id="sf" class="row"><div><label for="sm">Area</label><select id="sm">${[...MODS,'vocabulary','grammar','pronunciation','other'].map(m=>`<option>${m}</option>`).join('')}</select></div><div><label for="smin">Minutes</label><input id="smin" type="number" min="1" max="720" required></div><div><label for="sn">Note (optional)</label><input id="sn" maxlength="200"></div><button>Save session</button></form>`)}
  </div>`;
  let shift=0;
  const drawCal=()=>{const n=new Date(),f=new Date(n.getFullYear(),n.getMonth()+shift,1),y=f.getFullYear(),mo=f.getMonth(),pad=v=>String(v).padStart(2,'0'),box=el.querySelector('#cal');
    box.innerHTML=`<div class="month"><button class="alt" data-s="-1" aria-label="Previous month">‹</button><b>${f.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</b><button class="alt" data-s="1" aria-label="Next month">›</button></div><div class="cal">${'MTWTFSS'.split('').map(x=>`<i>${x}</i>`).join('')}${'<span></span>'.repeat((f.getDay()+6)%7)}${[...Array(new Date(y,mo+1,0).getDate())].map((_,i)=>{const k=`${y}-${pad(mo+1)}-${pad(i+1)}`;return `<span class="${studied.has(k)?'on ':''}${k===today?'now ':''}${k===p.examDate?'exam':''}" title="${k}">${i+1}</span>`}).join('')}</div>`;
    box.querySelectorAll('button').forEach(b=>b.onclick=()=>{shift+=+b.dataset.s;drawCal();box.querySelector(`[data-s="${b.dataset.s}"]`).focus()})};
  drawCal();
  bindBandSteppers(el);
  $('#gf').onsubmit=async e=>{e.preventDefault();await DB.put('profile',{...await getProfile(),target:$('#gt').value===''?'':+$('#gt').value,examDate:$('#gd').value});toast('Goals saved.');dashboard(el)};
  $('#sf').onsubmit=async e=>{e.preventDefault();const m=Math.round(+$('#smin').value);if(!(m>=1&&m<=720))return toast('Enter minutes between 1 and 720.','err');
    await DB.put('sessions',{day:dayKey(Date.now()),area:$('#sm').value,minutes:m,note:$('#sn').value.trim()});toast('Session saved.');dashboard(el)};
}

/* ---------- profile (autosaves) ---------- */
async function profile(el){
  const p=await getProfile();
  const f=(k,l,t='text',x='')=>`<div><label for="${k}">${l}</label><input id="${k}" data-k="${k}" type="${t}" value="${esc(p[k])}" ${x}></div>`;
  const band=(k,l,min,max,start)=>`<div><label for="${k}">${l}</label>${bandStepperHtml({id:k,k,value:p[k],min,max,start,label:l})}</div>`;
  const ta=(k,l)=>`<label for="${k}">${l}</label><textarea id="${k}" data-k="${k}">${esc(p[k])}</textarea>`;
  el.innerHTML=`<h1>My Profile</h1><p class="mute">Changes save automatically. <span id="st" class="tag">Saved</span></p>
  <div class="card"><h2>Goals</h2><div class="row">${f('name','Name')}${band('target','Target band (optional)',4,9,7)}${f('examDate','Exam date (optional)','date')}${f('dailyMinutes','Daily study minutes','number','min="5" max="720"')}${f('dailyWords','Daily new words','number','min="0" max="100"')}</div>${ta('goals','Personal study goals')}</div>
  <div class="card"><h2>Your own level estimate</h2><p class="mute">Self-reported starting point. Test-based estimates are stored separately.</p><div class="row">${['L','R','W','S'].map(k=>band('self'+k,{L:'Listening',R:'Reading',W:'Writing',S:'Speaking'}[k],0,9,5)).join('')}</div>${ta('strengths','Strengths')}${ta('weaknesses','Weaknesses')}</div>`;
  const save=debounce(async()=>{try{await DB.put('profile',p);badge(p);$('#st').textContent='Saved'}catch(e){$('#st').textContent='Not saved';toast('Could not save: '+e.message,'err')}},400);
  bindBandSteppers(el);
  el.oninput=e=>{const k=e.target.dataset.k;if(!k)return;let v=e.target.value;
    if(e.target.dataset.band!==undefined)v=v===''?'':+v; // band stepper: always a valid half band
    else if(e.target.type==='number'){if(v==='')v='';else{v=+v;const lo=+e.target.min,hi=+e.target.max;if(isNaN(v)||v<lo||v>hi){e.target.setCustomValidity('Out of range');return}}}
    e.target.setCustomValidity('');p[k]=v;$('#st').textContent='Saving…';save()};
}

/* ---------- settings & backup ---------- */
async function settings(el){
  const [c,bk,est,prof]=await Promise.all([DB.counts(),DB.get('kv','lastBackup'),navigator.storage?.estimate?.(),getProfile()]);
  const persisted=await navigator.storage?.persisted?.();
  const th=localStorage.getItem('theme')||'auto';
  el.innerHTML=`<h1>Settings &amp; Backup</h1>
  <div class="card"><h2>Appearance</h2><label for="th">Theme</label><select id="th">${['auto','light','dark'].map(t=>`<option ${t===th?'selected':''}>${t}</option>`).join('')}</select></div>
  <div class="card"><h2>App Icon</h2><div class="ic-bg" role="radiogroup" aria-label="Icon background"><span class="ic-bg-l">Background</span>${Object.entries(ICON_SURFACES).map(([b,v])=>`<label class="ic-bgopt"><input type="radio" name="icbg" value="${b}"${b===getIconBg()?' checked':''}><span>${v.label}</span></label>`).join('')}</div><div role="radiogroup" aria-label="App icon">${['Classic','Minimal','Bubble'].map(g=>`<div class="ic-grp"><h3>${g}</h3><div class="ict">${Object.entries(ICONS).filter(([,v])=>v.group===g).map(([k,v])=>`<label class="ic-opt"><input type="radio" name="ict" value="${k}"${k===getIconId()?' checked':''} aria-label="${g} — ${v.label}"><span class="ic-prev">${iconById(k,{score:+prof.target||0,surface:getIconBg()})}</span><span class="ic-name">${v.label}${k===DEFAULT_ICON?' <em>Default</em>':v.note?` <em>${v.note}</em>`:''}</span></label>`).join('')}</div></div>`).join('')}</div>
   <p class="mute">Pick one of 7 icons: Classic (cap, score and name), Minimal (ring and score only) or Bubble (speech-bubble ring with cap, score and name), on a dark or a white background. The sidebar badge and these previews show your target band (${+prof.target?(+prof.target).toFixed(1):'not set'}) and update when you change it in <a href="#profile">Profile</a>. On Android the home-screen icon switches too and shows your target band.</p></div>
  <div class="grid"><div class="card"><h2>Backup</h2><p class="mute">Last backup: ${bk?new Date(bk.value).toLocaleString():'never'}</p><button id="ex">Download backup file</button>
   <label for="im">Restore from a backup file</label><input id="im" type="file" accept=".json,application/json"><p class="mute">Restoring replaces all current data. Download a backup first.</p></div>
  <div class="card"><h2>Storage</h2><p>${est?`${(est.usage/1048576).toFixed(2)} MB used`:'Usage unavailable'}</p><p class="mute">Protected from automatic clearing: <strong>${persisted?'yes':'not yet'}</strong></p>${persisted?'':'<button id="ps" class="alt">Request protection</button>'}</div>
  <div class="card"><h2>Features and connectivity</h2><p><span class="tag">Works offline</span> Everything built so far.</p><p><span class="tag">Online AI</span> No AI service is connected. No AI evaluation will be shown unless you connect one in a later stage.</p></div></div>
  <div class="card"><h2>Saved data</h2><table>${Object.entries(c).map(([k,v])=>`<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table></div>
  <div class="card"><h2>Erase everything</h2><p class="mute">This permanently deletes all learning history on this device. Type DELETE to enable the button.</p><div class="row"><input id="cf" aria-label="Type DELETE" autocomplete="off"><button id="cl" class="danger" disabled>Erase all data</button></div></div>
  <p class="mute">Note: audio recordings are not part of the backup file yet. That arrives with the Speaking module in Stage 2.</p>`;
  $('#th').onchange=e=>{localStorage.setItem('theme',e.target.value);applyTheme()};
  const iconToast=x=>toast(x==='ok'?'Icon updated! It may take a moment to refresh on your home screen.':x==='web'?'Icon saved. The home-screen icon changes in the Android app.':'Icon saved in the app, but the home-screen icon could not be changed on this device.',x==='fail'?'err':'');
  el.querySelectorAll('input[name=ict]').forEach(r=>r.onchange=async()=>{setIconId(r.value);badge();document.documentElement.dataset.ic=iconAccent(r.value)==='mint'?'mint':'';iconToast(await applyLauncherIcon(r.value))});
  // Dark / White background: redraw every preview in place (no page rebuild), then switch the home-screen icon.
  el.querySelectorAll('input[name=icbg]').forEach(r=>r.onchange=async()=>{setIconBg(r.value);badge();
    el.querySelectorAll('.ic-opt').forEach(l=>{l.querySelector('.ic-prev').innerHTML=iconById(l.querySelector('input').value,{score:+prof.target||0,surface:r.value})});
    iconToast(await applyLauncherIcon(getIconId()))});
  $('#ps')&&($('#ps').onclick=async()=>{const ok=await navigator.storage?.persist?.();toast(ok?'Storage protected.':'The browser declined. Back up regularly instead.',ok?'':'err');settings(el)});
  $('#ex').onclick=async()=>{try{const d=await DB.exportAll();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(d)],{type:'application/json'}));
    a.download=`ielts-companion-backup-${dayKey(Date.now())}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e4);await DB.put('kv',{id:'lastBackup',value:d.exportedAt});toast('Backup downloaded.');settings(el)}catch(e){toast('Backup failed: '+e.message,'err')}};
  $('#im').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());
    if(!confirm(`Replace all current data with this backup (exported ${d.exportedAt||'unknown date'})?`)){e.target.value='';return}
    await DB.importAll(d);badge(await getProfile());toast('Backup restored.');settings(el)}catch(err){toast(err instanceof SyntaxError?'That file is not valid JSON.':err.message,'err');e.target.value=''}};
  $('#cf').oninput=e=>$('#cl').disabled=e.target.value!=='DELETE';
  $('#cl').onclick=async()=>{await DB.clearAll();badge(await getProfile());toast('All data erased.');settings(el)};
}

function pending(el,[,label,stage,desc]){
  el.innerHTML=`<h1>${esc(label)}</h1><div class="card"><p><span class="tag">Planned for Stage ${stage}</span></p><p>${esc(desc)}</p><p class="mute">Not built yet. Nothing here is saved or scored.</p></div>`;
}

// Error & Revision Notebook API, available on every page (later steps call it from Reading, Grammar and Vocabulary).
window.IELTSNotebook={addError:e=>errorNotebook.add(e)};
window.IELTSLibrary={saveMaterial:i=>personalLibrary.saveMaterial(i)};

/* ---------- router ---------- */
function applyTheme(){const t=localStorage.getItem('theme')||'auto';t==='auto'?delete document.documentElement.dataset.theme:document.documentElement.dataset.theme=t}
async function render(){
  stopVoice();
  const r=location.hash.slice(1)||'dashboard',old=$('#view'),el=old.cloneNode(false);old.replaceWith(el); // stale renders write to a detached node
  setActive(r);$('#nav').classList.remove('open');$('#menu').setAttribute('aria-expanded','false');
  try{
    if(r==='dashboard')await dashboard(el);else if(r==='profile')await profile(el);else if(r==='settings')await settings(el);else if(r==='mocks')await mocks(el);else if(MODS.includes(r)){resetLibraryUi();await library(el,r)}else if(r==='bands')await (await import('./bands.js')).bands(el,{toast,onTarget:badge});else if(r==='history')await historyPage(el);else if(r==='vocabulary'||r==='vocabulary-compounds')await (await import('./vocab.js')).vocab(el,r.slice(11));else if(r==='tips'||r.startsWith('tips-'))await (await import('./tips.js')).tips(el,r.slice(5));else if(r==='masterclass'||r.startsWith('masterclass-'))(await import('./masterclass.js')).masterclass(el,r.slice(12),{toast});else if(r==='grammar')await (await import('./grammar.js')).grammar(el);else if(r==='pronunciation')await (await import('./pronunciation.js')).pronunciation(el);else if(r==='library')await (await import('./personal-library.js')).personalLibraryPage(el,{toast});else if(r==='notebook')await (await import('./notebook.js')).notebookPage(el,{toast});else if(r==='analytics')await (await import('./analytics.js')).analyticsPage(el,SECTIONS);else if(r==='planner')await (await import('./planner.js')).planner(el,{toast,getProfile,onProfile:badge});
    else{const s=SECTIONS.find(x=>x[0]===r);s?pending(el,s):go('dashboard')}
  }catch(e){el.innerHTML=`<div class="notice"><strong>Something went wrong.</strong> ${esc(e.message)} Reload the page. Your saved data is not affected.</div>`}
  try{const p=await getProfile();badge(p);$('#who').textContent=p.name||'My profile'}catch(e){}
  el.focus();
  if(!window.__appReady){window.__appReady=true;dispatchEvent(new Event('ielts:ready'))}
}
buildNav();
$('#menu').onclick=()=>{const o=$('#nav').classList.toggle('open');$('#menu').setAttribute('aria-expanded',o)};
$('#scrim').onclick=()=>{$('#nav').classList.remove('open');$('#menu').setAttribute('aria-expanded','false')};
addEventListener('hashchange',render);
addEventListener('keydown',e=>{if(e.key==='Escape'){$('#nav').classList.remove('open');$('#menu').setAttribute('aria-expanded','false')}});
initNav(render);
DB.open().then(render).catch(e=>{$('#view').innerHTML=`<div class="notice">Storage is unavailable: ${esc(e.message)}. Private browsing modes often block it.</div>`});
if('serviceWorker'in navigator&&location.protocol!=='file:'&&!window.Capacitor?.isNativePlatform?.())navigator.serviceWorker.register('sw.js').catch(()=>{});
