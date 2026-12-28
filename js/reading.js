import * as DB from './db.js';
import * as Bank from './qbank/index.js';
import {renderAnswer,renderMatch,readAnswer} from './qbank/answer-ui.js';
import {enterSub} from './nav.js';
import {saveReadingErrors} from './reading-notebook.js';
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const {isAnswered}=Bank.Marking;
export const right=(q,a)=>Bank.mark(q,a).correct;
const save=s=>DB.put('kv',s);
// Attempts saved before the question bank existed hold no unit or question list. They were always
// Passage 1, and their answer numbers are positions in that passage's questions (in bank order).
export const LEGACY_UNIT='reading-01.p1';
// Where the current attempt for a passage is kept (kv store). Passage reading-01.p1 keeps the original keys, so attempts
// saved before this existed still resume; every other passage gets its own key so starting one never replaces another's attempt.
export const slot=(mode,unitId)=>!unitId||unitId===LEGACY_UNIT?'read:'+mode:`read:${mode}:${unitId}`;
function context(s){
  let unit=Bank.getUnit(s.unitId||LEGACY_UNIT);
  if(s.unitId?.endsWith(':full')){const testId=s.unitId.slice(0,-5),parts=Bank.listUnits({module:'reading',testId});
    unit={id:s.unitId,testId,number:0,full:true,parts,title:Bank.getTest(testId).title,timeLimitMinutes:60,content:{paragraphs:parts.flatMap(u=>u.content.paragraphs)}}}
  if(!unit)throw new Error('The passage for this attempt is no longer in the question bank.');
  const qids=s.qids||(unit.parts||[unit]).flatMap(u=>Bank.query({unitId:u.id})).map(q=>q.id),Q=qids.map(Bank.getItem);
  if(Q.some(q=>!q))throw new Error('Some questions in this saved attempt are no longer in the question bank.');
  return {unit,qids,Q};
}

// Exam Mode shows questions in groups (consecutive questions of one type with the same instructions). Items that carry
// no `instructions` of their own get this standard wording for their type. Nothing here changes bank content.
const DEFAULT_INS={'true-false-not-given':'Do the following statements agree with the information given in the passage? Choose TRUE if the statement agrees with the information, FALSE if the statement contradicts the information, or NOT GIVEN if there is no information on this.',
  'yes-no-not-given':'Do the following statements agree with the views of the writer? Choose YES, NO or NOT GIVEN.',
  'multiple-choice':'Choose the correct answer.','multiple-choice-multi':'Choose the correct answers.',
  'matching-headings':'Choose the correct heading for each paragraph from the list of headings below.','matching-information':'Which paragraph contains the following information? Choose the correct letter.',
  'matching-features':'Match each statement with the correct option.','matching-sentence-endings':'Match each sentence beginning with the correct ending.',
  'sentence-completion':'Complete the sentences below. Write your answer in the box.','summary-completion':'Complete the summary below.',
  'note-table-flowchart-completion':'Complete the notes below.','diagram-label-completion':'Label the diagram below.','short-answer':'Answer the questions below.'};
const LIST_TITLE={'matching-headings':'List of Headings','matching-features':'List of Options','matching-sentence-endings':'List of Endings'};
const GAP=/\(\d+\)\s*_{3,}/g,BLANK=/_{3,}/;
let back,leaveHook=null,offDismiss=null;
// Browser Back inside a test. Opening a test pushes one history entry (same URL), so the Back button (or Alt+Left)
// pops that entry and runs leaveHook, which saves and returns to the test list instead of jumping to the previous page.
globalThis.addEventListener?.('popstate',()=>{const f=leaveHook;leaveHook=null;f?.()});
// Leave the current test view the way the browser Back button does: through history, so no extra entry stays behind.
const exit=()=>leaveHook?history.back():back();
export async function launch(el,mode,{choice,timed,saved,unitId,back:done}){
  back=done;let s=saved,ctx;
  try{
    await Bank.load('reading');
    if(choice){const exam=mode==='exam',prev=choice==='retry'?await DB.get('kv',slot('practice',unitId)):null;
      ctx=context(prev||{unitId:unitId||LEGACY_UNIT});const {unit,qids,Q}=ctx;
      const ids=Q.map((q,i)=>i).filter(i=>prev?prev.wrong.includes(i):!choice.startsWith('type:')||'type:'+Q[i].type===choice);
      s={id:slot(mode,unit.id),testId:unit.testId,unitId:unit.id,qids,ids,answers:{},marks:[],start:Date.now(),end:exam||timed?Date.now()+(unit.timeLimitMinutes||20)*6e4:0,done:false,wrong:[]};await save(s)}
    else ctx=context(s);
  }catch(e){el.innerHTML=`<div class="notice"><strong>This attempt cannot be opened.</strong> ${esc(e.message)} Your saved data was not changed.</div><button id="back">Back to Reading</button>`;el.querySelector('#back').onclick=back;return}
  enterSub();
  workspace(el,s,ctx);
}

