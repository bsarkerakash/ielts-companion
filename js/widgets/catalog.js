// The widget catalogue: which saved sources each widget needs and how it looks at 1x1, 2x1 and 2x2. No DOM, no storage.
// Every value and action is a link to an existing page.
import * as M from './model.js';
import {buildSummary} from '../planner/summary.js';

export const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const cap=s=>s?s[0].toUpperCase()+s.slice(1):'';
const date=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
const weekday=(day,style)=>new Date(day+'T12:00').toLocaleDateString('en-GB',{weekday:style});
const plural=(n,w)=>n+' '+w+(n===1?'':'s');

// go = optional view hint for the Vocabulary Bank (see intent.js)
const link=(route,inner,cls='',go,label)=>`<a class="${cls}" href="#${esc(route)}"${go?` data-go="${esc(JSON.stringify(go))}"`:''}${label?` aria-label="${esc(label)}"`:''}>${inner}</a>`;
const big=(n,label,route,go)=>link(route,`<b class="wg-big">${esc(n)}</b><span class="wg-sub">${esc(label)}</span>`,'wg-metric',go);
const empty=(text,action,route,go)=>`<div class="wg-empty"><p class="wg-sub">${esc(text)}</p>${link(route,esc(action),'wg-cta',go)}</div>`;
const sk=k=>M.SKILLS.includes(k)?' wg-sk-'+k:'';
const chips=a=>`<div class="wg-chips">${a.map(([k,v,route,skill,go])=>link(route,`<span>${esc(k)}</span> <b>${esc(v)}</b>`,'wg-chip'+sk(skill),go)).join('')}</div>`;
const meter=(label,value,max,route,skill,go,text)=>link(route,`<span class="wg-ml"><span>${esc(label)}</span><b>${esc(text??value+'/'+max)}</b></span><span class="wg-bar" aria-hidden="true"><i style="width:${max>0?Math.min(100,value/max*100):0}%"></i></span>`,'wg-meter'+sk(skill),go);
const rows=a=>`<ul class="wg-rows">${a.map(([main,side,route,skill,go])=>`<li>${link(route,`<span>${esc(main)}</span><small>${esc(side)}</small>`,'wg-line'+sk(skill),go)}</li>`).join('')}</ul>`;
const cta=(text,route,go)=>link(route,esc(text),'wg-cta',go);
// Large cards with only a few records offer the four practice pages instead of leaving space empty.
const practise=()=>`<div class="wg-practise"><span class="wg-sub">Practise</span><div class="wg-chips">${M.SKILLS.map(k=>link(k,cap(k),'wg-chip'+sk(k))).join('')}</div></div>`;

export const CATS=['General & Productivity','IELTS Masterclass','Vocabulary Bank','IELTS Performance','Quick Access','More widgets'];
export const W={}; // type -> {c:category, t:title, to:route, need:[sources], m(data,now), r(model,wide,tall), extra(model)}
const def=(type,c,t,to,need,m,r,extra)=>W[type]={c,t,to,need,m,r,extra};

