// Browser history model, shared by the router and by every screen that has a deeper view (lesson, test workspace).
// Every history entry the app creates carries a depth in its state: {d}
//   d=0  Dashboard      d=1  main page of a section      d=2+  a deeper view inside a section (a lesson, an exam/practice page)
// Rules this gives, whatever order the learner visited things in:
//   Back from a deeper view          -> the section's main page
//   Back from a section's main page  -> the Dashboard
// Moving between sections replaces the current entry instead of stacking another one, so the entry under any section is always the Dashboard.
//   Masterclass has its own levels: home (1) -> track or Revision Centre (2) -> lesson (3). Back returns up that path.
let draw=()=>{};
const MC=/^masterclass(-|$)/;
const SKILL=/^(listening|reading|writing|speaking)$/;
const level=r=>r==='dashboard'?0:!MC.test(r)||r==='masterclass'?1:/-\d+$/.test(r)?3:2;
const route=()=>location.hash.slice(1)||'dashboard';
const depth=()=>{const d=history.state?.d;return Number.isInteger(d)?d:null};

// A screen calls this when it opens a deeper view. Closing that view should call history.back() (or react to "popstate").
export const enterSub=()=>history.pushState({d:(depth()??1)+1},'');
export const subDepth=()=>Math.max(0,(depth()??1)-1);

// Masterclass entries also keep their trail (the routes underneath), so in-app links can return to an earlier entry.
const trail=()=>history.state?.t??(depth()===1?['dashboard',route()]:['dashboard']);
const put=(how,t)=>history[how]({d:t.length-1,t},'','#'+t[t.length-1]);
// A lesson or track opened by address: put its parent pages under it.
function build(r){
  const c=['dashboard','masterclass'];if(level(r)===3)c.push(r.replace(/-\d+$/,''));c.push(r);
  if(depth()===null)put('replaceState',c.slice(0,1));
  put(depth()===0?'pushState':'replaceState',c.slice(0,2));
  for(let i=3;i<=c.length;i++)put('pushState',c.slice(0,i));
}
function within(to,cur,d){
  if(to===cur)return;
  const t=trail(),i=t.indexOf(to);
  if(i>=0){history.go(i-d);return}
  if(level(to)>=level(cur)){                              // deeper: add a page; same level (next lesson): swap it
    const up=level(to)>level(cur);put(up?'pushState':'replaceState',[...(up?t:t.slice(0,-1)),to]);draw();return;
  }
  let k=t.length-1;while(level(t[k])>=level(to))k--;
  addEventListener('popstate',()=>{put('pushState',[...t.slice(0,k+1),to]);draw()},{once:true});
  history.go(k-d);
}

// An entry the app did not create (first visit on a section URL, a typed address, an outside link) gets a Dashboard entry put under it.
function normalise(){
  const r=route();
  if(level(r)>1&&(depth()===null||(depth()===1&&!history.state.t))){build(r);return}
  if(depth()!==null)return;
  if(r==='dashboard')history.replaceState({d:0},'');
  else{history.replaceState({d:0},'','#dashboard');history.pushState({d:1},'','#'+r)}
}

// A lesson opened from a section's own list (Learn to Read etc.) sits directly on that section, so Back returns there.
export function openFrom(to){
  normalise();const from=route();
  history.pushState({d:2,t:['dashboard',from,to]},'','#'+to);draw();
}

export function go(to){
  const cur=route();normalise();const d=depth();
  const back=history.state?.t?.indexOf(to)??-1;
  if(MC.test(cur)&&!MC.test(to)&&back>=0){history.go(back-d);return} // return to the entry we came from, keeping its open tab
  if(MC.test(cur)&&(MC.test(to)||to==='dashboard'))return within(to,cur,d);
  if(to===cur){if(d>1&&history.state?.t&&!MC.test(cur))return;if(d>1)history.go(-(d-1));return}   // clicking the section you are already in closes its deeper view
  if(to==='dashboard'){history.go(-d);return}          // the entry below any section is the Dashboard
  if(d===0){history.pushState({d:1},'','#'+to);draw();return}
  if(d===1){history.replaceState({d:1},'','#'+to);draw();return}
  // inside a deeper view: unwind to the section's main page first (lets the view save and close), then swap that entry
  addEventListener('popstate',()=>{history.replaceState({d:1},'','#'+to);draw()},{once:true});
  history.go(-(d-1));
}

export function init(render){
  draw=render;normalise();
  const d=depth();if(d>1&&!history.state.t)history.go(-(d-1));           // page reloaded inside a deeper view: that view is gone, so drop its entries
  addEventListener('hashchange',normalise);
  document.addEventListener('click',e=>{
    if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    const a=e.target.closest?.('a[href^="#"]');if(!a||a.target==='_blank'||a.getAttribute('href').length<2)return;
    e.preventDefault();const to=a.getAttribute('href').slice(1);
    // A link inside a page to another section keeps that page underneath, so Back returns to it, at the same spot.
    // Dashboard and Masterclass have their own rules; sub-tabs of one section (tips -> tips-reading) do not stack.
    const from=route(),base=x=>x.split('-')[0];
    if(a.closest('main')&&(depth()??1)===1&&from!=='dashboard'&&!MC.test(from)&&base(to)!==base(from)&&!(SKILL.test(from)&&(SKILL.test(to)||to==='dashboard'))){
      normalise();history.replaceState({...history.state,y:scrollY},'');openFrom(to);scrollTo(0,0);return}
    go(to);
  });
}
