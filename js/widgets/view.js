// "My Widgets" on the Dashboard: grid, gallery, three-dot menu, drag (Pointer Events) and live refresh.
import {load,save,add,reorder,defaults,SIZES,MAX} from './store.js';
import {createSources,sourceOfKey} from './sources.js';
import {W,CATS,esc} from './catalog.js';
import {setIntent} from './intent.js';
import {enterSub} from '../nav.js';
import {CHANGED,listen} from '../db.js';
import {dayKey} from '../planner/store.js';
// Same-tab change events fired by the localStorage modules.
const EVENTS={'ielts:vocab-upgrades-change':'upgrades','ielts:speaking-change':'speaking','ielts:notebook-change':'notebook'};
// Header icon tiles for the tinted widgets (inline paths, so they work offline).
const ICONS={countdown:'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',masterclass:'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5',errors:'M12 4l9 16H3zM12 10v4M12 17v.01',vocab:'M20 12a8 8 0 11-2.3-5.6M20 3v4h-4',plan:'M4 6l2 2 3-3M4 17l2 2 3-3M12 7h8M12 18h8',bands:'M4 18a8 8 0 1116 0M12 18l4-5',tests:'M4 12a8 8 0 103-6L4 8M4 3v5h5M12 8v4l3 2',compounds:'M9 15l6-6M10 7l2-2a5 5 0 017 7l-2 2M14 17l-2 2a5 5 0 01-7-7l2-2'};
const icon=t=>ICONS[t]?`<span class="wg-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${ICONS[t]}"/></svg></span>`:'';
let stop=()=>{}; // detaches the previous Dashboard's listeners

