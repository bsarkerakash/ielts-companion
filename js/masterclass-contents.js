// Lesson header (Learn / Practice / Revision) and Lesson Contents: sidebar on wide screens, drawer at 860px and below.
// View state only: nothing is saved, so ielts_masterclass_v1 and routes are unchanged. Buttons, not #links, because the hash is the router.
const MODES=[['learn','Learn'],['practice','Practice'],['revision','Revision']];

const ICON={learn:'M3 5h6a3 3 0 013 3v12a3 3 0 00-3-2H3zM21 5h-6a3 3 0 00-3 3v12a3 3 0 013-2h6z',practice:'M4 20l4-1L19 8l-3-3L5 16z',revision:'M20 11a8 8 0 10-2 6M20 4v7h-7'};

export function lessonNav(box,start,onMode){
  let mode=MODES.some(m=>m[0]===start)?start:'learn',open=true,wired=false;
  const seen=new Set(),$=s=>box.querySelector(s),$$=s=>[...box.querySelectorAll(s)];
  // Sections with a layout box, i.e. the ones the current mode shows.
  const shown=()=>$$('[data-sec]').filter(x=>x.getClientRects().length);
  const barTop=()=>{const t=document.querySelector('.topbar');return t?t.offsetHeight:0};
  const covered=()=>barTop()+($('.mc-bar')?.offsetHeight||0);

  const frame=(body,rail='')=>`<div class="mc-bar"><div class="mc-modes" role="group" aria-label="Lesson mode">${MODES.map(([k,l])=>`<button type="button" data-view="${k}" aria-pressed="${k===mode}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>${l}</button>`).join('')}</div><button type="button" class="mc-toc-open" data-toc="open" aria-haspopup="dialog">Contents</button><div class="mc-read"><progress max="1" value="0" aria-label="Read progress"></progress><small></small></div></div>
<div class="mc-shell${open?'':' closed'}"><div class="mc-lesson" data-mode="${mode}">${body}</div><div class="mc-side"><aside class="mc-toc"><button type="button" data-toc="fold" aria-expanded="${open}">${open?'Hide contents':'Contents'}</button><nav aria-label="Lesson contents"><ol></ol></nav></aside>${rail}</div></div>
<dialog class="mc-drawer" aria-label="Lesson contents"><div><button type="button" data-toc="close">Close</button><h2>Lesson Contents</h2><nav><ol></ol></nav></div></dialog>`;

  function progress(){
    const list=shown(),top=covered();
    // A section counts as read once its end has been on screen.
    for(const x of list){const end=x.getBoundingClientRect().bottom;if(end>top&&end<=innerHeight+1)seen.add(x.dataset.sec)}
    const n=list.filter(x=>seen.has(x.dataset.sec)).length;
    const bar=$('.mc-read progress');if(!bar)return;
    bar.max=list.length||1;bar.value=n;$('.mc-read small').textContent=`Sections read in this lesson: ${n} of ${list.length}`;
    for(const b of $$('[data-go]')){const done=seen.has(b.dataset.go);b.classList.toggle('read',done);b.setAttribute('aria-label',b.dataset.go+(done?', read':''))}
  }

  // Keep the sticky header below the app top bar, and the sidebar below the header.
  function place(){const bar=$('.mc-bar');if(!bar)return;bar.style.top=barTop()+'px';$('.mc-side').style.top=covered()+8+'px'}

  // Call after every redraw and mode change.
  function refresh(){
    if(!$('.mc-bar'))return;
    place();
    const items=shown().map(x=>`<li><button type="button" data-go="${x.dataset.sec}">${x.dataset.sec}</button></li>`).join('');
    for(const ol of $$('.mc-toc ol,.mc-drawer ol'))ol.innerHTML=items;
    progress();
  }

  function wire(){
    if(wired)return;wired=true;
    const stop=new AbortController(),wide=matchMedia('(min-width:861px)');
    // The router replaces the view without telling us, so detach on the first event after this lesson has gone.
    const tick=()=>{if(!box.isConnected)return stop.abort();progress()};
    addEventListener('scroll',tick,{passive:true,signal:stop.signal});
    addEventListener('resize',()=>{if(!box.isConnected)return stop.abort();if(wide.matches)$('.mc-drawer')?.close();place();progress()},{signal:stop.signal});
    box.addEventListener('click',e=>{
      if(e.target.matches('.mc-drawer'))return e.target.close(); // backdrop
      const b=e.target.closest('button');if(!b)return;
      const {view,toc,go}=b.dataset;
      if(view){
        mode=view;onMode?.(view);$('.mc-lesson').dataset.mode=mode;
        for(const x of $$('[data-view]'))x.setAttribute('aria-pressed',x.dataset.view===mode);
        const top=$('.mc-shell').getBoundingClientRect().top-covered();if(top<0)scrollBy(0,top-8);
        refresh();
      }else if(toc==='open')$('.mc-drawer').showModal();
      else if(toc==='close')$('.mc-drawer').close();
      else if(toc==='fold'){
        open=!open;$('.mc-shell').classList.toggle('closed',!open);
        b.textContent=open?'Hide contents':'Contents';b.setAttribute('aria-expanded',open);progress();
      }else if(go){
        $('.mc-drawer').close();
        const x=shown().find(s=>s.dataset.sec===go);if(!x)return;
        x.focus({preventScroll:true});
        scrollBy(0,x.getBoundingClientRect().top-covered()-8);progress();
      }
    });
  }

  return {frame,refresh:()=>{if(!$('.mc-bar'))return;wire();refresh();requestAnimationFrame(progress)}};
}
