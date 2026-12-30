// Phrases & Idioms tab. Entries are static; only status and bookmarks are saved (kv store, so backups include them).
import * as DB from './db.js';
import {canSpeak,speak,getAccent,setAccent} from './speech.js';
import DATA,{CATEGORIES} from './phrases-data.js';
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ST={new:['New','st-new','unfamiliar'],unfamiliar:['Learning','st-unfamiliar','learned'],learned:['Mastered','st-learned','new']};
const CHEV='<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  SPK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/></svg>',
  SEARCH='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
const tcls=t=>'tp-'+t.toLowerCase().replace(/[^a-z]+/g,'-');
const accentText=()=>getAccent()==='en-GB'?'🔊 UK':'🔊 US';
const opt=(label,list,all)=>`<select aria-label="${label}" data-f="${label}"><option value="">${all}</option>${list.map(x=>`<option>${esc(x)}</option>`).join('')}</select>`;
export async function phrases(el){
  const saved={...(await DB.get('kv','phrases'))?.items},f={},open=new Set();
  const state=p=>saved[p.phrase]||{status:'new'};
  el.innerHTML=`<div class="phr"><div class="vbar"><div class="vsearch">${SEARCH}<input type="search" data-f="q" placeholder="Search phrases, meanings…" aria-label="Search phrases" autocomplete="off"><button type="button" class="vclear" aria-label="Clear search" hidden>×</button><span class="vcount" aria-live="polite"></span></div>${opt('categories',CATEGORIES,'Topic')}${opt('registers',['Speaking','Neutral','Academic Writing'],'Register')}${opt('statuses',['New','Learning','Mastered','Bookmarked'],'Status')}${canSpeak?`<button type="button" class="vaccent" aria-label="Pronunciation accent">${accentText()}</button>`:''}</div><div class="vlist"></div></div>`;
  const root=el.firstElementChild,list=root.querySelector('.vlist');
  const spk=(t,c='spk sm')=>canSpeak?`<button type="button" class="${c}" data-say="${esc(t)}" aria-label="Hear it" title="Hear it">${SPK}</button>`:'';
  const card=(p,i)=>{const s=state(p),[label,cls,next]=ST[s.status],o=open.has(i);
    return `<article class="wc${o?' open':''}" data-i="${i}"><div class="wc-row"><button class="wc-main" aria-expanded="${o}">${CHEV}<span class="hw">${esc(p.phrase)}</span><span class="bn">${esc(p.bengali)}</span>${p.register?`<span class="badge ${tcls(p.register)}">${esc(p.register)}</span>`:''}${s.bookmarked?'<span class="star" aria-label="Bookmarked">★</span>':''}</button><div class="wc-ctl"><span class="badge st ${cls}">${label}</span>${spk(p.phrase,'spk')}</div></div>
    <div class="wc-more"${o?'':' inert'}><div><div class="wc-in"><div class="wc-meta">${p.kind?`<i>${esc(p.kind)}</i>`:''}${p.band?`<span class="badge band">Band ${esc(p.band)}</span>`:''}<span class="badge">${esc(p.category)}</span></div><p class="wc-def">${esc(p.meaning)}</p><blockquote class="wc-ex"><div class="wc-exh"><small>Example</small>${spk(p.example)}</div><p>${esc(p.example)}</p><p class="bn">${esc(p.exampleBn)}</p></blockquote><dl class="wc-facts"><div><dt>Usage notes</dt><dd>${esc(p.usage)}</dd></div></dl>
    <div class="wc-act"><button class="vbtn sm sec" data-do="cycle">Mark as ${ST[next][0]}</button><button class="vbtn sm ghost" data-do="star">${s.bookmarked?'Remove bookmark':'Bookmark'}</button></div></div></div></div></article>`};
  const draw=()=>{const q=(f.q||'').trim().toLowerCase();
    const html=DATA.map((p,i)=>{const s=state(p);
      const ok=(!f.categories||p.category===f.categories)&&(!f.registers||p.register===f.registers)&&(!f.statuses||(f.statuses==='Bookmarked'?s.bookmarked:ST[s.status][0]===f.statuses))&&(!q||[p.phrase,p.meaning,p.bengali].join(' ').toLowerCase().includes(q));
      return ok?card(p,i):''}).filter(Boolean);
    root.querySelector('.vclear').hidden=!f.q;list.innerHTML=html.join('')||'<div class="vempty"><h2>No phrases match</h2><p>Try a different search or clear the filters.</p></div>';
    root.querySelector('.vcount').innerHTML=`<b>${html.length}</b> of ${DATA.length} phrases`};
  root.oninput=e=>{const k=e.target.dataset.f;if(k){f[k]=e.target.value;draw()}};
  root.onclick=async e=>{const b=e.target.closest('button');if(!b)return;
    if(b.classList.contains('vaccent')){setAccent(getAccent()==='en-GB'?'en-US':'en-GB');b.textContent=accentText();return}
    if(b.classList.contains('vclear')){const q=root.querySelector('[data-f=q]');q.value=f.q='';q.focus();return draw()}
    if(b.dataset.say)return speak(b.dataset.say,b);
    const c=b.closest('.wc'),i=+c.dataset.i,p=DATA[i],s=state(p);
    if(b.classList.contains('wc-main')){const o=c.classList.toggle('open');if(o){c.closest('.phr').querySelectorAll('.wc.open').forEach(x=>{if(x!==c){x.classList.remove('open');x.querySelector('[aria-expanded]').setAttribute('aria-expanded',false);x.querySelector('.wc-more').setAttribute('inert','')}});open.clear();open.add(i);setTimeout(()=>{if(c.isConnected&&c.getBoundingClientRect().top<0)c.scrollIntoView({block:'center'})},300)}else open.delete(i);b.setAttribute('aria-expanded',o);c.querySelector('.wc-more').toggleAttribute('inert',!o);return}
    saved[p.phrase]=b.dataset.do==='star'?{...s,bookmarked:!s.bookmarked}:{...s,status:ST[s.status][2]};
    await DB.put('kv',{id:'phrases',items:saved});draw()};
  draw();
}
