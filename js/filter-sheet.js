// Phone filter row for the four module hubs: search + one button. The hub's own <select>s stay in .lbar (hidden on phones)
// and remain the source of truth; the bottom sheet only mirrors them as chips and fires their normal 'change' event.
import {enterSub} from './nav.js';
export const FILTER_BTN='<button type="button" class="fbtn" aria-label="Filters" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg></button>';
const TITLE={'Difficulty':'Level','Audio':'Audio','Topic or book':'Topic or book','Status':'Status'};
const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n};

function open(bar){
  const lib=bar.closest('.lib'),selects=[...bar.querySelectorAll('select')];
  if(!lib||!selects.length||document.querySelector('.fsheet'))return;
  const body=el('div',{className:'fs-body'}),reset=el('button',{type:'button',className:'fs-reset',textContent:'Reset'}),done=el('button',{type:'button',className:'fs-done'});
  const close=el('button',{type:'button',className:'fs-x',textContent:'✕'});close.setAttribute('aria-label','Close filters');
  const sheet=el('dialog',{className:'fsheet'},el('span',{className:'fs-grip'}),el('div',{className:'fs-head'},el('h2',{id:'fs-title',textContent:'Filters'}),close),body,el('div',{className:'fs-foot'},reset,done));
  sheet.setAttribute('aria-labelledby','fs-title');
  sheet.style.setProperty('--m',getComputedStyle(lib).getPropertyValue('--m'));
  const pick=(s,v)=>{s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}))};
  const chip=(s,o)=>{const b=el('button',{type:'button',className:'fs-chip',textContent:o.textContent,disabled:o.disabled||s.disabled});
    b.setAttribute('aria-pressed',String(s.value===o.value));b.dataset.k=selects.indexOf(s)+':'+o.value;b.onclick=()=>{pick(s,o.value);draw()};return b};
  const draw=()=>{
    const focus=document.activeElement?.dataset?.k;
    body.replaceChildren(...selects.map(s=>{const name=TITLE[s.getAttribute('aria-label')]||s.getAttribute('aria-label');
      const box=el('section',{},el('h3',{textContent:name}));let row=null;
      for(const node of s.children){
        if(node.tagName==='OPTGROUP'){box.append(el('h4',{textContent:node.label}),el('div',{className:'fs-chips'},...[...node.children].map(o=>chip(s,o))));row=null}
        else{if(!row)box.append(row=el('div',{className:'fs-chips'}));row.append(chip(s,node))}}
      box.setAttribute('role','group');box.setAttribute('aria-label',name);return box}));
    if(focus)body.querySelector(`[data-k="${CSS.escape(focus)}"]`)?.focus();
    reset.disabled=selects.every(s=>s.value==='all');
    const n=lib.querySelectorAll('.cards .tc:not(.tc-empty)').length,recent=lib.querySelector('[data-cat=recent][aria-pressed=true]');
    done.textContent=recent?'Show results':n?`Show ${n} test${n===1?'':'s'}`:'No matches · Close';
  };
  reset.onclick=()=>{selects.forEach(s=>{if(s.value!=='all')pick(s,'all')});draw()};
  // The sheet takes one history entry, so the Android Back button closes it instead of leaving the page.
  let pushed=true;
  const gone=()=>{pushed=false;sheet.close()};
  addEventListener('popstate',gone,{once:true});
  sheet.onclose=()=>{sheet.remove();removeEventListener('popstate',gone);if(pushed)history.back()};
  close.onclick=done.onclick=()=>sheet.close();
  sheet.onclick=e=>{if(e.target===sheet)sheet.close()};
  document.body.append(sheet);enterSub();draw();sheet.showModal();
}
globalThis.document?.addEventListener('click',e=>{const b=e.target.closest?.('.fbtn');if(b)open(b.closest('.lbar'))});
