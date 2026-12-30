// Grammar Academy: lesson browser, lesson reader, practice and progress.
// Storage: IndexedDB kv record "grammar:progress"; wrong answers feed the "mistakes" store (category "Grammar: <lesson>"); filters in localStorage.
import * as DB from './db.js';
import {enterSub,subDepth} from './nav.js';
import {canSpeak,speak,stop,getAccent,setAccent} from './speech.js';
import {PILLARS,BANDS,SOURCES,BOOKS,CTX,LESSONS,byId,check} from './grammar-data.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='grammar:progress',FKEY='grammar:filters';
const PASS=.75; // share of correct answers that completes a lesson automatically
const toast=(m,t='')=>{const h=document.querySelector('#toasts');if(!h)return;const e=document.createElement('div');e.className='toast '+t;e.textContent=m;h.append(e);setTimeout(()=>e.remove(),3800)};
const SRC_LABEL={b1:'Book 1',b2:'Book 2',both:'Both Books'};
const PNAME=Object.fromEntries(PILLARS.map(p=>[p[0],p[1]]));
const F0={q:'',pillar:'',band:'',src:'',status:''};
const loadFilters=()=>{try{return {...F0,...JSON.parse(localStorage.getItem(FKEY)||'{}')}}catch{return {...F0}}};
const saveFilters=f=>{try{localStorage.setItem(FKEY,JSON.stringify(f))}catch{}};

// progress shape: {id, lessons:{[lessonId]:{done, doneAt, tries, right, res:{[i]:0|1}}}}
const lp=(P,id)=>P.lessons[id]||={done:false,tries:0,right:0,res:{}};
const save=P=>DB.put('kv',P);
async function load(){const p=await DB.get('kv',KEY);return p&&p.lessons?p:{id:KEY,lessons:{}}}
const pct=(a,b)=>b?Math.round(a/b*100):null;

const state={view:'list',id:null,tab:'lesson',filters:loadFilters()};
// Browser Back from a lesson returns to the lesson list (a lesson is one history entry above the Grammar Academy page).
let closeLesson=null,listDepth=0;
addEventListener('popstate',()=>{if(subDepth()<=listDepth)closeLesson?.()});

function matches(l,f){
  if(f.pillar&&l.p!==f.pillar)return false;
  if(f.band&&l.band!==f.band)return false;
  if(f.src&&(f.src==='both'?l.src!=='both':!(l.src===f.src||l.src==='both')))return false;
  if(f.q){const t=(l.title+' '+l.bnTitle+' '+l.rule+' '+PNAME[l.p]+' '+l.examples.map(e=>e.en).join(' ')).toLowerCase();if(!f.q.toLowerCase().split(/\s+/).every(w=>t.includes(w)))return false}
  return true;
}
function filterLabel(f){
  const bits=[f.pillar&&PNAME[f.pillar],f.band&&'Band '+f.band,f.src&&SRC_LABEL[f.src],f.status&&(f.status==='done'?'Completed':'Not completed'),f.q&&'“'+f.q+'”'].filter(Boolean);
  return bits.length>1?bits.length+' filters':bits[0]||'All topics';
}
const SPK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/></svg>';
const sayBtn=(what,label)=>canSpeak?`<button type="button" class="spk g-spk" data-say="${what}" aria-label="${label}" aria-pressed="false" title="${label}">${SPK}</button>`:'';
const accentBtn=()=>canSpeak?`<button type="button" class="vaccent g-accent" title="Change voice accent" aria-label="Voice accent: ${getAccent()==='en-GB'?'British':'American'}. Change">${getAccent()==='en-GB'?'UK':'US'} voice</button>`:'';
const bandTag=b=>`<span class="g-tag g-band">Band ${esc(b)}</span>`;
const srcTag=s=>`<span class="g-tag g-src ${s}">${SRC_LABEL[s]}</span>`;

