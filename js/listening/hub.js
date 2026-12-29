// Listening catalog shell, using the shared hub markup.
import {FILTER_BTN} from '../filter-sheet.js';
import * as L from '../qbank/listening/index.js';
import {sectionTabs} from '../section-tabs.js';
import {mountPlayer,stopListening} from './player.js';
const esc=x=>String(x??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15v-3a8 8 0 0116 0v3M4 14h3v6H4zM17 14h3v6h-3z"/></svg>';
const PENDING='Audio Pending Production — Script &amp; Key Ready';
const opts=a=>a.map(([v,l])=>`<option value="${v}">${l}</option>`).join('');
export function listeningHub(el){
  const ui={mode:'exam',cat:'all',diff:'all',audio:'all',q:''};
  el.innerHTML=`<div class="lib" style="--m:#0f766e">
  <header class="lhead"><span class="lic">${ICON}</span><div><small>IELTS Academic · Listening</small><h1>Listening Tests</h1><p>40 questions · 30 min</p></div><a class="btn sec tipsbtn" href="#tips-listening"><span class="f">Tips &amp; Tricks</span><span class="s">Tips</span></a></header>
  <div class="seg" role="group" aria-label="Mode"><button type="button" data-mode="exam">Exam Mode</button><button type="button" data-mode="practice">Practice Mode</button></div>
  <div class="ltabs" role="group" aria-label="Show"><button type="button" data-cat="all">All Tests</button><button type="button" data-cat="recent">Recent</button></div>
  <div class="lbar"><label class="sb"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5"/></svg><input type="search" placeholder="Search tests..." aria-label="Search tests"></label>${FILTER_BTN}
   <select data-f="diff" aria-label="Difficulty">${opts([['all','All levels'],...L.DIFFICULTIES.map(d=>[d,d])])}</select>
   <select data-f="audio" aria-label="Audio">${opts([['all','All audio'],['ready','Audio ready'],['pending_audio','Audio pending']])}</select></div>
  <div class="cards"></div><p class="mute">${L.ATTRIBUTION}</p><dialog aria-labelledby="ldt"></dialog></div>`;
  const $=s=>el.querySelector(s),dlg=$('dialog');
  const draw=()=>{
    el.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===ui.mode));
    el.querySelectorAll('[data-cat]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.cat===ui.cat));
    // No attempts are saved until the test engine exists, so Recent is empty.
    const list=ui.cat==='recent'?[]:L.listTests().filter(t=>(ui.diff==='all'||t.difficulty===ui.diff)&&(ui.audio==='all'||t.audioStatus===ui.audio)&&t.title.toLowerCase().includes(ui.q));
    $('.cards').innerHTML=list.map(t=>{const pend=t.audioStatus==='pending_audio',blocked=ui.mode==='exam'&&!L.canStartExam(t);
      return `<article class="tc ltest" data-id="${t.id}"><div class="tt"><span class="lic">${ICON}</span><span class="st av">${t.difficulty}</span></div><h2>${esc(t.title)}</h2>
      ${pend?`<p class="lpend">${PENDING}</p>`:''}<p class="mute">${t.parts.length} parts · ${t.questions.length} questions</p>
      ${ui.mode==='exam'?`<button type="button" class="cta out" disabled>${blocked?'Exam Mode unavailable':'Exam engine not built yet'}</button>`:''}
      <button type="button" class="cta out" data-preview>Preview Script &amp; Manifest</button></article>`}).join('')||`<div class="lempty"><p>${ui.cat==='recent'?'No recent tests yet.':'No tests match these filters.'}</p></div>`;
  };
  const preview=t=>{
    dlg.innerHTML=`<div class="dh"><div><h2 id="ldt">${esc(t.title)}</h2><small>QA preview: shows the answer key</small></div><button type="button" data-x aria-label="Close">✕</button></div>
    <div class="db">${t.audioStatus==='pending_audio'?`<p class="lpend">${PENDING}</p>`:''}<label>Part <select data-part>${opts(t.parts.map(p=>[p.number,p.title]))}</select></label><div class="lbox"></div><div class="lpv"></div><p class="mute">${L.ATTRIBUTION}</p></div>`;
    const part=n=>{const p=t.parts[n-1],qs=t.questions.filter(q=>q.part===n);
      mountPlayer(dlg.querySelector('.lbox'),{src:p.audio,mode:ui.mode,pending:t.audioStatus==='pending_audio'});
      dlg.querySelector('.lpv').innerHTML=`<p><b>Audio file:</b> <code>${esc(p.audio)}</code></p>${t.audioStatus==='pending_audio'&&p.transcript.length?`<p><a href="${p.audio.replace('.mp3','.manifest.json')}" target="_blank" rel="noopener">Audio manifest (JSON)</a></p>`:''}<h3>Script</h3>${p.transcript.map(l=>`<p><b>${esc(l.speaker)}:</b> ${esc(l.text)}</p>`).join('')}<h3>Task layout</h3>${t.groups.filter(g=>g.part===n).map(g=>`<h4>Questions ${g.from}–${g.to}: ${esc(g.title)}</h4><p>${esc(g.instructions)}</p>${g.map||''}${g.rows?`<div class="ltw"><table>${g.rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c).replace(/\{(\d+)\}/g,'($1) ______')}</td>`).join('')}</tr>`).join('')}</table></div>`:''}`).join('')}<h3>Questions and key</h3>${qs.map(q=>`<p><b>${q.number}. ${L.TYPES[q.type].label}</b><br>${esc(q.prompt)}<br>${(q.options||[]).map(o=>esc(`${o.key}. ${o.text}`)).join('<br>')}<br><b>Answer:</b> ${esc([q.answer,...q.acceptedVariants].join(' / '))}<br><small>${esc(q.transcriptRef)} · ${esc(q.explanation)}</small></p>`).join('')||'<p class="mute">No questions in this part yet.</p>'}`};
    dlg.onchange=e=>{if(e.target.matches('[data-part]'))part(+e.target.value)};
    dlg.showModal();part(1);
  };
  dlg.onclose=stopListening;
  el.onclick=e=>{
    if(e.target.closest('[data-x]')||e.target===dlg)return dlg.close();
    const b=e.target.closest('[data-mode],[data-cat]');
    if(b){Object.assign(ui,b.dataset.mode?{mode:b.dataset.mode}:{cat:b.dataset.cat});return draw()}
    if(e.target.closest('[data-preview]'))preview(L.getTest(e.target.closest('.tc').dataset.id));
  };
  el.onchange=e=>{const f=e.target.dataset.f;if(f){ui[f]=e.target.value;draw()}};
  $('[type=search]').oninput=e=>{ui.q=e.target.value.trim().toLowerCase();draw()};
  draw();sectionTabs($('.lib'),'listening',()=>[]);
}
