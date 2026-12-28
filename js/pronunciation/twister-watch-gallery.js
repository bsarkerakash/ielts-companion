// Watch gallery for the Tongue Twisters arena: live previews of every skin.
// Wide screens: a panel in the free space beside the arena. Narrow screens and the Android app: a pop-up.
import {WATCH_LIST,mountWatch} from './twister-watches.js';

const CLASSIC='<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="98" fill="#1c1940"/><circle class="tk" cx="100" cy="100" r="90" pathLength="240"/><circle cx="100" cy="100" r="77" class="tr"/><circle cx="100" cy="100" r="77" class="ar" pathLength="100" transform="rotate(-90 100 100)"/><text x="100" y="102"></text></svg>';

export const galleryHtml=()=>`<dialog class="tt-gal" data-gallery aria-labelledby="tt-gal-h">
  <div class="tt-gal-in">
    <header><h3 id="tt-gal-h">Choose your watch</h3><button type="button" class="tt-gal-x" data-gal-close aria-label="Close">&times;</button></header>
    <div class="tt-gal-grid">${WATCH_LIST.map(([id,name])=>`<button type="button" class="tt-gal-item" data-pick="${id}" aria-pressed="false"><span class="tt-gal-face${id==='classic'?'':' tt-skin'}" data-face="${id}"></span><span class="tt-gal-name">${name}</span></button>`).join('')}</div>
  </div></dialog>`;

export function createGallery(dlg,{win=globalThis,seconds=()=>30}={}){
  const MIN=340;
  let frame=null,draws=[],opener=null;
  const calm=()=>win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function build(){
    if(draws.length)return;
    draws=[...dlg.querySelectorAll('[data-face]')].map(box=>{
      if(box.dataset.face!=='classic')return mountWatch(box,box.dataset.face);
      box.innerHTML=CLASSIC;
      const arc=box.querySelector('.ar'),num=box.querySelector('text');
      return (t,total)=>{arc.style.strokeDashoffset=String(100-t/total*100);num.textContent=t.toFixed(2).padStart(5,'0')};
    });
  }
  // Previews loop through a full round at real speed.
  function tick(ms){
    const total=seconds(),t=total-((ms/1000)%total);
    draws.forEach(d=>d?.(t,total));
    frame=dlg.open&&!calm()?win.requestAnimationFrame?.(tick):null;
  }
  function close(){
    if(frame!==null)win.cancelAnimationFrame?.(frame);
    frame=null;
    if(dlg.open){dlg.close();opener?.focus?.({preventScroll:true})}
  }
  function open(current,from,area){
    opener=from;build();
    dlg.querySelectorAll('[data-pick]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pick===current)));
    const right=area?.getBoundingClientRect?.().right||0,space=(win.innerWidth||0)-right-40;
    const side=!win.Capacitor?.isNativePlatform?.()&&right>0&&space>=MIN;
    dlg.classList.toggle('side',side);
    dlg.style.left=side?`${right+16}px`:'';
    dlg.style.width=side?`${Math.min(space,540)}px`:'';
    if(side)dlg.show?.();else dlg.showModal?.();
    dlg.querySelector('[aria-pressed="true"]')?.focus?.({preventScroll:true});
    tick(win.performance?.now?.()||0);
  }
  dlg.addEventListener?.('cancel',e=>{e.preventDefault();close()});
  dlg.addEventListener?.('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close()}});
  // A tap on the dimmed backdrop lands on the dialog element itself.
  dlg.addEventListener?.('click',e=>{if(e.target===dlg)close()});
  return {open,close};
}
