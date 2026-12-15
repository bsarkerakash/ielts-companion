// Browser history model, shared by the router and by every screen that has a deeper view (lesson, test workspace).
// Every history entry the app creates carries a depth in its state: {d}
//   d=0  Dashboard      d=1  main page of a section      d=2+  a deeper view inside a section (a lesson, an exam/practice page)
// Rules this gives, whatever order the learner visited things in:
//   Back from a deeper view          -> the section's main page
//   Back from a section's main page  -> the Dashboard
// Moving between sections replaces the current entry instead of stacking another one, so the entry under any section is always the Dashboard.
let draw=()=>{};
const route=()=>location.hash.slice(1)||'dashboard';
const depth=()=>{const d=history.state?.d;return Number.isInteger(d)?d:null};

// A screen calls this when it opens a deeper view. Closing that view should call history.back() (or react to "popstate").
export const enterSub=()=>history.pushState({d:(depth()??1)+1},'');
export const subDepth=()=>Math.max(0,(depth()??1)-1);

// An entry the app did not create (first visit on a section URL, a typed address, an outside link) gets a Dashboard entry put under it.
function normalise(){
  if(depth()!==null)return;
  const r=route();
  if(r==='dashboard')history.replaceState({d:0},'');
  else{history.replaceState({d:0},'','#dashboard');history.pushState({d:1},'','#'+r)}
}

export function go(to){
  const cur=route();normalise();const d=depth();
  if(to===cur){if(d>1)history.go(-(d-1));return}   // clicking the section you are already in closes its deeper view
  if(to==='dashboard'){history.go(-d);return}          // the entry below any section is the Dashboard
  if(d===0){history.pushState({d:1},'','#'+to);draw();return}
  if(d===1){history.replaceState({d:1},'','#'+to);draw();return}
  // inside a deeper view: unwind to the section's main page first (lets the view save and close), then swap that entry
  addEventListener('popstate',()=>{history.replaceState({d:1},'','#'+to);draw()},{once:true});
  history.go(-(d-1));
}

export function init(render){
  draw=render;normalise();
  const d=depth();if(d>1)history.go(-(d-1));           // page reloaded inside a deeper view: that view is gone, so drop its entries
  addEventListener('hashchange',normalise);
  document.addEventListener('click',e=>{
    if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    const a=e.target.closest?.('a[href^="#"]');if(!a||a.target==='_blank'||a.getAttribute('href').length<2)return;
    e.preventDefault();go(a.getAttribute('href').slice(1));
  });
}
