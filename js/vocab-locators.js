// "Last item" locator for Phrases, Compound Words, Uncountable and Band Upgrades (same idea as "Last word" in Words).
// The last card you touched in each section is remembered on this device; the button beside search slides back to it.
const ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';
const set=(el,value)=>{if(el&&el.value!==value){el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}};
const SECTIONS=[
  {key:'phrase',box:'.phr',field:'.vsearch',card:'.wc',name:'.hw',
    clear:b=>b.querySelectorAll('[data-f]').forEach(x=>set(x,''))},
  {key:'compound',box:'.cmpd',field:'.cw-search',card:'.wc',name:'.hw',
    clear:b=>{set(b.querySelector('.cw-q'),'');set(b.querySelector('[data-s=filter]'),'all');set(b.querySelector('[data-s=rel]'),'all');set(b.querySelector('[data-s=pos]'),'');b.querySelector('[data-x=traps][aria-pressed=true]')?.click()}},
  {key:'noun',box:'.unc',field:'.unc-q',card:'.unc-card',name:'.unc-name b',
    clear:b=>{set(b.querySelector('.unc-q'),'');b.querySelectorAll('[data-g] [data-v=""]').forEach(x=>x.click())}},
  {key:'upgrade',box:'.vbu',field:'.vbu-q',card:'.vbu-row',name:'.vbu-u',
    clear:b=>b.querySelector('#vbu-clear:not([disabled])')?.click()}
];
const store=s=>'vocab:last-'+s.key;
const read=s=>{try{return JSON.parse(localStorage.getItem(store(s)))}catch{return null}};
const nameOf=(s,c)=>c.querySelector(s.name)?.textContent.trim()||'';

function paint(btn,s){
  const l=read(s),text=l?`Last ${s.key}: ${l.name||''}`:'';
  if(btn.hidden!==!l)btn.hidden=!l;
  if(l&&btn.title!==text){btn.title=text;btn.setAttribute('aria-label',`Go to the last ${s.key}, ${l.name}`);btn.querySelector('span').textContent=text}
}

function go(s,box){
  const l=read(s);if(!l)return;
  const find=()=>[...box.querySelectorAll(s.card)].find(c=>l.id?c.dataset.id===l.id:nameOf(s,c)===l.name);
  let c=find();
  if(!c){s.clear(box);c=find()} // hidden by search or filters: clear them
  if(!c)return;
  c.classList.remove('lw-flash');
  c.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  // Glow only once the page has stopped moving.
  let y=null,still=0,n=0;const wait=()=>{if(!c.isConnected)return;const t=Math.round(c.getBoundingClientRect().top);still=t===y?still+1:0;y=t;
    if(still<8&&++n<240)return requestAnimationFrame(wait);
    c.classList.add('lw-flash');setTimeout(()=>c.classList.remove('lw-flash'),2200)};
  requestAnimationFrame(wait);
}

function mount(root){
  for(const s of SECTIONS)root.querySelectorAll(`${s.box} ${s.field}`).forEach(field=>{
    let row=field.parentElement;
    if(!row.classList.contains('lw-row')){
      row=document.createElement('div');row.className='lw-row';field.before(row);
      const btn=document.createElement('button');btn.type='button';btn.className='vlast lw';btn.innerHTML=ICON+'<span></span>';
      btn.onclick=e=>{e.stopPropagation();go(s,field.closest(s.box)||row.closest(s.box))};
      row.append(field,btn);
    }
    paint(row.querySelector('.lw'),s);
  });
}

export function locators(root){
  // Capture phase: note the card before the section redraws it.
  root.addEventListener('click',e=>{
    for(const s of SECTIONS){
      const c=e.target.closest(`${s.box} ${s.card}`);if(!c)continue;
      const name=nameOf(s,c);
      if(name){try{localStorage.setItem(store(s),JSON.stringify({id:c.dataset.id||'',name}))}catch{}mount(root)}
      return;
    }
  },true);
  // Sections render late and redraw, so attach the button whenever their search field appears.
  new MutationObserver(()=>mount(root)).observe(root,{childList:true,subtree:true});
  mount(root);
}