/* ---------- A. General & Productivity ---------- */
def('study',0,'Daily study goal','planner',['sessions','kv','profile'],M.study,(s,w,t)=>{
  if(!s.goal)return empty('No daily goal set.','Set a goal','planner');
  const left=Math.max(0,s.goal-s.today),note=left?`${left} min to go`:'Goal reached';
  return big(s.today+' / '+s.goal,'minutes today','planner')+meter(note,Math.min(s.today,s.goal),s.goal,'planner',null,null,Math.min(100,Math.round(s.today/s.goal*100))+'%')
    +(t?chips([['Last 7 days',s.weekMin+' min','planner'],['Streak',plural(s.streak,'day'),'planner']])+cta('Start focus timer','planner'):'')
    +(w&&s.goalDefault?link('profile','Using the 60 min default. Change it','wg-note'):'');
},()=>[['Edit study goal','planner']]);
const dots=week=>link('planner',week.map(d=>`<span class="${d.min||d.studied?'on':''}"><i></i>${esc(weekday(d.day,'narrow'))}</span>`).join(''),'wg-dots',null,'Days studied in the last 7: '+week.filter(d=>d.min).map(d=>weekday(d.day,'long')).join(', '));
def('streak',0,'Study streak','planner',['sessions','kv','profile'],M.study,(s,w,t)=>{
  if(!s.any)return empty('No study sessions logged yet.','Start a session','planner');
  return big(s.streak,s.streak===1?'day in a row':'days in a row','planner')+(w?dots(s.week):'')
    +(t?chips([['Studied today',s.studiedToday?'Yes':'Not yet','planner'],['Days logged',s.days,'analytics']]):'');
});
const chart=week=>{const max=Math.max(1,...week.map(d=>d.min));return link('analytics',week.map(d=>`<span><i style="height:${Math.round(d.min/max*100)}%"></i><small>${esc(weekday(d.day,'narrow'))}</small></span>`).join(''),'wg-chart',null,'Minutes per day: '+week.map(d=>weekday(d.day,'short')+' '+d.min).join(', '))};
def('week',0,'Weekly activity','analytics',['sessions','kv','profile'],M.study,(s,w,t)=>{
  if(!s.weekMin)return empty('No study time logged in the last 7 days.','Log study time','planner');
  const head=big(s.weekMin,'minutes, last 7 days','analytics');
  if(!w)return head+chips([['Active days',s.activeDays+' of 7','analytics']]);
  return head+chart(s.week)+(t?rows(s.week.slice(-4).reverse().map(d=>[weekday(d.day,'long'),d.min+' min','planner'])):'');
});
def('countdown',0,'Exam countdown','planner',['profile'],M.exam,(e,w,t)=>{
  if(e.days==null)return empty('No exam date saved.','Set your exam date','planner');
  const past=e.days<0,d=new Date(e.date+'T00:00').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'});
  return big(e.days===0?'Today':Math.abs(e.days),e.days===0?'is your exam date':past?'days since the exam date':e.days===1?'day to go':'days to go','planner')
    +(w?chips([['Date',d,'planner'],['Target',e.target??'Not set','profile']]):'')
    +(t?chips([['Weeks',Math.floor(Math.abs(e.days)/7),'planner']])+cta(past?'Set a new date':'Open your study plan','planner'):'');
},()=>[['Edit date and target','planner']]);

/* ---------- B. IELTS Masterclass ---------- */
const trackMeters=m=>m.tracks.map(x=>meter(cap(x.track),x.done,x.total,'masterclass-'+x.track,x.track)).join('');
const lessonRoute=c=>'masterclass-'+c.id;
def('masterclass',1,'Masterclass progress','masterclass',['master','notebook'],M.masterclass,(m,w,t)=>{
  const head=big(m.done+'/'+m.total,'classes done','masterclass');
  if(!w)return head+meter('Overall',m.done,m.total,'masterclass',null,null,Math.round(m.done/m.total*100)+'%');
  return t?head+trackMeters(m):`<div class="wg-split">${head}<div>${trackMeters(m)}</div></div>`;
},m=>m.next?[['Continue next class',lessonRoute(m.next)]]:[]);
def('continue',1,'Continue learning','masterclass',['master','notebook'],M.masterclass,(m,w,t)=>{
  if(!m.next)return empty('Every published lesson is complete.','Review in Revision Centre','masterclass-revision');
  const c=m.next;
  return link(lessonRoute(c),`<small>${esc(cap(c.track))} · Class ${c.no}</small><b>${esc(c.title)}</b><span class="wg-cta">${m.resumed?'Resume lesson':'Start lesson'}</span>`,'wg-lesson'+sk(c.track))
    +(t?rows(m.tracks.filter(x=>x.next&&x.next!==c).map(x=>[x.next.title,cap(x.track),lessonRoute(x.next),x.track])):'');
});
def('favourites',1,'Favourite classes','masterclass-revision',['master','notebook'],M.masterclass,(m,w,t)=>{
  const f=m.favourites;
  if(!f.length)return empty('Bookmark a lesson to keep it here.','Browse classes','masterclass');
  if(!w)return big(f.length,f.length===1?'bookmarked class':'bookmarked classes','masterclass-revision');
  return rows(f.slice(0,t?6:2).map(c=>[c.title,cap(c.track),lessonRoute(c),c.track]))+(f.length>(t?6:2)?cta(`All ${f.length} bookmarks`,'masterclass-revision'):t?cta('Browse all classes','masterclass'):'');
});
def('revision',1,'Revision queue','masterclass-revision',['master','notebook'],M.masterclass,(m,w,t)=>{
  const q=m.queue;
  if(!q.length)return empty('Nothing queued. Use “Add to Revision” inside a lesson.','Open Revision Centre','masterclass-revision');
  if(!w)return big(m.queueItems,m.queueItems===1?'item to revise':'items to revise','masterclass-revision');
  return rows(q.slice(0,t?6:2).map(c=>[c.title,plural(c.items,'item'),lessonRoute(c),c.track]))+cta(`Revision Centre (${m.queueItems})`,'masterclass-revision');
});