function workspace(el,s,{unit:U,Q}){
  const exam=s.id.startsWith('read:exam'),paras=U.content.paragraphs;let cur=s.ids[0],timer,pa=0,at=0;s.flags??=[];
  const parts=U.parts||[U],name=U.full?'Full test':'Passage '+U.number,wt=i=>Q[i].marks||1,filled=i=>isAnswered(s.answers[i])?Math.min(wt(i),[].concat(s.answers[i]).length):0;
  el.onclick=null;
  el.innerHTML=`<div class="exam${exam?' grouped':''}"><header><b>Academic Reading · ${name} · ${exam?'Exam':'Practice'}</b>${U.full?parts.map((u,k)=>`<button data-tab="${k}">Passage ${k+1}</button>`).join(''):''}<span id="clock" role="timer"></span><span id="prog"></span><button id="fs">Full screen</button><button id="leave">Save and leave</button></header>
  <p class="ins" id="msg">Read the passage and answer the questions. Select passage text to highlight it or add a note.</p>
  <div class="split"><article tabindex="0">${parts.map((u,k)=>`<div data-pa="${k}"><h2>${esc(u.title)}</h2>${u.meta?.subtitle?`<p><i>${esc(u.meta.subtitle)}</i></p>`:''}${u.content.paragraphs.map((_,i)=>`<p data-p="${at++}"${u.meta?.paragraphLabels==='letters'?` data-label="${String.fromCharCode(65+i)}"`:''}></p>`).join('')}</div>`).join('')}</article>${exam?'<div class="gut" role="separator" aria-orientation="vertical" tabindex="0" aria-label="Resize passage and questions"></div>':''}<div class="qs"></div></div>
  <footer><button id="prev">Previous</button><span id="nums"></span><button id="next">Next</button>${exam?'<button id="flag">Flag question</button>':''}<button id="sub">Submit</button></footer><div id="pop" hidden></div><div id="rev" hidden></div></div>`;
  const $=x=>el.querySelector(x),root=$('.exam'),pop=$('#pop'),qs=$('.qs');
  const paint=()=>paras.forEach((t,i)=>{let at=0,h='';s.marks.map((m,k)=>({...m,k})).filter(m=>m.p===i).sort((a,b)=>a.s-b.s).forEach(m=>{h+=esc(t.slice(at,m.s))+`<mark data-k="${m.k}" tabindex="0" class="${m.note?'noted':''}" title="${esc(m.note)}">${esc(t.slice(m.s,m.e))}</mark>`;at=m.e});$(`[data-p="${i}"]`).innerHTML=h+esc(t.slice(at))});
  const nav=()=>{const btn=(i,n)=>`<button data-q="${i}" class="${isAnswered(s.answers[i])?'done':''}${s.flags.includes(i)?' flag':''}" ${i===cur?'aria-current="true"':''} aria-label="Question ${n+1}, ${isAnswered(s.answers[i])?'answered':'unanswered'}${s.flags.includes(i)?', flagged':''}">${exam?num(i):n+1}</button>`;
    $('#nums').innerHTML=exam?groups.map(g=>`<span class="ng">${g.items.map(i=>btn(i,s.ids.indexOf(i))).join('')}</span>`).join(''):s.ids.map((i,n)=>btn(i,n)).join('');
    if(exam)qs.querySelectorAll('.q').forEach(e=>e.classList.toggle('cur',+e.dataset.i===cur));$('#prog').textContent=`${s.ids.reduce((t,i)=>t+filled(i),0)}/${s.ids.reduce((t,i)=>t+wt(i),0)} answered`};
  // Practice Mode: one question at a time (unchanged).
  const show=i=>{cur=i;const q=Q[i],a=s.answers[i]??'';
    qs.innerHTML=`<h3>Question ${s.ids.indexOf(i)+1} · ${q.typeLabel}</h3>${q.instructions?`<p class="gi">${esc(q.instructions)}</p>`:''}<p>${esc(q.prompt)}</p>${renderAnswer(q,a)}${exam?'':'<p><button data-h="5">Hint</button> <button data-h="4">Check answer</button></p><p id="fb" role="status"></p>'}`;nav()};
  // Exam Mode: every question group on screen at once, in the right-hand panel.
  const num=i=>{const q=Q[i];return wt(i)>1?q.order+'–'+(q.order+wt(i)-1):q.order};
  const passOf=i=>Math.max(0,parts.findIndex(u=>u.id===Q[i].unitId)),showPass=k=>{pa=k;el.querySelectorAll('[data-pa]').forEach(e=>e.hidden=+e.dataset.pa!==k);el.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.tab===k))};
  const groups=[];s.ids.forEach(i=>{const q=Q[i],ins=q.instructions||DEFAULT_INS[q.type]||'',g=groups.at(-1);
    if(g&&g.type===q.type&&g.ins===ins&&Q[g.items[0]].unitId===q.unitId)g.items.push(i);else groups.push({type:q.type,ins,items:[i]})});
  const gap=(i,id)=>`<input class="gap"${id?` id="q-${i}"`:''} data-i="${i}" name="a${i}" aria-label="Question ${num(i)}" autocomplete="off" spellcheck="false" value="${esc(s.answers[i]??'')}">`;
  const ctl=i=>{const q=Q[i],a=s.answers[i]??'',n=num(i);
    if(q.answerKind==='choice'&&q.type.startsWith('matching'))return renderMatch(q,a,'a'+i,'Question '+n);
    if(q.answerKind==='text')return gap(i);
    return renderAnswer(q,a,'a'+i)};
  // A summary whose gaps all belong to one group is drawn once, with an input in each gap. If the text does not fit that
  // pattern (different texts, wrong number of gaps) the group falls back to one block per question, as before.
  const summary=g=>{const sheet=Q[g.items[0]].meta?.html;if(sheet)return sheet.replace(/\{(\d+)\}/g,(_,n)=>{const i=g.items.find(j=>Q[j].order===+n);return `<b class="qn">${n}</b> ${Q[i].answerKind==='choice'?`<span data-i="${i}" id="q-${i}">${ctl(i)}</span>`:gap(i,1)}`});
    if(g.type!=='summary-completion')return null;
    const ps=g.items.map(i=>Q[i].prompt.replace(/^Write the answer for gap \d+\.\s*/,''));
    if(new Set(ps).size!==1||(ps[0].match(GAP)||[]).length!==g.items.length)return null;
    let k=0;return `<p class="sum">${esc(ps[0]).replace(GAP,()=>{const i=g.items[k++];return `<b class="qn">${num(i)}</b> ${gap(i,1)}`})}</p>`};
  const block=i=>{const q=Q[i],n=num(i),inline=q.answerKind==='text'&&q.type==='sentence-completion'&&BLANK.test(q.prompt);
    const head=inline?q.prompt.split(BLANK).map(esc):null;
    return `<div class="q" id="q-${i}" data-i="${i}"><div class="qh"><b class="qn">${n}</b>${inline?`<p>${head[0]}${gap(i)}${head.slice(1).join('______')}</p>`:`<p>${esc(q.prompt)}</p>`}</div>${inline?'':`<div class="qa">${ctl(i)}</div>`}</div>`};
  const examQs=()=>{qs.innerHTML=groups.map((g,k)=>{const a=num(g.items[0]),b=num(g.items.at(-1)),q0=Q[g.items[0]],
      ins=g.ins.replace(/^Questions?\s+\d+\s*[–-]\s*\d+\.\s*/,'').replace(/^Question\s+\d+\.\s*/,''),sm=summary(g),
      list=LIST_TITLE[g.type]&&q0.options?`<div class="opts"><b>${LIST_TITLE[g.type]}</b><ol${q0.meta||U.testId.startsWith('c10')?' style="list-style:none;padding:0"':''}>${q0.options.map(o=>`<li>${esc(o)}</li>`).join('')}</ol></div>`:'';
    return `<section class="qg" data-g="${k}" data-pa="${passOf(g.items[0])}" aria-label="Questions ${a}${b>a?'–'+b:''}"><h3>${b>a?`Questions ${a}–${b}`:`Question ${a}`} <span class="tag">${esc(q0.typeLabel)}</span></h3>${ins?`<p class="gi">${esc(ins)}</p>`:''}${list}${sm||g.items.map(block).join('')}</section>`}).join('')};
  // Scroll the question panel to a question and focus its answer control. Only the right-hand panel moves.
  const go=i=>{cur=i;if(passOf(i)!==pa)showPass(passOf(i));const t=qs.querySelector('#q-'+i);if(!t)return;
    qs.scrollTop+=t.getBoundingClientRect().top-qs.getBoundingClientRect().top-70;
    (t.matches('input,select')?t:t.querySelector('input,select'))?.focus({preventScroll:true});nav()};
  const here=ev=>+ev.target.closest('[data-i]')?.dataset.i;
  qs.oninput=ev=>{if(exam){const i=here(ev);if(isNaN(i))return;cur=i;s.answers[i]=readAnswer(Q[i],ev.target.closest('.q')||qs,ev.target,'a'+i);save(s);nav();return}
    s.answers[cur]=readAnswer(Q[cur],qs,ev.target);save(s);nav()};
  if(exam)qs.onfocusin=ev=>{const i=here(ev);if(!isNaN(i)&&i!==cur){cur=i;nav()}};
  qs.onclick=ev=>{const h=ev.target.dataset.h;if(!h)return;const q=Q[cur],m=Bank.mark(q,s.answers[cur]);$('#fb').textContent=h==='5'?(q.hint??''):`${m.correct?'Correct.':'Incorrect. Answer: '+m.expected+'.'} ${q.explanation??''}`};
  $('#nums').onclick=ev=>ev.target.dataset.q&&(exam?go:show)(+ev.target.dataset.q);
  const step=d=>(exam?go:show)(s.ids[Math.max(0,Math.min(s.ids.length-1,s.ids.indexOf(cur)+d))]);
  if(exam){$('#flag').onclick=()=>{s.flags=s.flags.includes(cur)?s.flags.filter(i=>i!==cur):[...s.flags,cur];save(s);nav()};
    el.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>go(s.ids.find(i=>passOf(i)===+b.dataset.tab)))}
  $('#prev').onclick=()=>step(-1);$('#next').onclick=()=>step(1);
  const leave=()=>{clearInterval(timer);if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});save(s);back()};
  // browser Back = Save and leave (only while this test is still on screen)
  leaveHook=()=>{if(el.isConnected&&!s.done)leave();else if(el.isConnected)back()};
  $('#leave').onclick=exit;
  $('#fs').onclick=async()=>{try{document.fullscreenElement?await document.exitFullscreen():await root.requestFullscreen()}catch(e){$('#msg').textContent='Full screen is not available in this browser.'}};
  root.onfullscreenchange=()=>$('#fs').textContent=document.fullscreenElement?'Exit full screen':'Full screen';
  const popup=(x,y,html,kind='tool')=>{pop.dataset.kind=kind;pop.innerHTML=html;pop.hidden=false;pop.style.left=Math.max(8,Math.min(x,innerWidth-250))+'px';pop.style.top=Math.min(y+10,innerHeight-170)+'px'};
  const editor=(k,x,y)=>{popup(x,y,`<textarea aria-label="Note">${esc(s.marks[k].note)}</textarea><button id="ns">Save note</button><button id="nd">Remove</button><button id="nx">Close</button>`,'editor');
    const end=()=>{pop.hidden=true;paint();save(s)};
    $('#ns').onclick=()=>{s.marks[k].note=$('#pop textarea').value.trim();end()};$('#nd').onclick=()=>{s.marks.splice(k,1);end()};$('#nx').onclick=end};
  const add=ranges=>ranges.map(r=>{const hit=s.marks.filter(m=>m.p===r.p&&m.s<r.e&&m.e>r.s);s.marks=s.marks.filter(m=>!hit.includes(m));
    s.marks.push({p:r.p,s:Math.min(r.s,...hit.map(m=>m.s)),e:Math.max(r.e,...hit.map(m=>m.e)),note:hit.map(m=>m.note).filter(Boolean).join(' / ')});return s.marks.at(-1)});
  const art=$('article');
  // The Highlight / Add Note / Save word bar closes when you click anywhere else, press Escape or clear the selection.
  // (The note editor has its own Close button, so a stray click never throws away a note you are typing.)
  const hideTool=()=>{if(pop.dataset.kind==='tool')pop.hidden=true};
  offDismiss?.();
  const away=ev=>{if(!el.isConnected)return off();if(!pop.hidden&&!pop.contains(ev.target))hideTool()},
    esc_=ev=>{if(ev.key==='Escape')hideTool()},
    off=()=>{document.removeEventListener('pointerdown',away,true);document.removeEventListener('keydown',esc_);offDismiss=null};
  document.addEventListener('pointerdown',away,true);document.addEventListener('keydown',esc_);offDismiss=off;
  art.onpointerup=art.onkeyup=ev=>{const sel=getSelection();
    if(!sel.rangeCount||sel.isCollapsed){hideTool();const k=ev.target.dataset.k;if(k!=null)editor(+k,ev.clientX||60,ev.clientY||120);return}
    const R=sel.getRangeAt(0),ranges=[...art.querySelectorAll('[data-p]')].filter(n=>R.intersectsNode(n)).map(n=>{const at=(c,o)=>{const r=document.createRange();r.selectNodeContents(n);r.setEnd(c,o);return r.toString().length};
      return {p:+n.dataset.p,s:n.contains(R.startContainer)?at(R.startContainer,R.startOffset):0,e:n.contains(R.endContainer)?at(R.endContainer,R.endOffset):n.textContent.length}}).filter(r=>r.e>r.s);
    if(!ranges.length)return;const b=R.getBoundingClientRect();
    popup(b.left,b.bottom,'<button id="hl">Highlight</button><button id="an">Add Note</button><button id="sv">Save word</button>');
    $('#sv').onclick=async()=>{const r=ranges[0],text=paras[r.p],word=text.slice(r.s,r.e).trim().replace(/^[^\p{L}]+|[^\p{L}]+$/gu,'');let n=0,u=parts[0];for(const x of parts){if(r.p<n+x.content.paragraphs.length){u=x;break}n+=x.content.paragraphs.length}
      let at=0;const sentence=(text.match(/[^.!?]+[.!?]*[’”']?\s*/g)||[text]).find(x=>(at+=x.length)>r.s)?.trim()||text;
      if(!word||word.length>80)return $('#sv').textContent='Select a word or short phrase';
      const added=await (await import('./vocab.js')).addWords([{word,createdAt:Date.now(),status:'new',source:{title:Bank.getTest(u.testId)?.title||u.title,testId:u.testId,passage:u.number,sentence}}]);
      $('#sv').textContent=added?'Saved':'Already saved';sel.removeAllRanges()};
    const go=note=>{const m=add(ranges)[0];sel.removeAllRanges();pop.hidden=true;paint();save(s);if(note)editor(s.marks.indexOf(m),b.left,b.bottom)};
    $('#hl').onclick=()=>go();$('#an').onclick=()=>go(true)};
  const submit=async()=>{if(s.done)return;s.done=true;clearInterval(timer);if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{});
    const res=s.ids.map(i=>{const m=Bank.mark(Q[i],s.answers[i]);return {i,m,ok:m.correct}});s.wrong=res.filter(r=>!r.ok).map(r=>r.i);await save(s);
    const n=res.reduce((t,r)=>t+r.m.score,0),total=res.reduce((t,r)=>t+r.m.max,0),types={};
    for(const r of res){const t=Q[r.i].typeLabel;types[t]??=[0,0];types[t][1]++;if(r.ok)types[t][0]++}
    // No "band" field: one passage is not a band score, so the dashboard ignores it.
    const attemptKey=await DB.put('attempts',{module:'reading',full:U.full,title:U.title,flags:s.flags,byPassage:parts.map(u=>res.filter(r=>Q[r.i].unitId===u.id).reduce((t,r)=>t+r.m.score,0)),part:U.number,passage:U.legacyId||U.id,testId:U.testId,unitId:U.id,qids:s.qids||Q.map(q=>q.id),mode:exam?'exam':'practice',score:n,total,date:new Date().toISOString(),seconds:Math.round((Date.now()-s.start)/1000),answers:s.answers,marks:s.marks,byType:types});
    for(const i of s.wrong){const t=Q[i].typeLabel,id='reading:'+t,old=await DB.get('mistakes',id);await DB.put('mistakes',{id,category:'Reading: '+t,frequency:(old?.frequency||0)+1})}
    saveReadingErrors({res,Q,answers:s.answers,attemptKey,mode:exam?'exam':'practice',getUnit:Bank.getUnit});
    el.innerHTML=`<h1>${name} result (${exam?'exam':'practice'})</h1><div class="card"><p><b>${n} / ${total}</b> correct (${Math.round(n/total*100)}%). ${U.full?`Unanswered: ${total-s.ids.reduce((t,i)=>t+filled(i),0)}. Time used: ${Math.min(60,Math.round((Date.now()-s.start)/6e4))} min. Raw score only; no band is estimated.<br>${parts.map((u,k)=>`Passage ${k+1}: ${res.filter(r=>Q[r.i].unitId===u.id&&r.ok).length}/${res.filter(r=>Q[r.i].unitId===u.id).length}`).join(' · ')}`:'A single passage does not give an IELTS band.'}</p>
    <table><tr><th>Question type</th><th>Score</th></tr>${Object.entries(types).map(([t,[a,b]])=>`<tr><td>${t}</td><td>${a}/${b}</td></tr>`).join('')}</table></div>
    ${res.map(({i,ok,m},k)=>`<div class="card"><h3>${exam?num(i):k+1}. ${ok?'Correct':'Incorrect'}</h3><p>${esc(Q[i].prompt)}</p><p>Your answer: ${esc([].concat(s.answers[i]??[]).join(', '))||'none'}<br>Correct: ${esc(m.expected)}<br>${esc(Q[i].explanation)}</p></div>`).join('')}<button id="back">Back to Reading</button>`;
    leaveHook=()=>el.isConnected&&back();$('#back').onclick=exit};
  let armed=0;$('#sub').onclick=()=>{if(U.full){const r=$('#rev');r.hidden=false;r.innerHTML=`<h2>Review your answers</h2><p>${$('#prog').textContent} · ${s.flags.length} flagged</p><div>${s.ids.map(i=>`<button data-r="${i}">${num(i)}: ${isAnswered(s.answers[i])?'answered':'unanswered'}${s.flags.includes(i)?' ⚑':''}</button>`).join('')}</div><p><button data-r="back">Back to test</button> <button data-r="send">Submit answers</button></p>`;
      r.onclick=e=>{const v=e.target.dataset.r;if(v==null)return;r.hidden=true;if(v==='send')submit();else if(v!=='back')go(+v)};return}if(Date.now()-armed<4000)return submit();armed=Date.now();$('#sub').textContent='Confirm submit';setTimeout(()=>s.done||($('#sub').textContent='Submit'),4000)};
  const tick=()=>{if(!el.isConnected)return clearInterval(timer);if(!s.end){$('#clock').textContent='Untimed';return}
    const left=Math.max(0,Math.ceil((s.end-Date.now())/1000));$('#clock').textContent=`${Math.floor(left/60)}:${String(left%60).padStart(2,'0')} left`;if(!left)submit()};
  if(exam){const split=$('.split'),art0=$('article'),gut=$('.gut'),set=p=>{p=Math.max(25,Math.min(75,p));art0.style.width=p+'%';gut.setAttribute('aria-valuenow',Math.round(p))};
    gut.setAttribute('role','separator');set(50);
    gut.onpointerdown=ev=>{gut.setPointerCapture(ev.pointerId);gut.classList.add('drag');
      gut.onpointermove=m=>{const r=split.getBoundingClientRect();set((m.clientX-r.left)/r.width*100)};
      gut.onpointerup=gut.onpointercancel=()=>{gut.classList.remove('drag');gut.onpointermove=gut.onpointerup=gut.onpointercancel=null}};
    gut.onkeydown=ev=>{const d={ArrowLeft:-3,ArrowRight:3}[ev.key];if(d){ev.preventDefault();set(art0.getBoundingClientRect().width/split.getBoundingClientRect().width*100+d)}}}
  paint();if(exam){examQs();showPass(0);nav()}else show(cur);timer=setInterval(tick,500);tick();
}
