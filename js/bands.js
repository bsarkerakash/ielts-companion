// Band Score Engine (#bands). State lives in the kv record "bands", so backup, restore and erase include it.
import * as DB from './db.js';
import {bandRound,mean,rawBand,nextSteps,writingBand,describe} from './bands-core.js';
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const MODS=[['listening','Listening'],['reading','Reading'],['writing','Writing'],['speaking','Speaking']];
const NAMES={TA:'Task Achievement',TR:'Task Response',CC:'Coherence & Cohesion',LR:'Lexical Resource',GRA:'Grammatical Range & Accuracy',FC:'Fluency & Coherence',P:'Pronunciation'};
const SETS={t1:['TA','CC','LR','GRA'],t2:['TR','CC','LR','GRA'],sp:['FC','LR','GRA','P']};
const six=k=>Object.fromEntries(SETS[k].map(c=>[c,6]));
const fresh=()=>({id:'bands',tab:'overall',scores:{listening:6,reading:6,writing:6,speaking:6},raw:{listening:23,reading:23},t1:six('t1'),t2:six('t2'),sp:six('sp'),saved:[]});
const f=n=>n.toFixed(1);

export async function bands(el,{toast,onTarget}){
  const s={...fresh(),...await DB.get('kv','bands')};s.tab='overall'; // always open on the Overall Calculator; scores and saved results are still restored
  const profile=await DB.get('profile','me');
  let target=+(profile?.target||8);
  const save=()=>DB.put('kv',s).catch(e=>toast('Could not save: '+e.message,'err'));
  const task=k=>bandRound(mean(SETS[k].map(c=>s[k][c])));
  const range=(key,label,val,max,step)=>`<label for="${key}">${label}</label><input class="be-range" id="${key}" data-k="${key}" type="range" min="0" max="${max}" step="${step}" value="${val}">`;

  const overall=()=>`<section class="card be-hero" aria-live="polite"><div><h2>Estimated Overall Band</h2><strong id="ov"></strong></div>
    <div><label for="tg">Target band</label><input id="tg" type="number" min="4" max="9" step="0.5" value="${target}"></div><p>Exact average <b id="avg"></b> · <span id="gap"></span></p></section>
    <div class="be-grid">${MODS.map(([k,l])=>`<div class="card ${k}">${range('scores.'+k,l,s.scores[k],9,.5).replace(/<input[^>]*>/,i=>`<output id="o-${k}"></output><button type="button" class="be-step" data-step="-1" data-for="scores.${k}" aria-label="${l}: down half a band">−</button>${i}<button type="button" class="be-step" data-step="1" data-for="scores.${k}" aria-label="${l}: up half a band">+</button>`)}</div>`).join('')}</div>
    <button id="snap">Save estimate</button>
    <section class="card be-saved"><h2>Saved Estimates</h2>${s.saved.length?`<ul class="plain">${s.saved.map((x,i)=>`<li><span><b>${f(+x.overall)}</b> ${esc(x.date)}<small>L ${+x.listening}, R ${+x.reading}, W ${+x.writing}, S ${+x.speaking}. Target ${+x.target}</small></span><button class="alt" data-del="${i}" aria-label="Delete estimate from ${esc(x.date)}">Delete</button></li>`).join('')}</ul>`:'<p class="mute">None yet.</p>'}</section>`;

  const raw=m=>`<div class="be-grid">`+`<section class="card ${m}"><h2>${m==='listening'?'Listening':'Academic Reading'}</h2>
    ${range('raw.'+m,'Correct answers out of 40',s.raw[m],40,1)}<input class="be-num" data-k="raw.${m}" type="number" min="0" max="40" value="${s.raw[m]}" aria-label="${m} raw score">
    <p class="be-band" id="b-${m}"></p><div id="n-${m}"></div><button class="be-cta" data-send="${m}">Send to Overall Calculator</button></section></div>`;

  const rubric=(k,title)=>`<section class="card"><h2>${title} <span class="pill" id="p-${k}"></span></h2>${SETS[k].map(c=>`<div class="be-crit">${range(k+'.'+c,NAMES[c],s[k][c],9,1)}<p id="d-${k}-${c}"></p></div>`).join('')}</section>`;
  const writing=()=>`<div class="be-grid">${rubric('t1','Writing Task 1')}${rubric('t2','Writing Task 2')}</div>
    <section class="card be-act writing"><p><span>Estimated Writing band</span><b id="wr"></b></p><button class="be-cta" data-send="writing">Apply Writing to Overall Calculator</button></section>`;
  const speaking=()=>`<div class="be-speak">${rubric('sp','Speaking')}<section class="card be-act"><p><span>Estimated Speaking band</span><b id="sb"></b></p><button class="be-cta" data-send="speaking">Apply Speaking to Overall Calculator</button></section></div>`;

  const TABS=[['overall','Overall',overall],['listening','Listening',()=>raw('listening')],['reading','Reading',()=>raw('reading')],['writing','Writing',writing],['speaking','Speaking',speaking]];
  const est=m=>m==='writing'?writingBand(task('t1'),task('t2')):m==='speaking'?task('sp'):rawBand(m,s.raw[m]);
  const set=(id,h)=>{const e=el.querySelector('#'+id);if(e)e.innerHTML=h};

  function update(){
    if(s.tab==='overall'){
      const avg=mean(MODS.map(([k])=>s.scores[k])),ov=bandRound(avg),gap=target-ov;
      set('ov',f(ov));set('avg',String(avg));set('gap',gap>0?`${f(gap)} below your target of ${f(target)}`:`Target of ${f(target)} reached`);
      MODS.forEach(([k])=>set('o-'+k,f(s.scores[k])));
    }else if(s.tab==='listening'||s.tab==='reading')[s.tab].forEach(m=>{
      set('b-'+m,`Band ${f(est(m))}`);const n=nextSteps(m,s.raw[m]);
      set('n-'+m,n.length?`<table><tr><th>Next band</th><th>Score needed</th><th>More correct</th></tr>${n.map(x=>`<tr><td>${f(x.band)}</td><td>${x.min}</td><td>+${x.more}</td></tr>`).join('')}</table>`:'<p>You are in the top band.</p>');
    });else{
      for(const k in SETS){set('p-'+k,'Band '+f(task(k)));SETS[k].forEach(c=>{const [en,bn]=describe(c,s[k][c]);set(`d-${k}-${c}`,`<b>${s[k][c]}</b> ${en}<span lang="bn">${bn}</span>`)})}
      set('wr',f(est('writing')));set('sb',f(est('speaking')));
    }
  }
  function draw(){
    el.innerHTML=`<div class="be"><h1>Band Score Engine</h1><div class="be-tabs">${TABS.map(([k,l])=>`<button type="button" data-tab="${k}" aria-pressed="${k===s.tab}">${l}</button>`).join('')}</div>
      ${(TABS.find(t=>t[0]===s.tab)||TABS[0])[2]()}<p class="mute">Estimates only, not official results. Raw-score boundaries vary by test.</p></div>`;
    update();
  }
  el.oninput=e=>{
    const {k}=e.target.dataset;if(!k||e.target.value==='')return;
    const [g,key]=k.split('.'),v=Math.min(+e.target.max,Math.max(0,+e.target.value)),val=g==='raw'?Math.round(v):v;
    s[g][key]=val;el.querySelectorAll(`[data-k="${k}"]`).forEach(i=>{if(i!==e.target)i.value=val});update();save();
  };
  el.onchange=async e=>{
    if(e.target.dataset.k){e.target.value=s[e.target.dataset.k.split('.')[0]][e.target.dataset.k.split('.')[1]];return}
    if(e.target.id!=='tg')return;
    const v=bandRound(+e.target.value);
    if(!(v>=4&&v<=9)){e.target.value=target;return toast('Target must be between 4 and 9.','err')}
    target=e.target.value=v;update();
    const p={...await DB.get('profile','me'),id:'me',target:v};await DB.put('profile',p);onTarget(p);
  };
  el.onclick=async e=>{
    const b=e.target.closest('button');if(!b)return;
    const {tab,send,del,step}=b.dataset;
    if(step){const i=el.querySelector(`input[type=range][data-k="${b.dataset.for}"]`);i.value=+i.value+step*+i.step;i.dispatchEvent(new Event('input',{bubbles:true}));return}
    if(tab)s.tab=tab;
    else if(send){s.scores[send]=est(send);s.tab='overall';toast(`${send[0].toUpperCase()+send.slice(1)} set to ${f(s.scores[send])}.`)}
    else if(del!==undefined)s.saved.splice(+del,1);
    else if(b.id==='snap'){s.saved.unshift({date:new Date().toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'}),...s.scores,overall:bandRound(mean(Object.values(s.scores))),target});toast('Estimate saved.')}
    else return;
    draw();el.querySelector(`[data-tab="${s.tab}"]`).focus({preventScroll:true});await save();
  };
  draw();
}