/* ---------- C. Vocabulary Bank ---------- */
const VN=['vocab','kv','upgrades','bee'],toWords={tab:'words'},toUp={tab:'upgrades'},toPh={tab:'phrases'},toBee={tab:'quiz',bee:true};
def('vprogress',2,'Vocabulary progress','vocabulary',VN,M.vocabulary,(v,w,t)=>{
  const bars=[['Words',v.words.mastered,v.words.total,'vocabulary',toWords],['Band Upgrades',v.upgrades.mastered,v.upgrades.total,'vocabulary',toUp],
    ['Phrases & Idioms',v.phrases.mastered,v.phrases.total,'vocabulary',toPh],['Compounds practised',v.compounds.practised,v.compounds.total,'vocabulary-compounds',null]];
  if(!w)return big(v.words.mastered,`of ${v.words.total} words mastered`,'vocabulary',toWords)+chips([['Upgrades',v.upgrades.mastered,'vocabulary',null,toUp],['Phrases',v.phrases.mastered,'vocabulary',null,toPh],['Compounds',v.compounds.practised,'vocabulary-compounds']]);
  const list=bars.map(([l,n,max,r,go])=>meter(l,n,max,r,null,go)).join('');
  if(!t)return `<div class="wg-two">${list}</div>`;
  return list+chips([['Words learning',v.words.learning,'vocabulary',null,toWords],['Upgrades learning',v.upgrades.learning,'vocabulary',null,toUp],['Weak compounds',v.compounds.weak,'vocabulary-compounds']]);
});
def('wotd',2,'Word of the day','vocabulary',['vocab'],M.wordOfDay,(x,w,t)=>{
  if(!x)return empty('Your word list is empty.','Add words','vocabulary',toWords);
  const go={tab:'words',q:x.word},meaning=x.def||x.bn;
  return link('vocabulary',`<b class="wg-word">${esc(x.word)}</b>${x.pos?`<small>${esc(x.pos)}${w&&x.ipa?' · '+esc(x.ipa):''}</small>`:''}${w&&meaning?`<span>${esc(meaning)}</span>`:''}${t&&x.def&&x.bn?`<span lang="bn">${esc(x.bn)}</span>`:''}${t&&x.ex?`<em>${esc(x.ex)}</em>`:''}`,'wg-wotd',go);
});
def('vocab',2,'Revision reminder','vocabulary',VN,M.vocabulary,(v,w,t)=>{
  const n=v.due.words+v.due.upgrades;
  const head=big(n,n===1?'review due':'reviews due','vocabulary',v.due.words||!v.due.upgrades?toWords:toUp);
  if(!w)return head;
  return head+chips([['Words',v.due.words,'vocabulary',null,toWords],['Upgrades',v.due.upgrades,'vocabulary',null,toUp]])
    +(t?chips([['Not yet reviewed',v.due.unreviewed,'vocabulary',null,toWords],['Weak compound spellings',v.compounds.weak,'vocabulary-compounds']])+cta('Start flashcards','vocabulary',{tab:'cards'}):'');
});
def('bee',2,'Spelling Bee progress','vocabulary',['bee'],M.spellingBee,(b,w,t)=>{
  if(!b.attempts)return empty('No spelling practice yet.','Start Spelling Bee','vocabulary',toBee);
  return big(b.accuracy+'%','spelling accuracy','vocabulary',toBee)
    +(w?chips([['Words practised',b.practised,'vocabulary',null,toBee],['Weak',b.weak,'vocabulary',null,toBee]]):'')
    +(t?chips([['Attempts',b.attempts,'vocabulary',null,toBee],['Mastered',b.mastered,'vocabulary',null,toBee],['Best streak',b.best,'vocabulary',null,toBee]])+cta('Practise spelling','vocabulary',toBee):'');
});
def('recent',2,'Recently added','vocabulary',VN,M.vocabulary,(v,w,t)=>{
  const a=v.recent;
  if(!a.length)return empty('Words you add will show here.','Add a word','vocabulary',toWords);
  const go=x=>({tab:'words',q:x.word});
  if(!w)return link('vocabulary',`<b class="wg-word">${esc(a[0].word)}</b><small>added ${esc(date(a[0].at))}</small>`,'wg-wotd',go(a[0]));
  if(!t)return chips(a.slice(0,4).map(x=>[x.word,date(x.at),'vocabulary',null,go(x)]));
  return rows(a.map(x=>[x.word,x.bn||date(x.at),'vocabulary',null,go(x)]));
});

