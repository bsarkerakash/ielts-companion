// Personal Library (#library). Step 1A: shell, storage, live stats. Step 2A: Materials CRUD (Add/Edit dialog, cards, pin, confirmed delete).
// Loaded on demand by the router in app.js, like notebook.js. Storage and rules live in personal-library-core.js (localStorage 'ielts_personal_library_v1').
// All user text is escaped with esc() before it enters markup; form values are set with .value / .checked, never interpolated into HTML.
// Step 2B: live search, skill pills, Pinned Only, sort, Reset Filters and collections (create/rename/delete/move/filter). Filter state lives in this page only (not saved).
// Step 3A: Import Package (file or pasted JSON, validated in the core) and package cards (Enabled toggle, confirmed delete).
// Step 3B: Preview (structure and metadata shown as text, with a Valid & Compatible / Valid (Unsupported Format) / Invalid badge) and single-package Export JSON (the stored text, verbatim).
// Imported text is never executed, never rendered as HTML and never scored: only the package name/version/source are shown, escaped.
import {library,LIBRARY_EVENT,KEY,KINDS,SKILLS,KIND_LABEL,LIMITS,UNASSIGNED,filterMaterials,filtersActive,collectionCounts,MAX_RAW,MAX_PACKAGES,inspectPackage,exportFileName} from './personal-library-core.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SHELF='M5 4h4v16H5zM11 4h4v16h-4zM17.5 5.2l3.6 1-3.6 13.8-3.6-1z';
const STATS=[['total','Total Items'],['pinned','Pinned'],['materials','Materials'],['packages','Test Packages']];
const BN=/[\u0980-\u09FF]/;
const when=iso=>{const d=new Date(iso);return Number.isNaN(+d)?'':d.toLocaleString(undefined,{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'})};
const LONG=240;
const isLong=m=>m.content.length>LONG||m.content.split('\n').length>4||m.bengaliNote.length>LONG;
const date=iso=>{const d=new Date(iso);return Number.isNaN(+d)?'':d.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})};

export const statsHtml=s=>`<ul>${STATS.map(([k,l])=>`<li><strong data-stat="${k}">${s[k]}</strong><span>${l}</span></li>`).join('')}</ul>`;
const srcLabel=x=>x.source.startsWith('file:')?'File \u00B7 '+x.source.slice(5).trim():x.source?x.source:'Pasted JSON';
const STATUS={compatible:['ok','\u2713','Valid & Compatible'],unsupported:['warn','!','Valid (Unsupported Format)'],invalid:['bad','\u2715','Invalid']};
const badge=st=>{const [c,i,l]=STATUS[st];return `<span class="pl-chip st ${c}"><span aria-hidden="true">${i}</span> ${l}</span>`};
const SEP='Enabling a package only switches it on in your library. It stays separate from the built-in exam engines and the Cambridge question banks: imported content is never run, scored or added to them.';
const pcard=(p,st)=>{const id=esc(p.id);return `<li class="pl-r pl-p${p.enabled?'':' is-off'}" data-id="${id}">
  <div class="pl-meta"><span class="pl-chip sk">Version ${esc(p.version||'\u2013')}</span><span class="pl-chip kd">${p.itemCount} item${p.itemCount===1?'':'s'}</span><span class="pl-chip ${p.enabled?'on':'off'}">${p.enabled?'Enabled':'Disabled'}</span>${badge(st)}</div>
  <h3 class="pl-ti"${BN.test(p.name)?' lang="bn"':''}>${esc(p.name)}</h3>
  <p class="pl-src">${esc(srcLabel(p))}</p>
  <div class="pl-foot"><time datetime="${esc(p.createdAt)}">Imported ${esc(date(p.createdAt))}</time>
    <span class="pl-ra"><button type="button" class="pl-b ghost sm" data-a="pkgprev" data-id="${id}">Preview</button><button type="button" class="pl-b ghost sm" data-a="pkgexport" data-id="${id}"${p.rawJson?'':' disabled'}>Export JSON</button><button type="button" class="pl-tg" role="switch" aria-checked="${p.enabled}" data-a="pkgtoggle" data-id="${id}" aria-label="${p.enabled?'Disable':'Enable'} package">${p.enabled?'Enabled':'Disabled'}</button><button type="button" class="pl-b ghost sm dng" data-a="pkgdel" data-id="${id}">Delete</button></span></div></li>`};
const mcard=(m,open,cols=[])=>{
  const long=isLong(m),ex=long&&open,id=esc(m.id),cn=cols.find(c=>c.id===m.collectionId);
  return `<li class="pl-r pl-m${m.pinned?' is-pinned':''}" data-id="${id}">
  <div class="pl-meta"><span class="pl-chip sk">${esc(m.skill)}</span><span class="pl-chip kd">${esc(KIND_LABEL[m.kind]||m.kind)}</span>${cn?`<span class="pl-chip cl"${BN.test(cn.name)?' lang="bn"':''}>${esc(cn.name)}</span>`:''}${m.pinned?'<span class="pl-chip pin">Pinned</span>':''}</div>
  <h3 class="pl-ti"${BN.test(m.title)?' lang="bn"':''}>${esc(m.title)}</h3>
  <div class="pl-tx${ex?' open':''}" id="pl-tx-${id}"><p class="pl-ct"${BN.test(m.content)?' lang="bn"':''}>${esc(m.content)}</p>${m.bengaliNote?`<p class="pl-bnn" lang="bn">${esc(m.bengaliNote)}</p>`:''}</div>
  ${long?`<button type="button" class="pl-more" data-a="toggle" data-id="${id}" aria-expanded="${ex}" aria-controls="pl-tx-${id}">${ex?'Show less':'Show more'}</button>`:''}
  ${m.tags.length?`<ul class="pl-tags" aria-label="Tags">${m.tags.map(t=>`<li>#${esc(t)}</li>`).join('')}</ul>`:''}
  <div class="pl-foot"><time datetime="${esc(m.updatedAt)}">Updated ${esc(when(m.updatedAt))}</time>
    <span class="pl-ra">${cols.length?`<select class="pl-mv" data-a="move" data-id="${id}" aria-label="Move to collection"><option value="">Unassigned</option>${cols.map(c=>`<option value="${esc(c.id)}"${c.id===m.collectionId?' selected':''}>${esc(c.name)}</option>`).join('')}</select>`:''}<button type="button" class="pl-b ghost sm" data-a="pin" data-id="${id}" aria-pressed="${m.pinned}">${m.pinned?'Unpin':'Pin'}</button><button type="button" class="pl-b ghost sm" data-a="edit" data-id="${id}">Edit</button><button type="button" class="pl-b ghost sm dng" data-a="delete" data-id="${id}">Delete</button></span></div></li>`;
};
const EMPTY={
  materials:{h:'No materials yet',p:'Save notes, excerpts and speaking cue cards for your IELTS preparation, so everything is in one place.',bn:'আপনার নোট, এক্সার্প্ট ও স্পিকিং কিউ কার্ড এখানে জমা রাখুন।',a:'add',l:'+ Add Material'},
  packages:{h:'No test packages yet',p:'Import a JSON test package to keep your own question sets here. Imported packages are stored as text and are never run or scored.',bn:'নিজের প্রশ্নের সেট রাখতে JSON টেস্ট প্যাকেজ ইম্পোর্ট করুন।',a:'import',l:'Import Package'}};
const emptyHtml=t=>{const e=EMPTY[t];return `<div class="pl-empty"><h2>${e.h}</h2><p>${e.p}</p><p class="bn" lang="bn">${e.bn}</p><button type="button" class="pl-b pri" data-a="${e.a}">${e.l}</button></div>`};

const opts=(a,sel,lab=x=>x)=>a.map(v=>`<option value="${esc(v)}"${v===sel?' selected':''}>${esc(lab(v))}</option>`).join('');
const FIELD=(id,label,ctl,extra='')=>`<div class="pl-f"><label for="plf-${id}">${label}</label>${ctl}${extra}<span class="pl-err" id="plf-${id}-e" role="alert" hidden></span></div>`;
const formHtml=()=>`<dialog class="vmodal pl-dlg" id="pl-form-dlg" aria-labelledby="pl-form-h"><form class="vform" id="pl-form" novalidate>
  <div class="vm-h"><h2 id="pl-form-h">Add Material</h2><button type="button" class="vm-x" data-a="cancel" aria-label="Close">\u2715</button></div>
  <div class="vm-b">
    <div class="two">${FIELD('kind','Type',`<select id="plf-kind" name="kind">${opts(KINDS,'note',k=>KIND_LABEL[k])}</select>`)}${FIELD('skill','Skill',`<select id="plf-skill" name="skill">${opts(SKILLS,'General')}</select>`)}</div>
    ${FIELD('title','Title',`<input id="plf-title" name="title" type="text" autocomplete="off" required aria-describedby="plf-title-e">`)}
    ${FIELD('content','Content',`<textarea id="plf-content" name="content" rows="7" required aria-describedby="plf-content-e"></textarea>`)}
    ${FIELD('bengaliNote','Bengali note <small>(optional)</small>',`<textarea id="plf-bengaliNote" name="bengaliNote" rows="3" lang="bn" aria-describedby="plf-bengaliNote-e"></textarea>`)}
    ${FIELD('tags','Tags <small>(optional, separated by commas)</small>',`<input id="plf-tags" name="tags" type="text" autocomplete="off" aria-describedby="plf-tags-e">`)}
    <div class="pl-f" id="plf-col-w" hidden><label for="plf-collectionId">Collection <small>(optional)</small></label><select id="plf-collectionId" name="collectionId"></select><span class="pl-err" id="plf-collectionId-e" role="alert" hidden></span></div>
    <label class="pl-ck"><input id="plf-pinned" name="pinned" type="checkbox"> Pin to the top</label>
  </div>
  <div class="vm-f"><span class="pl-ferr" id="pl-form-err" role="alert" hidden></span><button type="button" class="pl-b ghost" data-a="cancel">Cancel</button><button type="submit" class="pl-b pri" id="pl-save">Save</button></div></form></dialog>
  <dialog class="vmodal pl-dlg pl-cf" id="pl-del-dlg" aria-labelledby="pl-del-h"><div class="vform"><div class="vm-h"><h2 id="pl-del-h">Delete this material?</h2></div>
  <div class="vm-b"><p class="pl-dt" id="pl-del-t"></p><p class="mute">This cannot be undone.</p></div>
  <div class="vm-f"><button type="button" class="pl-b ghost" data-a="del-no" id="pl-del-no">Keep it</button><button type="button" class="pl-b dngb" data-a="del-yes">Delete</button></div></div></dialog>
  <dialog class="vmodal pl-dlg" id="pl-imp-dlg" aria-labelledby="pl-imp-h"><form class="vform" id="pl-imp-form" novalidate>
  <div class="vm-h"><h2 id="pl-imp-h">Import Package</h2><button type="button" class="vm-x" data-a="impcancel" aria-label="Close">\u2715</button></div>
  <div class="vm-b"><p class="mute">Choose a .json file or paste JSON. It is checked and stored as text only: it is never run or scored.</p>
    <div class="pl-f"><label for="pli-file">JSON file</label><input id="pli-file" type="file" accept=".json,application/json"></div>
    <div class="pl-f"><label for="pli-text">Or paste JSON</label><textarea id="pli-text" rows="9" spellcheck="false" autocomplete="off" autocapitalize="off" aria-describedby="pli-err"></textarea></div>
    <div class="pl-errbox" id="pli-err" role="alert" hidden></div>
    <details class="pl-fmt"><summary>Expected format</summary><pre>{
  "schema": 1,
  "name": "My Reading Set",
  "version": "1.0",
  "items": [
    { "id": "q1", "prompt": "What is the main idea?",
      "type": "multiple-choice", "options": ["A", "B", "C"], "answer": "B" }
  ]
}</pre><p class="mute">Required: schema (1), name, version, and items (each with a unique id and a prompt). Optional per item: type, options, answer, explanation. Up to 1,000,000 characters and 2,000 items; 20 packages in total.</p></details></div>
  <div class="vm-f"><button type="button" class="pl-b ghost" data-a="impcancel">Cancel</button><button type="submit" class="pl-b pri">Import</button></div></form></dialog>
  <dialog class="vmodal pl-dlg" id="pl-prev-dlg" aria-labelledby="pl-prev-h"><div class="vform">
  <div class="vm-h"><h2 id="pl-prev-h">Package preview</h2><button type="button" class="vm-x" data-a="prevclose" aria-label="Close">\u2715</button></div>
  <div class="vm-b" id="pl-prev-b"></div>
  <div class="vm-f"><button type="button" class="pl-b ghost" data-a="pkgcopy" id="pl-prev-copy">Copy JSON</button><button type="button" class="pl-b ghost" data-a="pkgexport" id="pl-prev-exp">Export JSON</button><button type="button" class="pl-b pri" data-a="prevclose" id="pl-prev-x">Close</button></div></div></dialog>
  <dialog class="vmodal pl-dlg pl-cf" id="pl-pdel-dlg" aria-labelledby="pl-pdel-h"><div class="vform"><div class="vm-h"><h2 id="pl-pdel-h">Delete this package?</h2></div>
  <div class="vm-b"><p class="pl-dt" id="pl-pdel-t"></p><p class="mute">The imported text is removed from this device. This cannot be undone.</p></div>
  <div class="vm-f"><button type="button" class="pl-b ghost" data-a="pdel-no" id="pl-pdel-no">Keep it</button><button type="button" class="pl-b dngb" data-a="pdel-yes">Delete package</button></div></div></dialog>
  <dialog class="vmodal pl-dlg pl-cf" id="pl-col-dlg" aria-labelledby="pl-col-h"><form class="vform" id="pl-col-form" novalidate>
  <div class="vm-h"><h2 id="pl-col-h">New collection</h2><button type="button" class="vm-x" data-a="colcancel" aria-label="Close">\u2715</button></div>
  <div class="vm-b"><div class="pl-f"><label for="plc-name">Name</label><input id="plc-name" name="name" type="text" autocomplete="off" required aria-describedby="plc-name-e"><span class="pl-err" id="plc-name-e" role="alert" hidden></span></div></div>
  <div class="vm-f"><span class="pl-ferr" id="plc-err" role="alert" hidden></span><button type="button" class="pl-b ghost" data-a="colcancel">Cancel</button><button type="submit" class="pl-b pri">Save</button></div></form></dialog>
  <dialog class="vmodal pl-dlg pl-cf" id="pl-cdel-dlg" aria-labelledby="pl-cdel-h"><div class="vform"><div class="vm-h"><h2 id="pl-cdel-h">Delete this collection?</h2></div>
  <div class="vm-b"><p class="pl-dt" id="pl-cdel-t"></p><p class="mute" id="pl-cdel-s"></p></div>
  <div class="vm-f"><button type="button" class="pl-b ghost" data-a="cdel-no" id="pl-cdel-no">Keep it</button><button type="button" class="pl-b dngb" data-a="cdel-yes">Delete collection</button></div></div></dialog>`;

export async function personalLibraryPage(el,{toast=()=>{}}={}){
  el.innerHTML=`<div class="pl">
  <header class="pl-h"><span class="ib" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${SHELF}"/></svg></span>
    <div class="pl-t"><h1>Personal Library</h1><p>Your saved materials and test packages, kept in one place on this device.</p><p class="bn" lang="bn">আপনার সংরক্ষিত স্টাডি ম্যাটেরিয়াল ও টেস্ট প্যাকেজ এক জায়গায়।</p></div>
    <div class="pl-act"><button type="button" class="pl-b pri" data-a="add">+ Add Material</button><button type="button" class="pl-b ghost" data-a="import">Import Package</button></div></header>
  <section class="card pl-ov" aria-label="Library overview" aria-live="polite"></section>
  <div class="pl-tabs" role="tablist" aria-label="Library sections"><button type="button" role="tab" id="pl-tab-materials" class="pl-tab" data-tab="materials" aria-controls="pl-panel" aria-selected="true">Materials <span class="pl-n" data-n="materials">0</span></button><button type="button" role="tab" id="pl-tab-packages" class="pl-tab" data-tab="packages" aria-controls="pl-panel" aria-selected="false" tabindex="-1">Test Packages <span class="pl-n" data-n="packages">0</span></button></div>
  <section class="card pl-body" id="pl-panel" role="tabpanel" aria-labelledby="pl-tab-materials"></section></div>`;
  const root=el.querySelector('.pl'),ov=root.querySelector('.pl-ov'),panel=root.querySelector('#pl-panel');
  let tab='materials';const expanded=new Set(),F={q:'',skill:'',pinned:false,col:'',sort:'pinned'};
  root.insertAdjacentHTML('beforeend',formHtml());
  const fd=root.querySelector('#pl-form-dlg'),form=root.querySelector('#pl-form'),dd=root.querySelector('#pl-del-dlg');
  let editing=null,delId=null,opener=null,colEditing=null,cdelId=null,pdelId=null,loaded=null;
  const stCache=new Map(),statusOf=p=>{const k=p.id+'|'+p.updatedAt+'|'+p.rawJson.length;let r=stCache.get(k);if(!r){r=inspectPackage(p.rawJson);if(stCache.size>60)stCache.clear();stCache.set(k,r)}return r};
  let prevId=null;
  const idlg=root.querySelector('#pl-imp-dlg'),iform=root.querySelector('#pl-imp-form'),pdd=root.querySelector('#pl-pdel-dlg');
  const cd=root.querySelector('#pl-col-dlg'),cform=root.querySelector('#pl-col-form'),cdd=root.querySelector('#pl-cdel-dlg');
  const SORT_L={pinned:'Pinned first',updated:'Recently updated',added:'Recently added',title:'Title A\u2013Z'};
  const toolsHtml=()=>`<h2>Materials</h2><div class="pl-tools">
    <div id="pl-cols" class="pl-cols" aria-label="Collections"></div>
    <div id="pl-filters"><div class="pl-search"><label class="pl-sr" for="pl-q">Search materials</label><input id="pl-q" type="search" placeholder="Search title, content, Bengali note or tags" autocomplete="off" enterkeyhint="search"><button type="button" class="pl-clr" data-a="clearq" aria-label="Clear search" hidden>\u2715</button></div>
    <div class="pl-pills" role="group" aria-label="Filter by skill">${['',...SKILLS].map(k=>`<button type="button" class="pl-pill" data-a="skill" data-v="${esc(k)}" aria-pressed="false">${k||'All skills'}</button>`).join('')}</div>
    <div class="pl-row2"><button type="button" class="pl-tg" data-a="pinonly" aria-pressed="false">Pinned Only</button><label class="pl-sort">Sort <select id="pl-sort">${Object.entries(SORT_L).map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label><button type="button" class="pl-b ghost sm" data-a="reset" id="pl-reset" hidden>Reset Filters</button></div></div></div>
    <p class="pl-sum" id="pl-sum" role="status" aria-live="polite"></p><div id="pl-list"></div>`;
  const colsHtml=(lib,cnt)=>{
    const cur=lib.collections.find(c=>c.id===F.col);
    const chip=(v,l,n)=>`<button type="button" class="pl-chipb" data-a="col" data-v="${esc(v)}" aria-pressed="${F.col===v}">${l}<span class="pl-n">${n}</span></button>`;
    return `<span class="pl-cl" id="pl-cl-l">Collections</span><div class="pl-chips" role="group" aria-labelledby="pl-cl-l">${chip('','All',cnt.all)}${chip(UNASSIGNED,'Unassigned',cnt.unassigned)}${library.collections().map(c=>chip(c.id,`<span${BN.test(c.name)?' lang="bn"':''}>${esc(c.name)}</span>`,cnt.byId[c.id])).join('')}<button type="button" class="pl-b ghost sm" data-a="newcol">+ New collection</button>${cur?`<button type="button" class="pl-b ghost sm" data-a="rencol">Rename</button><button type="button" class="pl-b ghost sm dng" data-a="delcol">Delete collection</button>`:''}</div>`;
  };
  // Update the toolbar and the list without rebuilding the search box, so typing (including Bengali input composition) is never interrupted.
  const view=lib=>{
    if(F.col&&F.col!==UNASSIGNED&&!lib.collections.some(c=>c.id===F.col))F.col='';
    const cnt=collectionCounts(lib),act=filtersActive(F)||F.sort!=='pinned',has=lib.materials.length>0;
    root.querySelector('#pl-cols').innerHTML=colsHtml(lib,cnt);
    root.querySelector('#pl-filters').hidden=!has;
    root.querySelectorAll('.pl-pill').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===F.skill)));
    root.querySelector('[data-a=pinonly]').setAttribute('aria-pressed',String(F.pinned));
    root.querySelector('#pl-sort').value=F.sort;root.querySelector('#pl-reset').hidden=!act;root.querySelector('.pl-clr').hidden=!F.q;
    const rows=filterMaterials(lib.materials,F),cols=library.collections(),list=root.querySelector('#pl-list'),sum=root.querySelector('#pl-sum');
    if(!has){sum.textContent='';list.innerHTML=emptyHtml('materials');return}
    sum.textContent=filtersActive(F)?`Showing ${rows.length} of ${has?lib.materials.length:0} material${lib.materials.length===1?'':'s'}`:`${lib.materials.length} material${lib.materials.length===1?'':'s'}`;
    if(!rows.length){
      const emptyCol=F.col&&F.col!==UNASSIGNED&&!norm1(F.q)&&!F.skill&&!F.pinned;
      list.innerHTML=`<div class="pl-empty"><h2>${emptyCol?'This collection is empty':'No materials match'}</h2><p>${emptyCol?'Use the collection menu on a material card, or Edit it, to place it here.':'Try different words or remove a filter.'}</p><button type="button" class="pl-b pri" data-a="reset">Reset Filters</button></div>`;return;
    }
    list.innerHTML=`<ol class="pl-l">${rows.map(x=>mcard(x,expanded.has(x.id),cols)).join('')}</ol>`;
  };
  const norm1=v=>String(v||'').trim();
  const paint=()=>{
    const lib=library.load(),s=library.stats(lib);
    ov.innerHTML=statsHtml(s);
    root.querySelectorAll('[data-n]').forEach(n=>{n.textContent=s[n.dataset.n]});
    root.querySelectorAll('[role=tab]').forEach(b=>{const on=b.dataset.tab===tab;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1});
    panel.setAttribute('aria-labelledby','pl-tab-'+tab);
    if(tab==='materials'){
      if(panel.dataset.v!=='m'){panel.innerHTML=toolsHtml();panel.dataset.v='m';root.querySelector('#pl-q').value=F.q}
      view(lib);return;
    }
    panel.dataset.v='p';const rows=library.packages();
    panel.innerHTML=rows.length
      ?`<h2>Test Packages</h2><p class="mute pl-sep">${SEP}</p><ol class="pl-l">${rows.map(x=>pcard(x,statusOf(x).status)).join('')}</ol>`
      :emptyHtml('packages');
  };
  // Create the storage key on first visit and repair it when damaged. If this browser blocks storage the page still opens, empty, with a notice.
  const st=library.ensure();
  if(!st.ok)root.insertAdjacentHTML('afterbegin','<div class="notice" role="alert"><strong>Storage is unavailable.</strong> The library cannot be saved in this browser. Private browsing modes often block it.</div>');
  else if(st.state==='damaged')toast('Your saved library could not be read, so a new empty one was started. The old text was kept.','warn');
  else if(st.state==='newer')root.insertAdjacentHTML('afterbegin','<div class="notice" role="alert"><strong>This library was saved by a newer version of the app.</strong> It is shown read-only here so nothing is lost.</div>');
  paint();
  const $f=n=>form.elements[n],errEl=n=>root.querySelector('#plf-'+n+'-e');
  const clearErrs=()=>{form.querySelectorAll('.pl-err').forEach(e=>{e.hidden=true;e.textContent=''});form.querySelectorAll('[aria-invalid]').forEach(e=>e.removeAttribute('aria-invalid'));const g=root.querySelector('#pl-form-err');g.hidden=true;g.textContent=''};
  const showErrs=errs=>{
    let first=null;
    for(const [n,m] of Object.entries(errs)){const e=errEl(n),c=$f(n);if(e){e.textContent=m;e.hidden=false}if(c){c.setAttribute('aria-invalid','true');first=first||c}}
    if(first)first.focus();
  };
  const fill=m=>{
    clearErrs();
    const cols=library.collections(),sel=$f('collectionId');
    sel.innerHTML='<option value="">None</option>'+cols.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
    root.querySelector('#plf-col-w').hidden=!cols.length;
    $f('kind').value=m?m.kind:'note';$f('skill').value=m?m.skill:'General';$f('title').value=m?m.title:'';$f('content').value=m?m.content:'';
    $f('bengaliNote').value=m?m.bengaliNote:'';$f('tags').value=m?m.tags.join(', '):'';$f('pinned').checked=!!(m&&m.pinned);
    const want=m?m.collectionId:F.col;sel.value=cols.some(c=>c.id===want)?want:'';
  };
  const openForm=(id,from)=>{
    const m=id?library.materials().find(x=>x.id===id):null;
    if(id&&!m){toast('This material no longer exists.','warn');return}
    editing=m?m.id:null;opener=from||null;
    root.querySelector('#pl-form-h').textContent=m?'Edit Material':'Add Material';fill(m);
    if(!fd.open)fd.showModal();$f('title').focus();
  };
  const closeForm=()=>{if(fd.open)fd.close();editing=null;if(opener&&opener.isConnected)opener.focus();opener=null};
  form.addEventListener('submit',e=>{
    e.preventDefault();clearErrs();
    // Read exactly what is in the form; on any error the dialog stays open and nothing is cleared.
    const input={kind:$f('kind').value,skill:$f('skill').value,title:$f('title').value,content:$f('content').value,bengaliNote:$f('bengaliNote').value,tags:$f('tags').value,pinned:$f('pinned').checked,collectionId:root.querySelector('#plf-col-w').hidden?'':$f('collectionId').value};
    const r=editing?library.update(editing,input):library.add('material',input);
    if(r.ok){const wasEdit=!!editing;closeForm();toast(wasEdit?'Material updated.':'Material added.');return}
    if(r.errors){showErrs(r.errors);return}
    const g=root.querySelector('#pl-form-err');g.textContent=r.message||'Could not save.';g.hidden=false;
    if(r.code==='not-found')toast(r.message,'warn');
  });
  fd.addEventListener('cancel',e=>{e.preventDefault();closeForm()});
  const askDelete=(id,from)=>{
    const m=library.materials().find(x=>x.id===id);if(!m){toast('This material no longer exists.','warn');return}
    delId=id;opener=from||null;root.querySelector('#pl-del-t').textContent='\u201C'+m.title+'\u201D will be removed from your library.';
    dd.showModal();root.querySelector('#pl-del-no').focus();
  };
  const closeDel=()=>{if(dd.open)dd.close();delId=null};
  dd.addEventListener('cancel',e=>{e.preventDefault();closeDel()});
  // ---- Collections: create / rename dialog, confirmed delete ----
  const colErr=m=>{const e=root.querySelector('#plc-name-e'),i=cform.elements.name;e.textContent=m||'';e.hidden=!m;if(m)i.setAttribute('aria-invalid','true');else i.removeAttribute('aria-invalid');const g=root.querySelector('#plc-err');g.hidden=true;g.textContent=''};
  const openCol=(id,from)=>{
    const c=id?library.collections().find(x=>x.id===id):null;if(id&&!c){toast('This collection no longer exists.','warn');return}
    colEditing=c?c.id:null;opener=from||null;colErr('');root.querySelector('#pl-col-h').textContent=c?'Rename collection':'New collection';
    cform.elements.name.value=c?c.name:'';if(!cd.open)cd.showModal();cform.elements.name.focus();
  };
  const closeCol=()=>{if(cd.open)cd.close();colEditing=null;if(opener&&opener.isConnected)opener.focus();opener=null};
  cform.addEventListener('submit',e=>{
    e.preventDefault();colErr('');
    const name=cform.elements.name.value,r=colEditing?library.renameCollection(colEditing,name):library.addCollection(name);
    if(r.ok){const was=!!colEditing;if(!was)F.col=r.item.id;opener=null;closeCol();toast(was?'Collection renamed.':'Collection created.');view(library.load());return}
    if(r.errors){colErr(r.errors.name);cform.elements.name.focus();return}
    const g=root.querySelector('#plc-err');g.textContent=r.message||'Could not save.';g.hidden=false;
  });
  cd.addEventListener('cancel',e=>{e.preventDefault();closeCol()});
  const askDelCol=(id,from)=>{
    const lib=library.load(),c=lib.collections.find(x=>x.id===id);if(!c){toast('This collection no longer exists.','warn');return}
    const n=collectionCounts(lib).byId[id]||0;cdelId=id;opener=from||null;
    root.querySelector('#pl-cdel-t').textContent='\u201C'+c.name+'\u201D will be deleted.';
    root.querySelector('#pl-cdel-s').textContent=n?`Its ${n} material${n===1?'':'s'} will NOT be deleted. They move to Unassigned.`:'It has no materials.';
    cdd.showModal();root.querySelector('#pl-cdel-no').focus();
  };
  const closeCdel=()=>{if(cdd.open)cdd.close();cdelId=null};
  cdd.addEventListener('cancel',e=>{e.preventDefault();closeCdel()});
  // ---- Package import: file or pasted JSON; validation is in the core (parsePackage). On any error the dialog stays open and the text is kept. ----
  const impText=()=>iform.querySelector('#pli-text'),impFile=()=>iform.querySelector('#pli-file');
  const impErr=list=>{const b=root.querySelector('#pli-err'),t=impText();if(!list||!list.length){b.hidden=true;b.textContent='';t.removeAttribute('aria-invalid');return}
    b.innerHTML='<strong>This package cannot be imported.</strong><ul>'+list.map(m=>`<li>${esc(m)}</li>`).join('')+'</ul>';b.hidden=false;t.setAttribute('aria-invalid','true')};
  const openImport=from=>{opener=from||null;loaded=null;impText().value='';impFile().value='';impErr(null);if(!idlg.open)idlg.showModal();impFile().focus()};
  const closeImport=()=>{if(idlg.open)idlg.close();if(opener&&opener.isConnected)opener.focus();opener=null;loaded=null};
  idlg.addEventListener('cancel',e=>{e.preventDefault();closeImport()});
  impFile().addEventListener('change',()=>{
    const f=impFile().files&&impFile().files[0];impErr(null);if(!f)return;
    if(!/\.json$/i.test(f.name)&&!/json/i.test(f.type)){impErr(['Choose a .json file.']);impFile().value='';return}
    if(f.size>MAX_RAW*3){impErr(['This file is too large. The maximum is about 1 MB.']);impFile().value='';return}
    const rd=new FileReader();
    rd.onerror=()=>impErr(['The file could not be read. Try again, or paste the JSON instead.']);
    rd.onload=()=>{const t=String(rd.result||'');impText().value=t;loaded={name:f.name,text:t}};
    rd.readAsText(f);
  });
  iform.addEventListener('submit',e=>{
    e.preventDefault();impErr(null);
    const text=impText().value,src=loaded&&loaded.text===text?'file: '+loaded.name:'';
    const r=library.importPackage(text,src);
    if(r.ok){closeImport();tab='packages';paint();toast('Imported \u201C'+r.item.name+'\u201D ('+r.item.itemCount+' item'+(r.item.itemCount===1?'':'s')+').');return}
    impErr(r.errors||[r.message||'Could not import.']);
  });
  const askDelPkg=(id,from)=>{
    const p=library.packages().find(x=>x.id===id);if(!p){toast('This package no longer exists.','warn');return}
    pdelId=id;opener=from||null;root.querySelector('#pl-pdel-t').textContent='\u201C'+p.name+'\u201D ('+p.itemCount+' item'+(p.itemCount===1?'':'s')+') will be deleted.';
    pdd.showModal();root.querySelector('#pl-pdel-no').focus();
  };
  const closePdel=()=>{if(pdd.open)pdd.close();pdelId=null};
  pdd.addEventListener('cancel',e=>{e.preventDefault();closePdel()});
  // ---- Preview and export. Everything shown comes from inspectPackage() and is escaped text; nothing in the package is executed or scored. ----
  const pvd=root.querySelector('#pl-prev-dlg');
  const kv=(k,v)=>v===''||v==null?'':`<div><dt>${k}</dt><dd>${v}</dd></div>`;
  const previewHtml=(p,r)=>{
    const sm=r.summary,msg={compatible:'This package matches schema 1. It can be kept, enabled and exported.',unsupported:'The structure is readable, but this version of the app does not support its format. It is kept as stored text only and can still be exported.',invalid:'The stored JSON does not pass validation, so it cannot be summarised. Export still gives you the stored text.'}[r.status];
    return `<p class="pl-pvs">${badge(r.status)}</p><p>${msg}</p>
    ${r.errors.length?`<div class="pl-errbox" role="note"><ul>${r.errors.map(m=>`<li>${esc(m)}</li>`).join('')}</ul></div>`:''}
    <p class="mute pl-sep">${SEP} The preview shows text only; nothing in the package is executed.</p>
    <dl class="pl-kv">${kv('Name',esc(sm?sm.name:p.name))}${kv('Version',esc(sm?sm.version:p.version))}${sm?kv('Schema',esc(String(sm.schema))):''}${sm?kv('Module',esc(sm.module)):''}${sm?kv('Description',esc(sm.description)):''}${kv('Items',String(sm?sm.itemCount:p.itemCount))}${kv('Source',esc(srcLabel(p)))}${kv('Imported',esc(when(p.createdAt)))}${kv('Status',p.enabled?'Enabled':'Disabled')}${kv('Size',p.rawJson.length.toLocaleString()+' characters')}</dl>
    ${sm?`<h3 class="pl-ph">Structure</h3><p class="pl-st">${sm.types.map(([t,n])=>`<span class="pl-chip">${esc(t)} \u00D7 ${n}</span>`).join(' ')}</p><p class="mute">${sm.withOptions} with options \u00B7 ${sm.withAnswer} with an answer field (stored only, never used to score) \u00B7 ${sm.withExplanation} with an explanation</p>
    <h3 class="pl-ph">Items${sm.more?` (first ${sm.items.length} of ${sm.itemCount})`:''}</h3><ol class="pl-pvl">${sm.items.map(i=>`<li><code>${esc(i.id)}</code>${i.type?` <span class="pl-chip">${esc(i.type)}</span>`:''} <span${BN.test(i.prompt)?' lang="bn"':''}>${esc(i.prompt)}</span></li>`).join('')}</ol>${sm.more?`<p class="mute">\u2026and ${sm.more} more.</p>`:''}`:''}
    <p class="mute pl-sep">Exported JSON is the stored text exactly as imported, so it can be imported again. To re-import it on this device, delete this package first (same name and version counts as a duplicate).</p>`;
  };
  const openPreview=(id,from)=>{
    const p=library.packages().find(x=>x.id===id);if(!p){toast('This package no longer exists.','warn');return}
    prevId=id;opener=from||null;const r=statusOf(p);
    root.querySelector('#pl-prev-h').textContent='Package preview';
    root.querySelector('#pl-prev-b').innerHTML=previewHtml(p,r);
    for(const n of ['#pl-prev-exp','#pl-prev-copy']){const b=root.querySelector(n);b.dataset.id=id;b.disabled=!p.rawJson}
    if(!pvd.open)pvd.showModal();root.querySelector('#pl-prev-x').focus();
  };
  const closePreview=()=>{if(pvd.open)pvd.close();prevId=null;if(opener&&opener.isConnected)opener.focus();opener=null};
  pvd.addEventListener('cancel',e=>{e.preventDefault();closePreview()});
  const exportPkg=id=>{
    const p=library.packages().find(x=>x.id===id);if(!p||!p.rawJson){toast('There is nothing to export for this package.','warn');return}
    try{
      const name=exportFileName(p),a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([p.rawJson],{type:'application/json;charset=utf-8'}));a.download=name;a.rel='noopener';document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),1e4);toast('Exported '+name+'.');
    }catch{toast('Export is not available here. Use Copy JSON in the preview instead.','warn')}
  };
  const copyPkg=async id=>{
    const p=library.packages().find(x=>x.id===id);if(!p||!p.rawJson){toast('There is nothing to copy for this package.','warn');return}
    try{await navigator.clipboard.writeText(p.rawJson);toast('JSON copied.')}catch{toast('Copy is not available here.','warn')}
  };
  // ---- Live search, sort, move ----
  root.addEventListener('input',e=>{if(e.target.id==='pl-q'){F.q=e.target.value;view(library.load())}});
  root.addEventListener('change',e=>{
    const t=e.target;
    if(t.id==='pl-sort'){F.sort=t.value;view(library.load())}
    else if(t.dataset&&t.dataset.a==='move'){const r=library.moveMaterial(t.dataset.id,t.value);if(r.ok){const c=library.collections().find(x=>x.id===t.value);toast(c?'Moved to \u201C'+c.name+'\u201D.':'Moved to Unassigned.')}else{toast(r.message,'warn');view(library.load())}}
  });
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||!root.contains(b))return;
    if(b.dataset.tab){tab=b.dataset.tab;paint();return}
    const a=b.dataset.a,id=b.dataset.id;
    if(a==='add')openForm(null,b);
    else if(a==='import')openImport(b);
    else if(a==='impcancel')closeImport();
    else if(a==='pkgtoggle'){const p=library.packages().find(x=>x.id===id);if(!p){toast('This package no longer exists.','warn');return}const r=library.setPackageEnabled(id,!p.enabled);if(!r.ok)toast(r.message,'warn');else{const nb=[...root.querySelectorAll('[data-a=pkgtoggle]')].find(x=>x.dataset.id===id);if(nb)nb.focus()}}
    else if(a==='pkgdel')askDelPkg(id,b);
    else if(a==='pkgprev')openPreview(id,b);
    else if(a==='prevclose')closePreview();
    else if(a==='pkgexport')exportPkg(id);
    else if(a==='pkgcopy')copyPkg(id);
    else if(a==='pdel-no')closePdel();
    else if(a==='pdel-yes'){const did=pdelId,r=library.removePackage(did);closePdel();if(r.ok){toast('Package deleted.');const h=root.querySelector('#pl-panel');h.tabIndex=-1;h.focus()}else toast(r.message,'warn')}
    else if(a==='cancel')closeForm();
    else if(a==='edit')openForm(id,b);
    else if(a==='pin'){const m=library.materials().find(x=>x.id===id);if(!m){toast('This material no longer exists.','warn');return}const r=library.setPinned(id,!m.pinned);if(!r.ok)toast(r.message,'warn');else{const nb=[...root.querySelectorAll('[data-a=pin]')].find(x=>x.dataset.id===id);if(nb)nb.focus()}}
    else if(a==='toggle'){if(expanded.has(id))expanded.delete(id);else expanded.add(id);paint();const nb=[...root.querySelectorAll('[data-a=toggle]')].find(x=>x.dataset.id===id);if(nb)nb.focus()}
    else if(a==='delete')askDelete(id,b);
    else if(a==='del-no')closeDel();
    else if(a==='skill'){F.skill=b.dataset.v;view(library.load())}
    else if(a==='pinonly'){F.pinned=!F.pinned;view(library.load())}
    else if(a==='clearq'){F.q='';root.querySelector('#pl-q').value='';view(library.load());root.querySelector('#pl-q').focus()}
    else if(a==='reset'){F.q='';F.skill='';F.pinned=false;F.col='';F.sort='pinned';root.querySelector('#pl-q').value='';view(library.load());root.querySelector('#pl-q').focus()}
    else if(a==='col'){F.col=b.dataset.v;view(library.load());const nb=[...root.querySelectorAll('[data-a=col]')].find(x=>x.dataset.v===F.col);if(nb)nb.focus()}
    else if(a==='newcol')openCol(null,b);
    else if(a==='rencol')openCol(F.col,b);
    else if(a==='colcancel')closeCol();
    else if(a==='delcol')askDelCol(F.col,b);
    else if(a==='cdel-no')closeCdel();
    else if(a==='cdel-yes'){const cid=cdelId,r=library.removeCollection(cid);closeCdel();if(r.ok){if(F.col===cid)F.col='';toast(r.moved?`Collection deleted. ${r.moved} material${r.moved===1?'':'s'} moved to Unassigned.`:'Collection deleted.');view(library.load())}else toast(r.message,'warn')}
    else if(a==='del-yes'){const did=delId,r=library.remove(did);closeDel();if(r.ok){expanded.delete(did);toast('Material deleted.');const h=root.querySelector('#pl-panel');h.tabIndex=-1;h.focus()}else toast(r.message,'warn')}
  });
  root.querySelector('.pl-tabs').addEventListener('keydown',e=>{
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'&&e.key!=='Home'&&e.key!=='End')return;
    e.preventDefault();const k=['materials','packages'];tab=e.key==='Home'?k[0]:e.key==='End'?k[1]:k[(k.indexOf(tab)+(e.key==='ArrowRight'?1:-1)+k.length)%k.length];
    paint();root.querySelector('#pl-tab-'+tab).focus();
  });
  // Stats follow the stored data: same-tab writes (event) and writes from another tab (storage).
  const onChange=()=>{if(root.isConnected)paint()},onStorage=e=>{if(e.key===KEY||e.key===null)onChange()};
  addEventListener(LIBRARY_EVENT,onChange);addEventListener('storage',onStorage);
  addEventListener('hashchange',()=>{removeEventListener(LIBRARY_EVENT,onChange);removeEventListener('storage',onStorage)},{once:true});
}
