// Shared disclosure engine for Masterclass diagram nodes and mechanic cards. Nothing is saved.
// Every trigger is a <button data-disc> whose panel is its next sibling. Native buttons give Enter and Space.
// Titles and details passed in here are HTML: callers escape plain text first.
const plain=s=>String(s).replace(/<[^>]*>/g,'').replace(/"/g,'&quot;');
const chev='<svg class="mc-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

// Shown when a step has no written detail: its place in the sequence, taken from the diagram itself.
const place=(items,i)=>`<p>Step ${i+1} of ${items.length}.</p>${i?`<p>After: <b>${items[i-1].title}</b></p>`:''}<p>${i<items.length-1?`Next: <b>${items[i+1].title}</b>`:'This is the last step.'}</p>`;

// Authored content: a plain string, or only the fields that apply. Nothing empty is rendered.
const LABEL={b:'Basic',u:'Improved',e:'Example',t:'Trap',i:'Insight',c:'Correction',k:'Takeaway',r:'Rule',w:'Watch out',a:'Try it'};
const safe=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
export const fields=v=>!v?'':typeof v==='string'?`<p>${safe(v)}</p>`:Object.entries(v).map(([k,x])=>`<p><b>${LABEL[k]||k}:</b> ${safe(x)}</p>`).join('');

// Linear timeline or flow chart with one open inspector at a time.
// items: [{title,detail}]; tone(i) picks the second track colour; tint draws the pale Writing style.
export function diagram(items,label,{tone=i=>i%2,tint=false}={}){
  return `<ol class="mc-dia${tint?' tint':''}" aria-label="${plain(label)}" data-disc-one>${items.map((x,i)=>`<li class="${tone(i)?'alt':''}"><button type="button" class="mc-step" data-disc aria-expanded="false"><span class="mc-num">${i+1}</span><span>${x.title}</span>${chev}</button><div class="mc-insp" hidden>${x.detail?`<p>${x.detail}</p>`:place(items,i)}</div></li>`).join('')}</ol>`;
}

// Trigger and tray for a mechanic card. Cards open independently.
export const tray=(title,body)=>`<button type="button" class="mc-more" data-disc aria-expanded="false" aria-label="Expand Details: ${plain(title)}"><span>Expand Details</span>${chev}</button><div class="mc-tray" hidden>${body}</div>`;

// Branching figure: rows of nodes with one inspector under the whole figure.
// rows: [[{title,detail}]], HTML already escaped. arrow marks two-column "from, to" rows.
export function branch(rows,label,{arrow=false}={}){
  return `<div class="mc-bfig${arrow?' pairs':''}" role="group" aria-label="${plain(label)}" data-disc-one>${rows.map(r=>`<div class="mc-brow" style="--n:${r.length}">${r.map(x=>`<button type="button" class="mc-bnode" data-disc aria-expanded="false">${x.title}<template><p>${x.detail}</p></template></button>`).join('')}</div>`).join('')}</div><div class="mc-bpanel" aria-live="polite" hidden></div>`;
}

// One per lesson view. Call refresh() after every redraw and mode change: it links ids and restores what was open.
// Revision mode opens mechanic cards unless the learner has collapsed them.
export function disclosure(box,onExplore=()=>{}){
  const open=new Set(),closed=new Set(),all=()=>[...box.querySelectorAll('[data-disc]')];
  let mode='learn',nodes={};
  const isNode=b=>b.classList.contains('mc-bnode'),card=b=>b.matches('.mc-mech .mc-more');
  const panelOf=b=>isNode(b)?b.closest('.mc-bfig').nextElementSibling:b.nextElementSibling;
  function set(b,on){
    b.setAttribute('aria-expanded',on);
    const p=panelOf(b),id=b.dataset.nid,own=nodes[id]??nodes[b.classList.contains('mc-step')?b.children[1].textContent:b.textContent.trim()];
    if(mode==='revision'&&card(b))on?closed.delete(id):closed.add(id);else on?open.add(id):open.delete(id);
    if(!isNode(b)){p.hidden=!on;if(on&&own&&!card(b)&&!p.dataset.deep){p.innerHTML+=fields(own);p.dataset.deep=1}return}
    if(on){p.innerHTML=b.querySelector('template').innerHTML;if(own)p.innerHTML+=fields(own);p.hidden=false}
    else if(!b.closest('.mc-bfig').querySelector('[aria-expanded=true]'))p.hidden=true;
  }
  function toggle(b){
    const on=b.getAttribute('aria-expanded')!=='true',group=b.closest('[data-disc-one]'),top=b.getBoundingClientRect().top;
    if(on&&group)all().forEach(x=>{if(x!==b&&group.contains(x))set(x,false)});
    set(b,on);
    if(on)onExplore(b.dataset.nid);
    // Closing a panel higher up must not move the pressed control off screen.
    scrollBy(0,b.getBoundingClientRect().top-top);
  }
  box.addEventListener('click',e=>{const b=e.target.closest('[data-disc]');if(b)toggle(b)});
  // Escape closes the panel that holds focus, or the open one belonging to the focused trigger or figure.
  box.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    const t=e.target,fig=t.closest('.mc-bfig')||t.closest('.mc-bpanel')?.previousElementSibling;
    const panel=t.closest('.mc-insp,.mc-tray');
    const b=fig?fig.querySelector('[aria-expanded=true]'):panel?panel.previousElementSibling:t.closest('[data-disc]');
    if(b?.getAttribute('aria-expanded')!=='true')return;
    e.preventDefault();toggle(b);b.focus();
  });
  return {refresh(next,authored){
    mode=next||box.querySelector('.mc-lesson')?.dataset.mode||'learn';
    if(authored)nodes=authored;
    const seen={};
    box.querySelectorAll('.mc-bpanel').forEach((p,i)=>{p.id=`mc-disc-f${i}`;p.hidden=true});
    all().forEach((b,i)=>{
      // Node id from the figure label and the node text, so it survives redraws and reordering of figures.
      const name=b.getAttribute('aria-label')||`${b.closest('ol,.mc-bfig')?.getAttribute('aria-label')||''}|${b.textContent.trim()}`;
      seen[name]=(seen[name]||0)+1;
      const id=b.dataset.nid=seen[name]>1?`${name}#${seen[name]}`:name,p=panelOf(b);
      if(!isNode(b))p.id=`mc-disc-${i}`;
      b.setAttribute('aria-controls',p.id);
      set(b,mode==='revision'&&card(b)?!closed.has(id):open.has(id));
    });
  }};
}