/* ---------- D. IELTS Performance ---------- */
const PN=['attempts','writing','speaking'],ORIGIN={listening:'listening',reading:'reading',writing:'writing',speaking:'speaking'};
def('skills',3,'Four skills overview','history',PN,M.fourSkills,(a,w,t)=>{
  if(t)return `<div class="wg-skills tall">${a.map(s=>link(ORIGIN[s.skill],`<span class="wg-petal" aria-hidden="true"></span><b>${cap(s.skill)}</b><span>${s.last?esc(s.last.label+' · '+date(s.last.at)):'No saved result'}</span><small>${plural(s.count,'record')}</small>`,'wg-skill'+sk(s.skill))).join('')}</div>`;
  return `<div class="wg-skills${w?'':' compact'}">${a.map(s=>link(ORIGIN[s.skill],`<span class="wg-petal" aria-hidden="true"></span><b>${w?cap(s.skill):cap(s.skill)[0]}</b><span>${w?esc(s.last?s.last.label:'None yet'):s.count}</span>`,'wg-skill'+sk(s.skill),null,cap(s.skill)+': '+(s.last?plural(s.count,'record')+', latest '+s.last.label:'no saved result'))).join('')}</div>`;
});
def('tests',3,'Recent practice','history',PN,M.results,(a,w,t)=>{
  if(!a.length)return empty('No saved practice results yet.','Start a Reading test','reading');
  const x=a[0];
  if(!w)return link(x.route,`<small>${esc(cap(x.skill))}</small><b class="wg-word">${esc(x.label)}</b><small>${esc(date(x.at))}</small>`,'wg-wotd'+sk(x.skill));
  return rows(a.slice(0,t?6:2).map(r=>[cap(r.skill)+' · '+r.label,date(r.at),r.route,r.skill]))+(t&&a.length<4?practise():'');
},()=>[['Mock test','mocks']]);
def('target',3,'Target band progress','bands',['profile',...PN],M.targetProgress,(p,w,t)=>{
  if(p.target==null)return empty('No target band set.','Set your target','profile');
  const have=p.modules.filter(m=>m.band!=null).length;
  const head=big(p.target.toFixed(1),p.isDefault?'target band (app default)':'target band','profile');
  if(!p.any)return head+(w?link('mocks','No saved band results yet','wg-note'):link('mocks','No band results yet','wg-note'));
  if(!w)return head+chips([['Skills with a band',have+' of 4','history']]);
  if(!t)return head+chips(p.modules.map(m=>[cap(m.skill),m.band==null?'–':m.band.toFixed(1),m.band==null?m.skill:'history',m.skill]));
  return head+p.modules.map(m=>meter(cap(m.skill),m.band??0,p.target,m.band==null?m.skill:'history',m.skill,null,m.band==null?'No result':m.gap?`${m.band.toFixed(1)} · ${m.gap.toFixed(1)} to go`:`${m.band.toFixed(1)} · met`)).join('')
    +chips([['Overall',p.overall==null?'Needs all 4':p.overall.toFixed(1),'history']]);
});

