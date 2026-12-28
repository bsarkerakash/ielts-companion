// Compound Words: read-only reference. No IndexedDB, SRS or quiz writes. Own key below stores only the chosen filter.
import {canSpeak,speak} from './speech.js';
import {COMPOUNDS} from './compounds-core.js';
export {COMPOUNDS};
export const KEY='ielts_compound_words_v1';
const LABEL={closed:'Closed',hyphenated:'Hyphenated',open:'Open',multiword:'Multiword'};
const RELS=[['','All Skills'],['listening','Listening'],['reading','Reading'],['both','Both']],PARTS=['','noun','adjective','verb','adverb'];
const relOk=(e,r)=>!r||e.ieltsRelevance===r||(r!=='both'&&e.ieltsRelevance==='both');
const FORMS=[['all','All Forms'],['closed','Closed'],['hyphenated','Hyphenated'],['open','Open'],['multiword','Multiword']];
const formOk=(e,f)=>f==='all'||e.compoundForm===f;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const WARN={contrast:['Not interchangeable','Different grammar or meaning: writing the wrong form loses marks.'],spelling:['Spelling variants','IELTS answer keys may accept either spelling if your answer stays within the word limit.']};
const variantNotes=e=>Object.entries(WARN).map(([kind,[head,note]])=>{const l=e.variants.filter(v=>v.kind===kind);return l.length?`<div><p><b>${head}:</b><br>${l.map(v=>esc(`${v.term} (${v.wordCount} word${v.wordCount>1?'s':''}): ${v.use}`)).join('<br>')}</p><p class="mute">${note}</p></div>`:''}).join('');
const say=(e,a)=>`<button type="button" class="vbtn sm sec" data-say="${esc(e.term)}" data-lang="en-${a==='US'?'US':'GB'}" aria-label="${a} pronunciation of ${esc(e.term)}"${canSpeak?'':' disabled'}>🔊 ${a}</button>`;
const row=(e,o)=>`<article class="wc${o?' open':''}" data-rel="${e.ieltsRelevance}" data-id="${e.id}"><div class="wc-row">
<button type="button" class="wc-main" data-x="row" aria-expanded="${o}" aria-controls="${e.id}-d"><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg><span class="hw">${esc(e.term)}</span><span class="bn" lang="bn">${esc(e.bn)}</span><span class="badge">${e.wordCount}w · ${LABEL[e.compoundForm]}</span><span class="badge cw-rel">${e.ieltsRelevance[0].toUpperCase()+e.ieltsRelevance.slice(1)}</span>${e.wordLimitTrap?'<span class="badge cw-trap">Trap</span>':''}</button>
<div class="wc-ctl">${say(e,'US')}${say(e,'UK')}</div></div>
<div class="wc-more" id="${e.id}-d"${o?'':' inert'}><div><div class="wc-in">
<p class="wc-meta"><span class="ipa">IPA: ${esc(e.ipa)}</span><i>${e.partOfSpeech}</i><span>Skill: ${e.ieltsRelevance}</span><span>${e.difficulty}</span></p>
<p><b>IELTS Trap:</b> ${esc(e.trapNote)}</p>${variantNotes(e)}<p><b>Example:</b> ${esc(e.example)}</p>${e.collocations.length?`<p><b>Collocations:</b> ${esc(e.collocations.join(', '))}</p>`:''}</div></div></div></article>`;
export function compounds(el){
  let filter='all',rel='',pos='',traps=false,q='';const open=new Set();
  try{const s=JSON.parse(localStorage.getItem(KEY));if(FORMS.some(f=>f[0]===s?.filter))filter=s.filter;if(RELS.some(r=>r[0]===s?.rel))rel=s.rel;if(PARTS.includes(s?.pos))pos=s.pos;traps=s?.traps===true||s?.filter==='traps'}catch{}
  const opts=(list,fn)=>list.map(([v,l])=>`<option value="${v}">${l}${fn?` (${COMPOUNDS.filter(e=>fn(e,v)).length})`:''}</option>`).join('');
  el.innerHTML=`<div class="cmpd"><section class="cw-rule" aria-labelledby="cw-rule-h"><header><h3 id="cw-rule-h"><span aria-hidden="true">ℹ️</span> IELTS WORD-COUNT RULE</h3><span>Crucial for Writing &amp; Listening short-answer questions</span></header>
<div class="cw-cards"><div class="cw-card cw-one"><h4><span aria-hidden="true">👉</span> Counts as 1 WORD</h4><p>Closed &amp; hyphenated compounds</p><ul><li><span>rainfall</span> <span aria-hidden="true">➔</span> <b>1 Word</b> <small>(Closed)</small></li><li><span>long-term</span> <span aria-hidden="true">➔</span> <b>1 Word</b> <small>(Hyphenated)</small></li><li><span>state-of-the-art</span> <span aria-hidden="true">➔</span> <b>1 Word</b> <small>(Multi-hyphen)</small></li></ul></div>
<div class="cw-card cw-many"><h4><span aria-hidden="true">👉</span> Counts each separate word</h4><p>Open compounds &amp; multiword expressions</p><ul><li><span>carbon footprint</span> <span aria-hidden="true">➔</span> <b>2 Words</b> <small>(Open)</small></li><li><span>quality of life</span> <span aria-hidden="true">➔</span> <b>3 Words</b> <small>(Multiword)</small></li><li><span>air conditioning unit</span> <span aria-hidden="true">➔</span> <b>3 Words</b></li></ul></div></div></section>
<div class="cw-bar"><input type="search" class="cw-q" placeholder="Search compounds…" aria-label="Search compounds">
<select data-s="filter" aria-label="Compound form">${opts(FORMS,formOk)}</select>
<select data-s="rel" aria-label="IELTS skill">${opts(RELS,relOk)}</select>
<select data-s="pos" aria-label="Part of speech">${opts([['','Parts of Speech']])}${opts(PARTS.slice(1).map(v=>[v,v[0].toUpperCase()+v.slice(1)]),(e,v)=>e.partOfSpeech===v)}</select>
<button type="button" class="vbtn sm ghost cw-traps" data-x="traps" title="Word-Limit Traps only">⚠️ Traps (${COMPOUNDS.filter(e=>e.wordLimitTrap).length})</button>
<p class="cw-count" role="status"></p></div><div class="cw-list"></div></div>`;
  const root=el.firstChild,$=s=>root.querySelector(s);
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({filter,rel,pos,traps}))}catch{}};
  $('[data-s=filter]').value=filter;$('[data-s=rel]').value=rel;$('[data-s=pos]').value=pos;
  const draw=()=>{const list=COMPOUNDS.filter(e=>formOk(e,filter)&&(!traps||e.wordLimitTrap)&&relOk(e,rel)&&(!pos||e.partOfSpeech===pos)&&[e.term,e.bn,...e.variants.map(v=>v.term)].join(' ').toLowerCase().includes(q));
    $('[data-x=traps]').setAttribute('aria-pressed',traps);
    $('[role=status]').textContent=list.length+' of '+COMPOUNDS.length+' compounds';$('.cw-list').innerHTML=list.map(e=>row(e,open.has(e.id))).join('')};
  root.addEventListener('input',e=>{e.stopPropagation();const k=e.target.dataset.s,v=e.target.value;if(k){if(k==='filter')filter=v;else if(k==='rel')rel=v;else pos=v;save()}else q=v.trim().toLowerCase();draw()});
  root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.say)return speak(b.dataset.say,b,b.dataset.lang);
    if(b.dataset.x==='traps'){traps=!traps;save();return draw()}
    if(b.dataset.x==='row'){const c=b.closest('.wc'),o=!c.classList.contains('open');c.classList.toggle('open',o);b.setAttribute('aria-expanded',o);c.querySelector('.wc-more').toggleAttribute('inert',!o);if(o){root.querySelectorAll('.wc.open').forEach(x=>{if(x!==c){x.classList.remove('open');x.querySelector('[aria-expanded]').setAttribute('aria-expanded',false);x.querySelector('.wc-more').setAttribute('inert','')}});open.clear();open.add(c.dataset.id);setTimeout(()=>{if(c.isConnected&&c.getBoundingClientRect().top<0)c.scrollIntoView({block:'center'})},300)}else open.delete(c.dataset.id)}});
  draw();
}