export async function mountWidgets(host){
  if(!host)return;
  stop();listen();
  const sources=createSources(),data={},failed=new Set();let {items,newer}=load(),menu=null;
  host.innerHTML=`<div class="wg-head"><h2>My Widgets</h2>${newer?'':'<button type="button" data-a="gallery">+ Add Widget</button>'}</div><p class="wg-sr" role="status"></p><div class="wg-grid"></div><dialog class="wg-gallery" aria-label="Widget gallery"></dialog>`;
  const grid=host.querySelector('.wg-grid'),dlg=host.querySelector('dialog'),say=t=>host.querySelector('[role=status]').textContent=t;
  const commit=(next,msg,focus)=>{items=next;menu=null;const ok=save(items);draw();fill();if(focus)host.querySelector(focus)?.focus();say(ok?msg:'Changed for now, but it could not be saved.')};
  const shown=()=>items.filter(x=>W[x.type]&&!x.hidden);
  // What a widget shows for the data loaded so far. A damaged record affects only the widgets that read it.
  function body(x){
    const d=W[x.type],[cols,rows]=x.size.split('x');
    if(d.need.some(n=>failed.has(n)))return {html:'<p class="wg-sub">Could not read this data.</p>'};
    if(d.need.some(n=>!(n in data)))return {html:'<p class="wg-sub">Loading…</p>'};
    try{const model=d.m(data,Date.now());return {model,html:d.r(model,cols>1,rows>1)}}
    catch{return {html:'<p class="wg-sub">Could not read this data.</p>'}}
  }
  function card(x,i,n){
    const d=W[x.type],[cols,rows]=x.size.split('x'),open=menu===x.uid,{model,html}=body(x);
    const item=(a,label,off,on)=>`<button type="button" data-a="${a}"${off?' disabled':''}${on?' aria-current="true"':''}>${label}</button>`;
    const pop=open?`<div class="wg-menu"><p>Change size</p>${SIZES.map((s,j)=>item('size:'+s,['Small','Medium','Large'][j],false,s===x.size)).join('')}<hr>${item('up','Move Up',!i)}${item('down','Move Down',i===n-1)}${item('hide','Hide Widget')}${item('remove','Remove Widget')}<hr><a href="#${d.to}">Open ${d.t}</a>${model!=null&&d.extra?d.extra(model).map(([l,to])=>`<a href="#${esc(to)}">${l}</a>`).join(''):''}</div>`:'';
    const tools=newer?'':`<button type="button" class="wg-btn wg-grip" aria-label="Drag ${d.t}">⠿</button><button type="button" class="wg-btn" data-a="menu" aria-label="Options for ${d.t}" aria-expanded="${open}">⋮</button>`;
    return `<article class="card wg-item w${cols} h${rows}" data-id="${x.uid}" data-type="${x.type}"><header>${icon(x.type)}<h3><a href="#${d.to}">${d.t}</a></h3>${tools}</header>${pop}<div class="wg-body">${html}</div></article>`;
  }
  function draw(){const a=shown();grid.innerHTML=a.map((x,i)=>card(x,i,a.length)).join('')||'<p class="wg-sub">No widgets here. Use “+ Add Widget” to add one.</p>'}
  // Rewrites only the card bodies that changed, so focus, menus and drag are left alone.
  function paint(){
    for(const x of shown()){const el=grid.querySelector(`[data-id="${x.uid}"] .wg-body`);if(!el)continue;const {html}=body(x);
      if(el._html===html)continue;
      const focus=el.contains(document.activeElement)?document.activeElement.getAttribute('href'):null;
      el.innerHTML=html;el._html=html;if(focus)el.querySelector(`a[href="${focus}"]`)?.focus({preventScroll:true});
    }
  }
  // Reads the sources the visible widgets need and do not have yet (each at most once).
  let run=0;
  async function fill(){
    const need=[...new Set(shown().flatMap(x=>W[x.type].need))],seq=++run;
    const got=await sources.get(need.filter(n=>!(n in data)));
    if(seq===run||Object.keys(got.data).length){Object.assign(data,got.data);for(const n of need)got.failed.has(n)?failed.add(n):n in got.data&&failed.delete(n);paint()}
  }
  const dirty=new Set();let timer=0;
  function changed(names){
    if(!host.isConnected){stop();return}
    for(const n of names)dirty.add(n);
    clearTimeout(timer);timer=setTimeout(async()=>{
      const batch=[...dirty];dirty.clear();for(const n of batch)sources.drop(n);
      const used=batch.filter(n=>n in data||failed.has(n)),got=await sources.get(used); // only what is on screen is read again
      Object.assign(data,got.data);for(const n of used)got.failed.has(n)?failed.add(n):failed.delete(n);
      for(const n of batch)if(!used.includes(n)){delete data[n];failed.delete(n)}
      paint();
    },120);
  }
  function gallery(confirm){
    const hidden=items.filter(x=>x.hidden&&W[x.type]),full=items.length>=MAX;
    dlg.innerHTML=`<div class="wg-head wg-gh"><h2>Add widgets</h2><button type="button" data-a="close">Done</button></div>${full?`<p>The limit is ${MAX} widgets. Remove one to add another.</p>`:''}${CATS.map((c,i)=>`<h3>${c}</h3><div class="wg-pick">${Object.entries(W).filter(([,d])=>d.c===i).map(([t,d])=>{const n=items.filter(x=>x.type===t).length;return `<div class="wg-row"><span>${d.t}${n?` <small>${n} added</small>`:''}</span><button type="button" data-del="${t}" aria-label="Remove one ${d.t}"${n?'':' disabled'}>−</button><button type="button" data-add="${t}" aria-label="Add ${d.t}"${full?' disabled':''}>+</button></div>`}).join('')}</div>`).join('')}${hidden.length?`<h3>Hidden widgets</h3><div class="wg-pick">${hidden.map(x=>`<button type="button" data-show="${x.uid}">Show ${W[x.type].t}</button>`).join('')}</div>`:''}<hr><button type="button" data-a="${confirm?'reset':'ask'}">${confirm?'Yes, replace my arrangement':'Restore default arrangement'}</button>`;
  }
  dlg.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;const {a,add:t,show,del}=b.dataset;
    if(a==='close'){history.back();return}
    if(a==='ask'){gallery(true);dlg.querySelector('[data-a=reset]').focus();return}
    if(a==='reset')commit(defaults(),'Default arrangement restored.');
    if(t)commit(add(items,t),W[t].t+' added.');
    if(del){const last=items.filter(x=>x.type===del).pop();if(last)commit(items.filter(x=>x!==last),W[del].t+' removed.')}
    if(show)commit(items.map(x=>x.uid===show?{...x,hidden:false}:x),'Widget shown.');
    const top=dlg.scrollTop;gallery();dlg.scrollTop=top;(dlg.querySelector(t?`[data-add="${t}"]`:`[data-del="${del}"]:not(:disabled)`)||dlg.querySelector(del?`[data-add="${del}"]`:'[data-a=close]'))?.focus({preventScroll:true});
  };
  dlg.oncancel=e=>{e.preventDefault();history.back()};
  host.onclick=e=>{
    if(e.target.closest('dialog'))return;
    const hint=e.target.closest('a[data-go]');
    if(hint&&!e.button&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){try{setIntent(JSON.parse(hint.dataset.go))}catch{}return}
    const b=e.target.closest('button[data-a]');if(!b)return;const a=b.dataset.a;
    if(a==='gallery'){gallery();enterSub();addEventListener('popstate',()=>{if(dlg.open)dlg.close()},{once:true});dlg.showModal();return}
    const uid=b.closest('.wg-item')?.dataset.id;if(!uid)return; // a gallery button redrawn before the click bubbled here
    const sel=`[data-id="${uid}"] [data-a=menu]`;
    if(a==='menu'){menu=menu===uid?null:uid;draw();const m=host.querySelector('.wg-menu');if(m&&m.getBoundingClientRect().left<8){m.style.right='auto';m.style.left='8px'}host.querySelector(menu?`[data-id="${uid}"] .wg-menu button`:sel)?.focus();return}
    const set=p=>items.map(x=>x.uid===uid?{...x,...p}:x);
    if(a.startsWith('size:'))commit(set({size:a.slice(5)}),'Size saved.',sel);
    else if(a==='hide')commit(set({hidden:true}),'Widget hidden. Show it again from Add Widget.','[data-a=gallery]');
    else if(a==='remove')commit(items.filter(x=>x.uid!==uid),'Widget removed.','[data-a=gallery]');
    else{const q=shown().map(x=>x.uid),i=q.indexOf(uid),j=i+(a==='up'?-1:1);[q[i],q[j]]=[q[j],q[i]];commit(reorder(items,q),`Moved to position ${j+1} of ${q.length}.`,sel)}
  };
  host.onkeydown=e=>{if(e.key==='Escape'&&menu){const u=menu;menu=null;draw();host.querySelector(`[data-id="${u}"] [data-a=menu]`)?.focus()}};
  const outside=e=>{if(!host.isConnected){stop();return}if(menu&&!e.target.closest('.wg-menu,[data-a=menu]')){menu=null;draw()}};
  let day=dayKey(Date.now());
  const on={pointerdown:outside,
    [CHANGED]:e=>changed(Array.isArray(e.detail)?e.detail:[]),
    storage:e=>{if(e.key===null)changed(Object.values(EVENTS).concat('master','bee'));else{const n=sourceOfKey(e.key);if(n)changed([n])}},
    ...Object.fromEntries(Object.entries(EVENTS).map(([ev,n])=>[ev,()=>changed([n])])),
    // a new day changes streaks, countdowns, today's tasks and the word of the day; no record needs reading again
    visibilitychange:()=>{if(document.hidden)return;if(!host.isConnected){stop();return}const d=dayKey(Date.now());if(d!==day){day=d;paint()}},
  };
  for(const [ev,f] of Object.entries(on))(ev==='visibilitychange'?document:window).addEventListener(ev,f);
  stop=()=>{clearTimeout(timer);for(const [ev,f] of Object.entries(on))(ev==='visibilitychange'?document:window).removeEventListener(ev,f);stop=()=>{}};
  host.onpointerdown=e=>{
    const grip=e.target.closest('.wg-grip');if(!grip||e.button)return;e.preventDefault();
    menu=null;host.querySelector('.wg-menu')?.remove();const el=grip.closest('.wg-item');el.classList.add('wg-drag');
    const move=ev=>{
      if(ev.clientY<70)scrollBy(0,-14);else if(ev.clientY>innerHeight-70)scrollBy(0,14);
      const over=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('.wg-item');
      if(over&&over!==el&&over.parentNode===grid)grid.insertBefore(el,el.compareDocumentPosition(over)&Node.DOCUMENT_POSITION_FOLLOWING?over.nextSibling:over);
    };
    const end=ev=>{
      removeEventListener('pointermove',move);removeEventListener('pointerup',end);removeEventListener('pointercancel',end);removeEventListener('keydown',end);
      if(ev.type==='keydown'&&ev.key!=='Escape'){addEventListener('keydown',end);addEventListener('pointermove',move);addEventListener('pointerup',end);addEventListener('pointercancel',end);return}
      if(ev.type==='pointerup')commit(reorder(items,[...grid.children].map(e=>e.dataset.id)),'Order saved.');else draw();
    };
    addEventListener('pointermove',move);addEventListener('pointerup',end);addEventListener('pointercancel',end);addEventListener('keydown',end);
  };
  draw();
  await fill();
}