/* ---------- E. Quick Access ---------- */
def('plan',4,"Today's tasks",'planner',['kv'],M.todayTasks,(p,w,t)=>{
  if(!p.total)return empty('No tasks planned.','Add a task','planner');
  const head=big(p.done+'/'+p.total,'tasks done','planner');
  if(!w)return head;
  const list=rows(p.tasks.slice(0,t?5:2).map(x=>[(x.completed?'✓ ':'○ ')+x.title,x.durationMin+' min',x.route.slice(1),x.module]));
  return t?head+list+cta('Open planner','planner'):list+cta(`${p.done}/${p.total} done · Open planner`,'planner');
});
const LAUNCH=[['listening','Listening'],['reading','Reading'],['writing','Writing'],['speaking','Speaking'],['vocabulary','Vocabulary'],['masterclass','Masterclass'],['grammar','Grammar'],['pronunciation','Pronunciation'],['planner','Planner'],['notebook','Notebook'],['mocks','Mock test'],['tips','Tips']];
def('launch',4,'Quick launch','dashboard',[],()=>LAUNCH,(a,w,t)=>`<div class="wg-launch">${a.slice(0,t?12:w?6:4).map(([r,l])=>link(r,esc(l),'wg-tile'+sk(r))).join('')}</div>`);
def('resume',4,'Continue practice','reading',['kv','writing','speaking','master','notebook'],M.unfinished,(a,w,t)=>{
  if(!a.length)return empty('Nothing unfinished.','Start practising','reading');
  const x=a[0];
  if(!w)return link(x.route,`<small>${esc(cap(x.skill))}</small><b>${esc(x.title)}</b><span class="wg-cta">Continue</span>`,'wg-lesson'+sk(x.skill));
  return rows(a.slice(0,t?6:2).map(r=>[r.title,r.note,r.route,r.skill]))+(!t&&a.length>2?cta(`${a.length-2} more: open the largest size`,x.route):'')+(t&&a.length<4?practise():'');
});

/* ---------- More widgets (from earlier versions; kept so saved layouts keep working) ---------- */
def('errors',5,'Error Notebook','notebook',['notebook'],d=>{const a=(Array.isArray(d.notebook?.entries)?d.notebook.entries:[]).filter(e=>e&&typeof e==='object'),open=a.filter(e=>e.status!=='mastered');return {open:open.length,mastered:a.length-open.length,titles:open.slice(-4).reverse().map(e=>String(e.title||'Untitled'))}},
  (e,w,t)=>big(e.open,'need review','notebook')+(w?chips([['Mastered',e.mastered,'notebook']]):'')+(t&&e.titles.length?rows(e.titles.map(x=>[x,'Review','notebook'])):''));
def('words',5,'Saved words','vocabulary',VN,M.vocabulary,(v,w)=>!v.words.total?empty('No words saved yet.','Add words','vocabulary',toWords):big(v.words.total,'saved words','vocabulary',toWords)+(w?chips([['Mastered',v.words.mastered,'vocabulary',null,toWords]]):''));
def('compounds',5,'Compound Words','vocabulary-compounds',VN,M.vocabulary,(v,w)=>big(v.compounds.total,'compounds to study','vocabulary-compounds')+(w?chips([['Weak spellings',v.compounds.weak,'vocabulary-compounds']]):''));
def('bands',5,'Band estimates','bands',['profile','kv'],d=>{const one=(a,id)=>Array.isArray(a)?a.find(r=>r?.id===id):undefined;return buildSummary({profile:one(d.profile,'me'),bands:one(d.kv,'bands')}).bands},
  (b,w,t)=>!b.hasData?empty('No estimate saved.','Open Band Score Engine','bands'):big(b.overall?.band??'–','overall estimate','bands')+(w?chips(Object.entries(b.modules).map(([k,m])=>[cap(k),m.band??'–','bands',k])):'')+(t&&b.overall?.gap!=null?chips([['Gap to target',b.overall.gap,'bands']]):''));
M.SKILLS.forEach((k,i)=>def('mc-'+k,5,cap(k)+' classes','masterclass-'+k,['master','notebook'],M.masterclass,(m,w,t)=>{const x=m.tracks[i];return big(x.done+'/'+x.total,'classes done','masterclass-'+k)+(w?meter(cap(k),x.done,x.total,'masterclass-'+k,k):'')+(t&&x.next?rows([[x.next.title,'Next',lessonRoute(x.next),k]]):'')}));
[...M.SKILLS,'pronunciation','grammar','tips'].forEach(k=>def('go-'+k,5,k==='tips'?'Tips & Tricks':cap(k),k,[],()=>null,()=>empty('Shortcut','Open',k)));