export async function grammar(el){
  // Every visit starts on the lesson list with All Pillars and no filters (the module stays loaded between visits, so reset its state here).
  Object.assign(state,{view:'list',id:null,tab:'lesson',filters:{...F0}});try{localStorage.removeItem(FKEY)}catch{}
  const P=await load();
  const done=()=>LESSONS.filter(l=>P.lessons[l.id]?.done).length;
  const acc=()=>{let t=0,r=0;for(const v of Object.values(P.lessons)){t+=v.tries||0;r+=v.right||0}return pct(r,t)};

  function shell(inner){
    const a=acc(),f=state.filters;
    el.innerHTML=`<div class="gram"><div class="ghead"><div><span class="g-badge">Masterclass · Module</span><h1>Grammar Academy</h1>
    <p>Master the structures behind Band 7.0–8.5 writing and speaking, with plain-English rules, Bengali notes and instant-feedback practice.</p></div></div>
    <div class="gstats" aria-label="Summary">${[['Total topics',LESSONS.length,''],['Lessons completed',`${done()}<small> / ${LESSONS.length}</small>`,'ok'],['Practice accuracy',a==null?'—':a+'%','acc'],['Active filter',`<span class="gf">${esc(filterLabel(f))}</span>`,'flt']].map(([l,v,c])=>`<div class="gstat ${c}"><b>${v}</b><span>${l}</span></div>`).join('')}</div>${inner}</div>`;
  }

  /* ---------- list view ---------- */
  function listView(){
    stop();state.view='list';const f=state.filters;
    shell(`<div class="gfilters" role="search"><label class="gsearch"><span class="sr">Search lessons</span><input id="gq" type="search" placeholder="Search topics, rules or examples" value="${esc(f.q)}" autocomplete="off"></label>
      <select id="gb" aria-label="IELTS band">${[['','All bands'],...BANDS.map(b=>[b,'Band '+b])].map(([v,l])=>`<option value="${v}"${f.band===v?' selected':''}>${l}</option>`).join('')}</select>
      <select id="gs" aria-label="Source book">${[['','Both books'],...SOURCES.map(([v,l])=>[v,l==='Both Books'?'In both':l])].map(([v,l])=>`<option value="${v}"${f.src===v?' selected':''}>${l}</option>`).join('')}</select>
      <select id="gt" aria-label="Status">${[['','Any status'],['todo','To do'],['done','Done']].map(([v,l])=>`<option value="${v}"${f.status===v?' selected':''}>${l}</option>`).join('')}</select>
      <button class="gbtn ghost sm" id="greset" type="button">Reset</button></div>
      <div class="gpills" role="group" aria-label="Grammar pillars"><button type="button" data-p="" aria-pressed="${!f.pillar}">All pillars <i>${LESSONS.length}</i></button>${PILLARS.map(([k,n])=>`<button type="button" data-p="${k}" aria-pressed="${f.pillar===k}">${esc(n)} <i>${LESSONS.filter(l=>l.p===k).length}</i></button>`).join('')}</div>
      <div id="glist"></div>`);
    drawList();
    const upd=()=>{saveFilters(state.filters);refreshStrip();drawList()};
    el.querySelector('#gq').oninput=e=>{state.filters.q=e.target.value.trim();upd()};
    el.querySelector('#gb').onchange=e=>{state.filters.band=e.target.value;upd()};
    el.querySelector('#gs').onchange=e=>{state.filters.src=e.target.value;upd()};
    el.querySelector('#gt').onchange=e=>{state.filters.status=e.target.value;upd()};
    el.querySelector('#greset').onclick=()=>{state.filters={...F0};saveFilters(state.filters);listView()};
    el.querySelectorAll('.gpills button').forEach(b=>b.onclick=()=>{state.filters.pillar=b.dataset.p;saveFilters(state.filters);listView();el.querySelector(`.gpills [data-p="${b.dataset.p}"]`)?.focus()});
  }
  function refreshStrip(){const s=el.querySelector('.gstat.flt .gf');if(s)s.textContent=filterLabel(state.filters)}
  function drawList(){
    const f=state.filters,box=el.querySelector('#glist');
    const vis=LESSONS.filter(l=>matches(l,f)&&(!f.status||(f.status==='done'?!!P.lessons[l.id]?.done:!P.lessons[l.id]?.done)));
    if(!vis.length){box.innerHTML='<div class="empty">No lessons match these filters. Try clearing the search or choosing another pillar.</div>';return}
    box.innerHTML=PILLARS.map(([k,n,d])=>{
      const ls=vis.filter(l=>l.p===k);if(!ls.length)return '';
      const dn=ls.filter(l=>P.lessons[l.id]?.done).length;
      return `<section class="gsec" aria-labelledby="gp-${k}"><div class="gsec-h"><h2 id="gp-${k}">${esc(n)}</h2><span class="mute">${esc(d)} · ${dn}/${ls.length} completed</span></div>
      <div class="gcards">${ls.map(l=>{const v=P.lessons[l.id],a=pct(v?.right,v?.tries);
        return `<button class="gcard${v?.done?' is-done':''}" type="button" data-id="${l.id}" data-n="${LESSONS.filter(x=>x.p===k).indexOf(l)+1}"><span class="gc-top">${bandTag(l.band)}${srcTag(l.src)}${v?.done?'<span class="g-tag g-ok">Completed</span>':''}</span>
        <b class="gc-t">${esc(l.title)}</b><span class="bn">${esc(l.bnTitle)}</span>
        <span class="gc-f">${l.ex.length} exercises${a!=null?` · ${a}% accuracy`:''}<span class="gc-go" aria-hidden="true">Open →</span></span></button>`}).join('')}</div></section>`}).join('');
    box.querySelectorAll('.gcard').forEach(c=>c.onclick=()=>openLesson(c.dataset.id));
  }

  /* ---------- lesson view ---------- */
  function openLesson(id,tab='lesson'){if(state.view!=='lesson'){listDepth=subDepth();enterSub()}state.id=id;state.tab=tab;lessonView();window.scrollTo?.({top:0})}
  function lessonView(){
    stop();state.view='lesson';const l=byId(state.id);if(!l)return listView();
    const v=lp(P,l.id),idx=LESSONS.findIndex(x=>x.id===l.id),prev=LESSONS[idx-1],next=LESSONS[idx+1];
    const tabs=[['lesson','Lesson'],['books','Compare books'],['practice',`Practice (${l.ex.length})`]];
    shell(`<div class="glesson"><div class="gnav"><button class="gbtn ghost sm" id="gback" type="button">← All lessons</button>
      <span class="gnav-r"><button class="gbtn ghost sm" id="gprev" type="button"${prev?'':' disabled'}>← Previous</button><button class="gbtn ghost sm" id="gnext" type="button"${next?'':' disabled'}>Next →</button></span></div>
      <header class="gl-head"><div class="gc-top">${bandTag(l.band)}${srcTag(l.src)}<span class="g-tag">${esc(PNAME[l.p])}</span></div>
      <h2 class="gl-t">${esc(l.title)}</h2><p class="bn gl-bn">${esc(l.bnTitle)}</p>
      <div class="gl-act"><button class="gbtn ${v.done?'ghost':'pri'}" id="gdone" type="button" aria-pressed="${!!v.done}">${v.done?'✓ Completed · undo':'Mark lesson complete'}</button>
      <span class="mute">${v.tries?`Practice: ${v.right}/${v.tries} correct (${pct(v.right,v.tries)}%)`:'No practice attempts yet'}</span></div></header>
      <div class="gtabs" role="group" aria-label="Lesson sections">${tabs.map(([k,n])=>`<button type="button" data-tab="${k}" aria-pressed="${state.tab===k}">${n}</button>`).join('')}</div>
      <div id="gbody"></div></div>`);
    el.querySelector('#gback').onclick=()=>subDepth()>listDepth?history.back():listView();
    el.querySelector('#gprev').onclick=()=>prev&&openLesson(prev.id,state.tab);
    el.querySelector('#gnext').onclick=()=>next&&openLesson(next.id,state.tab);
    el.querySelector('#gdone').onclick=async()=>{v.done=!v.done;v.doneAt=v.done?Date.now():null;await save(P);toast(v.done?'Lesson marked complete.':'Lesson marked not complete.');lessonView()};
    el.querySelectorAll('.gtabs button').forEach(b=>b.onclick=()=>{state.tab=b.dataset.tab;lessonView()});
    const body=el.querySelector('#gbody');
    if(state.tab==='lesson')body.innerHTML=lessonHtml(l);else if(state.tab==='books')body.innerHTML=booksHtml(l);else practice(l,body);
    wireVoice(l,body);
  }
  function wireVoice(l,body){
    body.querySelectorAll('[data-say]').forEach(b=>b.onclick=()=>{const w=b.dataset.say;speak(w==='rule'?l.rule:w==='all'?l.examples.map(e=>e.en):l.examples[+w].en,b)});
    const a=body.querySelector('.g-accent');if(a)a.onclick=()=>{stop();setAccent(getAccent()==='en-GB'?'en-US':'en-GB');a.outerHTML=accentBtn();wireVoice(l,body)};
  }
  const lessonHtml=l=>`<div class="gcols"><div class="gmain">
    <section class="card"><div class="g-h"><h3>Rule summary</h3><span>${accentBtn()}${sayBtn('rule','Listen to the rule summary')}</span></div><p class="g-rule">${esc(l.rule)}</p><p class="bn gbn"><span class="g-lab">বাংলা</span>${esc(l.bn)}</p></section>
    <section class="g-formula" aria-label="Sentence pattern"><h3>Sentence pattern</h3>${l.formula.map(f=>`<code>${esc(f)}</code>`).join('')}</section>
    <section class="card"><div class="g-h"><h3>IELTS example sentences</h3>${sayBtn('all','Listen to all examples')}</div><ul class="g-ex">${l.examples.map((e,i)=>`<li><span>${esc(e.en)}</span><em class="g-tag g-ctx">${esc(CTX[e.ctx]||e.ctx)}</em>${sayBtn(i,'Listen to this example')}</li>`).join('')}</ul></section>
    <section class="card"><h3>Common mistakes</h3><div class="g-mist">${l.mistakes.map(m=>`<div class="g-pair"><p class="bad"><span aria-hidden="true">✗</span><span class="sr">Incorrect: </span>${esc(m.x)}</p><p class="good"><span aria-hidden="true">✓</span><span class="sr">Correct: </span>${esc(m.o)}</p><p class="why">${esc(m.why)}</p></div>`).join('')}</div></section></div>
    <aside class="gside"><section class="card g-ielts"><h3>IELTS relevance</h3><p><b>Writing</b>${esc(l.ielts.w)}</p><p><b>Speaking</b>${esc(l.ielts.s)}</p><p class="mute">Source: ${esc(Object.entries(l.refs).map(([k,x])=>SRC_LABEL[k]+' · '+x).join(' / '))}</p></section></aside></div>`;
  const booksHtml=l=>{
    const col=k=>`<section class="card g-book ${k}"><h3>${esc(BOOKS[k])}</h3>${l.refs[k]?`<p class="mute">${esc(l.refs[k])}</p>`:''}${l[k]?.length?`<ul>${l[k].map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`:`<p class="mute">This book does not treat this topic separately; use the other column.</p>`}</section>`;
    return `<p class="mute g-note">Notes below are written for this app and point to where each book teaches the topic. Use them with the books for the full examples and drills.</p><div class="gbooks">${col('b1')}${col('b2')}</div>`;
  };

  /* ---------- practice ---------- */
  function practice(l,body){
    const v=lp(P,l.id),local={}; // local: current answered state per exercise
    const draw=()=>{
      const keep={};body.querySelectorAll('.g-item input:not(:disabled)').forEach(i=>{keep[i.closest('.g-item').id]=i.value}); // typed text survives a redraw
      const ans=Object.keys(local).length,right=Object.values(local).filter(x=>x.ok).length;
      body.innerHTML=`<div class="gprog"><span>${ans}/${l.ex.length} answered · ${right} correct</span><span class="gtrack"><u style="width:${ans/l.ex.length*100}%"></u></span><button class="gbtn ghost sm" id="grst" type="button">Restart</button></div>
      <ol class="gexl">${l.ex.map((x,i)=>exHtml(x,i,local[i])).join('')}</ol>
      ${ans===l.ex.length?`<div class="g-final ${right/l.ex.length>=PASS?'pass':''}"><b>${right}/${l.ex.length} correct</b><span>${right/l.ex.length>=PASS?'Lesson mastered. It has been marked complete.':'Review the explanations, then restart to improve your score.'}</span></div>`:''}`;
      for(const[id,val]of Object.entries(keep)){const i=body.querySelector('#'+id+' input:not(:disabled)');if(i)i.value=val}
      body.querySelector('#grst').onclick=()=>{for(const k in local)delete local[k];draw()};
      body.querySelectorAll('[data-fill]').forEach(f=>{const i=+f.dataset.fill;f.onsubmit=e=>{e.preventDefault();submit(i,f.querySelector('input').value)}});
      body.querySelectorAll('[data-opt]').forEach(b=>b.onclick=()=>submit(+b.dataset.i,+b.dataset.opt));
      body.querySelectorAll('[data-retry]').forEach(b=>b.onclick=()=>{delete local[+b.dataset.retry];draw();body.querySelector(`#ex${b.dataset.retry} input,#ex${b.dataset.retry} button`)?.focus()});
      body.querySelectorAll('[data-accept]').forEach(b=>b.onclick=()=>accept(+b.dataset.accept));
    };
    async function record(i,ok,resp){
      local[i]={ok,resp};v.tries=(v.tries||0)+1;if(ok)v.right=(v.right||0)+1;(v.res||={})[i]=ok?1:0;
      const tot=Object.keys(local).length,right=Object.values(local).filter(x=>x.ok).length;
      if(tot===l.ex.length&&right/tot>=PASS&&!v.done){v.done=true;v.doneAt=Date.now();toast('Lesson complete: '+l.title)}
      try{
        await save(P);
        if(!ok){const id='grammar:'+l.id,old=await DB.get('mistakes',id);await DB.put('mistakes',{id,category:'Grammar: '+l.title,frequency:(old?.frequency||0)+1})}
      }catch(e){toast('Progress could not be saved: '+e.message,'err')}
    }
    async function submit(i,resp){
      const x=l.ex[i];if(local[i])return;
      if(x.t==='fill'||x.t==='transform'){if(!String(resp).trim()){toast('Type your answer first.');return}}
      await record(i,check(x,resp),resp);draw();body.querySelector(`#ex${i} .g-fb`)?.focus?.();
    }
    async function accept(i){ // transformation answered differently but acceptably: the learner confirms
      const o=local[i];if(!o||o.ok)return;v.right=(v.right||0)+1;local[i]={ok:true,resp:o.resp,accepted:true};v.res[i]=1;
      const tot=Object.keys(local).length,right=Object.values(local).filter(x=>x.ok).length;
      if(tot===l.ex.length&&right/tot>=PASS&&!v.done){v.done=true;v.doneAt=Date.now();toast('Lesson complete: '+l.title)}
      await save(P).catch(()=>{});draw();
    }
    draw();
  }
  function exHtml(x,i,r){
    const type={fill:'Fill in the blank',choose:'Choose the answer',error:'Spot the error',transform:'Sentence transformation'}[x.t];
    const lock=!!r;
    let q='';
    if(x.t==='fill'){q=`<form data-fill="${i}" class="g-fillf"><p class="g-q">${esc(x.q).replace(/___/g,'<span class="g-blank">&nbsp;</span>')}</p><div class="g-in"><input type="text" ${lock?'disabled':''} value="${esc(r?.resp||'')}" aria-label="Your answer" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="gbtn pri sm" ${lock?'disabled':''}>Check</button></div></form>`}
    else if(x.t==='transform'){q=`<form data-fill="${i}" class="g-fillf"><p class="g-q">${esc(x.q)}</p><div class="g-in"><input type="text" ${lock?'disabled':''} value="${esc(r?.resp||'')}" aria-label="Your sentence" autocomplete="off" spellcheck="false"><button class="gbtn pri sm" ${lock?'disabled':''}>Check</button></div></form>`}
    else if(x.t==='choose'){q=`<p class="g-q">${esc(x.q).replace(/___/g,'<span class="g-blank">&nbsp;</span>')}</p><div class="g-opts">${x.o.map((o,k)=>`<button type="button" class="g-opt${lock&&k===x.a?' right':''}${lock&&r.resp===k&&!r.ok?' wrong':''}" data-i="${i}" data-opt="${k}" ${lock?'disabled':''}>${esc(o)}</button>`).join('')}</div>`}
    else{q=`<p class="g-q">Tap the part of the sentence that contains the error.</p><div class="g-opts seg">${x.s.map((o,k)=>`<button type="button" class="g-opt${lock&&k===x.a?' right':''}${lock&&r.resp===k&&!r.ok?' wrong':''}" data-i="${i}" data-opt="${k}" ${lock?'disabled':''}>${esc(o)}</button>`).join('')}</div>`}
    const ans=x.t==='choose'?x.o[x.a]:x.t==='error'?x.fix:x.a;
    const fb=!r?'':`<div class="g-fb ${r.ok?'ok':'no'}" tabindex="-1" role="status"><b>${r.ok?(r.accepted?'Counted as correct':'Correct'):'Not quite'}</b>${r.ok&&!r.accepted?'':`<p>${x.t==='error'?'Correction':'Answer'}: <strong>${esc(ans)}</strong></p>`}<p>${esc(x.e)}</p>
      <div class="g-fba">${!r.ok&&x.t==='transform'?`<button type="button" class="gbtn ghost sm" data-accept="${i}">My version is also correct</button>`:''}${!r.ok?`<button type="button" class="gbtn ghost sm" data-retry="${i}">Try again</button>`:''}</div></div>`;
    return `<li class="g-item" id="ex${i}"><span class="g-type">${type}</span>${q}${fb}</li>`;
  }

  closeLesson=()=>{if(el.isConnected&&state.view==='lesson')listView()};
  listView(); // always open on the lesson list; filters are remembered
}
