// Mock Examinations and Test History screens. Read-only: they only display what app.js passes in.
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const day=d=>new Date(String(d).slice(0,10)+'T00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const cap=s=>String(s).charAt(0).toUpperCase()+String(s).slice(1);
const MINUTES={listening:30,reading:60,writing:60,speaking:14};
const RULES=[['Set up','A quiet place, headphones and a working microphone.'],['No help','Take the modules in order, without notes or dictionaries.'],['One listen','Listening recordings are heard once.'],['Writing weight','Task 2 counts twice as much as Task 1.'],['Your score','An estimate from this app, not an official IELTS result.']];

export function mocksPage(el,{plan,tests,icon}){
  const open=tests.length>0;
  el.innerHTML=`<div class="xp">
  <header class="xp-hero"><div><h1>Full IELTS Academic Mock Test</h1><p>One complete examination covering all four modules, about 2 hours 45 minutes.</p>
    <span class="xp-status${open?' ok':''}">${open?`${tests.length} test${tests.length>1?'s':''} available`:'Full mock not available yet'}</span></div>
    <a class="xp-btn" href="#history">View Test History</a></header>
  <section class="xp-panel"><h2>Sequence and timing</h2>
    <div class="xp-bar" aria-hidden="true">${plan.map(([k])=>`<i class="${k}" style="flex:${MINUTES[k]}"></i>`).join('')}</div>
    <ol class="xp-steps">${plan.map(([k,l,t],n)=>`<li class="${k}"><span class="xp-ic">${icon(k)}</span><small>Part ${n+1}</small><b>${l}</b><span>${t}</span><a href="#${k}">Practise ${l}</a></li>`).join('')}</ol></section>
  <div class="xp-two"><section class="xp-panel"><h2>Before you start</h2><dl class="xp-rules">${RULES.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></section>
  <section class="xp-panel"><h2>Available tests</h2>${open?`<ul>${tests.map(m=>`<li>${esc(m.title)}</li>`).join('')}</ul>`:`<p>No complete mock test is installed yet, so an examination cannot be started. Use the module practice above in the meantime.</p><p class="mute">Still needed:</p><ul class="xp-need"><li>Listening recordings with matching questions and answer keys</li><li>Three Reading passages</li><li>Writing Task 1 and 2 prompts</li><li>A Speaking set</li><li>The examination screens</li></ul>`}</section></div></div>`;
}

export function historyView(el,{tests,parts,testTag,icon}){
  const got=parts.reduce((s,a)=>s+(a.score||0),0),max=parts.reduce((s,a)=>s+a.total,0);
  const best=parts.reduce((b,a)=>!b||a.score/a.total>b.score/b.total?a:b,null);
  const stat=(v,l)=>`<div><b>${v}</b><span>${l}</span></div>`;
  el.innerHTML=`<div class="xp">
  <header class="xp-hero"><div><h1>Test History</h1><p>Every saved attempt, newest first.</p></div>
    <div class="xp-stats">${stat(parts.length,'Reading attempts')}${stat(best?`${best.score}/${best.total}`:'–','Best score')}${stat(max?+(got/max*100).toFixed(1)+'%':'–','Accuracy')}</div></header>
  ${parts.length?`<section class="xp-panel reading"><div class="xp-head"><h2>Reading passages</h2><a href="#reading">Practise Reading</a></div><ul class="xp-list">${parts.map(a=>{const p=Math.round(a.score/a.total*100);return `<li><span class="xp-ic">${icon('reading')}</span><div class="xp-main"><b>${a.full?esc(a.title)+' · Full test':'Passage '+a.part+testTag(a)+(a.testId?.startsWith('c10')?' ('+esc(a.title||a.testId)+')':'')}</b><small>${day(a.date)} <em>${esc(cap(a.mode||''))}</em></small></div><div class="xp-score"><b>${a.score}<small>/${a.total}</small></b><span class="xp-meter" role="img" aria-label="${p}% correct"><i style="width:${p}%"></i></span></div></li>`}).join('')}</ul></section>`:''}
  <section class="xp-panel"><h2>Band results</h2>${tests.length?`<ul class="xp-list">${tests.map(a=>`<li class="${esc(a.module)}"><span class="xp-ic">${icon(a.module==='overall'?'mocks':a.module)}</span><div class="xp-main"><b>${a.module==='overall'?'Full mock':esc(cap(a.module))}</b><small>${day(a.date)}</small></div><div class="xp-score"><b>${esc(a.band)}</b><small>Estimated band</small></div></li>`).join('')}</ul>`:`<div class="xp-empty"><span class="xp-ic">${icon('bands')}</span><b>No band results yet</b><p>Results appear here only after you finish a real test.</p><a class="btn" href="#mocks">See the mock test</a></div>`}</section></div>`;
}
