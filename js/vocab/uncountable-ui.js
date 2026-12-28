import {NOUNS,CATS,TOTAL} from './uncountable-nouns.js';
import {speak} from '../speech.js';
export const KEY='ielts_uncountable_nouns_v1';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const load=()=>{try{const v=JSON.parse(localStorage.getItem(KEY));return v&&typeof v==='object'?v:{}}catch{return {}}};
const ST={new:'New',learning:'Learning',mastered:'Mastered'};
const KIND={D:['Countable & uncountable'],Z:['Zero plural'],PP:['Plural only','a pair of'],P:['Plural only'],S:['Plural form, singular subject']};
const rule=n=>n.kind==='D'?'Uncountable sense: singular verb, no a/an, much / little. Countable sense: a/an or a plural, many / few, and the verb agrees with the number.'
:n.kind==='Z'?`Same form in singular and plural: “one ${n.w} is”, “two ${n.w} are”. Never add -s.`
:n.kind==='PP'?`Plural only: “the ${n.w} are”. With a partitive the verb agrees with pair: “a pair of ${n.w} is”. Use these / many, not a/an.`
:n.kind==='P'?`Plural only in this meaning: “the ${n.w} are”. No a/an and no number directly before it.`
:n.kind==='S'?(n.w==='economics'?'As a subject of study: “economics is”. No a/an.':'As a subject: “statistics is”. As figures: “the statistics are”; one figure is “a statistic”.')
:n.k?'Collective noun: “a member of staff”. The group may take a singular or plural verb.':`${n.c?'In this general sense it is uncountable':'Uncountable'}: singular verb, no plural -s and no a/an. Use much / little / a little, not many / few.${n.p.length?' To count it, use a partitive.':''}`;
const badges=n=>[...(KIND[n.kind]||[n.k?'Collective':'Uncountable',n.c?'Also countable':'']),n.p.length?'Takes partitives':''].filter(Boolean).map(b=>`<span class="unc-b">${b}</span>`).join('');
const text=n=>[n.w,n.bn,n.bad,n.good,n.note,rule(n),badges(n).replace(/<[^>]+>/g,' '),n.um,n.cm,n.cx,n.ex].join(' ').toLowerCase();
const LESSONS=[['A. Zero-plural agreement','Sheep, species and aircraft do not change in the plural. The verb shows the number: “This species is rare.” / “These species are rare.”'],
['B. Plural-only nouns','Scissors, trousers, glasses and headphones take plural verbs: “My glasses are new.” With “a pair of”, the verb agrees with pair: “A pair of scissors is on the desk.”'],
['C. Plural form, singular meaning','A discipline is singular: “Economics is a popular subject.” Figures are plural: “The statistics show a decline.” As a subject: “Statistics is difficult.”'],
['D. Other grammatical traps (not part of the 200)','Data: plural in formal science (“the data are”), often singular in general use. Media: usually “the media are”; singular use also occurs. Police and people take plural verbs. Poultry: the birds take a plural verb; the meat is singular.']];
const LOOK={academic:['#4F46E5','🎓','Academic'],substances:['#D97706','🧱','Substances'],abstract:['#7C3AED','💡','Abstract'],contrasts:['#0891B2','⚖️','Contrasts'],zero:['#E11D48','🪤','Zero-Plural']};
const type=n=>(KIND[n.kind]||[n.k?'Collective':n.c?'Uncountable · also countable':'Uncountable'])[0];
const block=(cls,title,body)=>`<section class="unc-s ${cls}"><h4>${title}</h4>${body}</section>`;
// Editorial rankings (teacher-style judgement, not corpus frequency counts). Words not listed keep their category order.
const rank=s=>new Map(s.split(' ').map((w,i)=>[w,i]));
const PRIORITY=rank('information advice research knowledge evidence equipment furniture homework accommodation traffic pollution progress technology education environment transport infrastructure employment unemployment behaviour access feedback training software luggage government health waste energy electricity staff people economics statistics species series means data experience time work business life room paper glass food water money crime scenery weather news work luggage baggage machinery litter rubbish clothing legislation funding healthcare childcare awareness consumption expenditure income guidance assistance permission music art tourism safety security stress poverty wealth sheep fish aircraft goods premises surroundings');
const COMMON=rank('time work life food water business room money health information change government education study music weather language love experience light space interest power hope paper glass coffee tea milk rice bread sugar salt meat chicken fruit hair fire sport homework advice traffic furniture news happiness art exercise success food thought knowledge energy noise air oil wood cake chocolate juice glasses trousers');
const SORTS={priority:'IELTS Priority',common:'Most Common',az:'A → Z',za:'Z → A',review:'Needs Review First',category:'By Category'};
const by=m=>(a,b)=>(m.get(a.w)??999)-(m.get(b.w)??999);
const SPK='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4zM15.500 8.500a5 5 0 0 1 0 7M19 5.500a9 9 0 0 1 0 13"/></svg>';
const calm=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const DUR=300,EASE='cubic-bezier(.22,.8,.24,1)';
function slide(card,open){
  const el=card.querySelector('.unc-in');el.getAnimations?.().forEach(a=>a.cancel());
  card.classList.toggle('closing',!open);
  if(open)card.open=true;
  if(calm()||!el.animate){card.open=open;card.classList.remove('closing');return}
  const full={height:el.offsetHeight+'px',opacity:1},none={height:'0px',paddingTop:0,paddingBottom:0,opacity:0};
  el.animate(open?[none,full]:[full,none],{duration:DUR,easing:EASE,fill:open?'none':'forwards'}).onfinish=()=>{if(!open){card.open=false;card.classList.remove('closing');el.getAnimations().forEach(a=>a.cancel())}};
}
// Opens one card and closes the rest. The tapped header glides to a comfortable spot instead of jumping.
function accordion(list,card){
  const opening=!card.open||card.classList.contains('closing'),head=card.querySelector('summary'),from=head.getBoundingClientRect().top,to=opening?Math.min(from,96):from;
  list.querySelectorAll('.unc-card[open]').forEach(c=>{if(c!==card&&!c.classList.contains('closing'))slide(c,false)});
  slide(card,opening);
  const t0=performance.now();
  const hold=now=>{const t=calm()?1:Math.min(1,(now-t0)/(DUR+40)),want=from+(to-from)*(1-Math.pow(1-t,3));window.scrollBy({top:head.getBoundingClientRect().top-want,behavior:'instant'});if(t<1)requestAnimationFrame(hold)};
  requestAnimationFrame(hold);
}
export function uncountable(host){
  let q='',cat='',st='',sort='priority';
  try{const v=localStorage.getItem('unc_sort');if(SORTS[v])sort=v}catch{}
  const order=list=>{const l=[...list];if(sort==='az'||sort==='za')l.sort((a,b)=>(sort==='az'?1:-1)*a.w.localeCompare(b.w));else if(sort==='review'){const w={learning:0,new:1,mastered:2};l.sort((a,b)=>w[state(a.id)]-w[state(b.id)]||by(PRIORITY)(a,b))}else if(sort!=='category')l.sort(by(sort==='common'?COMMON:PRIORITY));return l};
  const state=id=>load()[id]||'new';
  const card=n=>{const s=state(n.id),[col]=LOOK[n.cat];const opts=[n.bad,n.good];if(n.w.length%2)opts.reverse();
    return `<details class="unc-card" data-id="${n.id}" style="--t:${col}"><summary><span class="unc-chev" aria-hidden="true">›</span><span class="unc-name"><b>${n.w}</b><span lang="bn">${n.bn}</span><i>${type(n)}</i>${(PRIORITY.get(n.w)??999)<30?'<i class="hot">🔥 High priority</i>':''}</span><em class="s-${s}">${ST[s]}</em><span class="unc-acc">${['US','UK'].map(a=>`<button type="button" class="unc-spk" data-say="${n.w}" data-lang="en-${a==='US'?'US':'GB'}" aria-label="${a} pronunciation of ${n.w}">${SPK}${a}</button>`).join('')}</span></summary>
    <div class="unc-in"><div class="unc-cols">${block('rule','📘 Grammar rule',`<p>${rule(n)}</p>${n.p.length?`<div class="unc-tags">${n.p.map(p=>`<span>${p} <b>${n.w}</b></span>`).join('')}</div>`:''}`)}
    ${block('trap','⚠️ Common IELTS trap',`<p class="unc-bad"><span>Avoid</span>${esc(n.bad)}</p><p class="unc-good"><span>Write</span>${esc(n.good)}</p>`)}</div>
    ${n.um?`<div class="unc-cols">${block('um',`Uncountable · ${esc(n.um)}`,`<p>${esc(n.ex)}</p>`)}${block('cm',`Countable · ${esc(n.cm)}`,`<p>${esc(n.cx)}</p>`)}</div>`:block('ex','⭐ Band 8+ example',`<p>${esc(n.ex)}</p>`)}
    ${n.note?block('note','💬 Nuance',`<p>${esc(n.note)}</p>`):''}
    <div class="unc-rel"><span>Related</span>${n.rel.split(', ').map(r=>`<b>${esc(r)}</b>`).join('')}</div>
    ${n.check?`<div class="unc-check"><strong>🎯 Quick check: which is correct?</strong><div class="unc-opts">${opts.map(o=>`<button type="button" data-ans="${o===n.good?1:0}">${esc(o)}</button>`).join('')}</div><p aria-live="polite"></p></div>`:''}
    <div class="unc-status" role="group" aria-label="Your progress on ${n.w}"><span>Mark as</span>${Object.entries(ST).map(([k,l])=>`<button type="button" data-set="${k}" aria-pressed="${k===s}">${l}</button>`).join('')}</div></div></details>`};
  const count=k=>NOUNS.filter(n=>!k||n.cat===k).length;
  host.innerHTML=`<div class="unc"><header class="unc-hero"><div class="unc-intro"><span class="unc-eyebrow">✦ Grammar accuracy booster</span><h2>Uncountable &amp; Zero-Plural Nouns</h2><p>Stop losing marks on “informations”, “an advice” and “two sheeps”.</p></div>
    <div class="unc-meter"><div class="unc-ring"><b></b></div><div class="unc-pill" aria-live="polite"></div></div></header>
    <div class="unc-tiles" data-g="cat">${[['','All nouns','✨','#4338CA'],...CATS.map(([k])=>[k,LOOK[k][2],LOOK[k][1],LOOK[k][0]])].map(([k,l,i,c])=>`<button type="button" data-v="${k}" style="--t:${c}" aria-pressed="${!k}"><span aria-hidden="true">${i}</span><b>${l}</b><small>${count(k)}</small></button>`).join('')}</div>
    <div class="unc-bar"><input type="search" class="unc-q" placeholder="Search words, Bengali, mistakes or grammar…" aria-label="Search nouns"><label class="unc-sort"><span>Sort</span><select>${Object.entries(SORTS).map(([k,l])=>`<option value="${k}"${k===sort?' selected':''}>${l}</option>`).join('')}</select></label><div class="unc-seg" data-g="st" role="group" aria-label="Status">${[['','All'],...Object.entries(ST)].map(([k,l])=>`<button type="button" data-v="${k}" aria-pressed="${!k}">${l}</button>`).join('')}</div></div>
    <details class="unc-lessons"><summary><span aria-hidden="true">📚</span> Special Grammar Lessons <small>4 quick rules</small></summary><div>${LESSONS.map(([h,p])=>`<article><h4>${h}</h4><p>${p}</p></article>`).join('')}</div></details>
    <p class="unc-count" aria-live="polite"></p><div class="unc-list"></div></div>`;
  const $=s=>host.querySelector(s);
  const pill=()=>{const v=NOUNS.map(n=>state(n.id)),m=v.filter(x=>x==='mastered').length,pc=Math.round(m/TOTAL*100);
    $('.unc-pill').innerHTML=`<b>${m} / ${TOTAL}</b> mastered<br><b>${v.filter(x=>x==='learning').length}</b> learning`;$('.unc-ring').style.setProperty('--p',pc);$('.unc-ring b').textContent=pc+'%'};
  const draw=()=>{const list=NOUNS.filter(n=>(!cat||n.cat===cat)&&(!st||state(n.id)===st)&&(!q||text(n).includes(q)));
    $('.unc-count').textContent=`Showing ${list.length} of ${NOUNS.length} · ${SORTS[sort]}`;
    $('.unc-list').innerHTML=order(list).map(card).join('')||'<p class="unc-empty">No nouns match. Try a shorter search or choose “All”.</p>';pill()};
  $('.unc-sort select').onchange=e=>{sort=e.target.value;try{localStorage.setItem('unc_sort',sort)}catch{}draw()};
  $('.unc-q').oninput=e=>{q=e.target.value.trim().toLowerCase();draw()};
  host.firstChild.onclick=e=>{const b=e.target.closest('button');if(!b){const h=e.target.closest('.unc-card>summary');if(h){e.preventDefault();accordion($('.unc-list'),h.parentElement)}return}const d=b.dataset,c=b.closest('.unc-card');
    if(d.say){e.preventDefault();speak(d.say,b,d.lang)}
    else if(d.ans!==undefined){const box=b.closest('.unc-check');box.querySelectorAll('button').forEach(x=>x.className=x.dataset.ans==='1'?'right':x===b?'wrong':'');box.querySelector('p').textContent=d.ans==='1'?'✓ Correct!':'✗ Not quite. The correct form is highlighted in green.'}
    else if(d.set){const all=load();if(d.set==='new')delete all[c.dataset.id];else all[c.dataset.id]=d.set;try{localStorage.setItem(KEY,JSON.stringify(all))}catch{}
      const em=c.querySelector('em');em.className='s-'+d.set;em.textContent=ST[d.set];c.querySelectorAll('[data-set]').forEach(x=>x.setAttribute('aria-pressed',x===b));pill()}
    else if(d.v!==undefined){const g=b.closest('[data-g]');g.dataset.g==='cat'?cat=d.v:st=d.v;g.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));draw()}};
  draw();
}
