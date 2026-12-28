import {NOUNS,CATS} from './uncountable-nouns.js';
import {historyView} from '../vocab-quiz.js';
import {saveHistory,stats} from '../vocab-quiz-store.js';
export const MODES={type:'Countable or Uncountable?',number:'Singular or Plural?',agree:'Subject–Verb Agreement',error:'Error Detection and Correction',part:'Partitive Challenge',complete:'IELTS Sentence Completion'};
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const mix=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const only=n=>n.kind==='PP'||n.kind==='P';
const why=n=>`${n.w}: ${n.kind==='D'?`uncountable as “${n.um}”, countable as “${n.cm}”.`:n.kind==='Z'?'the singular and plural forms are identical.':only(n)?'plural only in this meaning; it takes a plural verb.':n.kind==='S'?(n.w==='economics'?'the subject takes a singular verb.':'the discipline is singular; the figures (“the statistics”) are plural.'):n.k?'a collective noun; say “a member of staff” for one person.':'uncountable in this sense: singular verb, no plural -s, no a/an.'} Correct usage: “${n.good}”.${n.note?' '+n.note:''}`;
function make(n,mode){
  const q=(text,ans,others)=>({id:n.id,text,ans,choices:mix([ans,...others]),why:why(n)});
  if(mode==='type'){
    if(n.k||n.w==='statistics')return;
    const ans=n.kind==='D'?'Both, depending on meaning':n.kind==='Z'?'Countable':only(n)?'Plural only':'Uncountable';
    const all=['Countable','Uncountable','Plural only',...(n.kind==='D'?['Both, depending on meaning']:[])];
    return q(n.kind==='D'?`Across its accepted meanings, “${n.w}” is…`:n.kind==='S'?`As a subject of study, “${n.w}” is…`:`In its general sense, “${n.w}” is…`,ans,all.filter(x=>x!==ans));
  }
  if(mode==='number'||mode==='agree'){
    if(n.k||n.kind==='D'||n.w==='headquarters')return;
    let subject,pl;
    if(n.kind==='Z'){pl=Math.random()<.5;subject=pl?`Two ${n.w}`:`One ${n.w}`}
    else if(n.kind==='PP'){pl=Math.random()<.5;subject=pl?`These ${n.w}`:`A pair of ${n.w}`}
    else{pl=only(n)||n.w==='statistics';subject=`The ${n.w}`}
    if(mode==='number')return q(`As a subject, “${subject}” is…`,pl?'Plural':'Singular',[pl?'Singular':'Plural']);
    return q(`${subject} ___ mentioned in the report.`,pl?'are':'is',[pl?'is':'are']);
  }
  if(mode==='error')return q(`Find the error and choose the correction${n.um?` (intended meaning: ${n.um})`:''}: “${n.bad}”`,n.good,[n.bad]);
  if(mode==='part'){
    if(!n.p.length)return;
    const p=mix(n.p)[0],wrong=mix(['a loaf of','a pane of','a ray of','a pair of'].filter(x=>!n.p.includes(x))).slice(0,3);
    return q(`Which phrase correctly counts “${n.w}”?`,`${p} ${n.w}`,wrong.map(x=>`${x} ${n.w}`));
  }
  const plain=!n.kind&&!n.c&&!n.k&&n.w!=='accommodation',zero=n.kind==='Z'&&n.w!=='fish';
  const re=new RegExp(`\\b${n.w}\\b`,'i'),hit=n.ex.match(re);
  if(!(plain||zero)||!hit)return;
  const w=hit[0];
  return q(n.ex.replace(re,'___'),w,plain?[`${w}s`,`a ${w}`]:[`${w}${w.endsWith('s')?'es':'s'}`]);
}
export const pool=(mode,nouns=NOUNS)=>nouns.map(n=>make(n,mode)).filter(Boolean);
let z=null,mode='type',count=10;
const session=list=>({sid:'unc-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),at:new Date().toISOString(),src:'unc',label:'Uncountable & Zero-Plural · '+MODES[mode],at_:0,list});
export function uncountableQuiz(host,{q:find='',topic='',onState}={}){
  const has=s=>String(s??'').toLowerCase().includes(find.trim().toLowerCase());
  const nouns=NOUNS.filter(n=>(!topic||CATS.find(c=>c[0]===n.cat)?.[1]===topic)&&(has(n.w)||has(n.bn)));
  const opt=(v,l,on)=>`<option value="${v}"${on?' selected':''}>${l}</option>`;
  const draw=()=>{
    const ready=pool(mode,nouns).length;onState?.({n:nouns.length,topics:CATS.map(c=>c[1]),busy:!!z});
    if(!z){host.innerHTML=`<div class="vq-row"><label>Quiz type <select data-f="mode">${Object.entries(MODES).map(([k,l])=>opt(k,l,k===mode)).join('')}</select></label> <label>Questions <select data-f="count">${[5,10,15,20].map(c=>opt(c,c,c===count)).join('')}</select></label></div><p>${ready} items can be asked in this format.</p><p><button type="button" class="vbtn pri" data-u="start"${ready?'':' disabled'}>Start quiz</button></p>${historyView()}`;return}
    const q=z.list[z.at_],s=stats(z);
    if(!q){const bad=z.list.filter(x=>!x.right);host.innerHTML=`<h3>Score: ${s.correct} / ${s.total} (${s.accuracy}%)</h3><ul>${bad.map(x=>`<li><b>${esc(x.ans)}</b><br><small>${esc(x.why)}</small></li>`).join('')}</ul><p>${bad.length?'<button type="button" class="vbtn sec" data-u="retry">Retry wrong answers</button> ':''}<button type="button" class="vbtn pri" data-u="exit">New quiz</button></p>`;return}
    host.innerHTML=`<p>Question ${z.at_+1} of ${z.list.length} · Score ${s.correct}</p><h3>${esc(q.text)}</h3>${q.choices.map((c,i)=>`<button type="button" class="vopt${q.done?(c===q.ans?' right':c===q.given?' wrong':''):''}" data-i="${i}"${q.done?' disabled':''}>${esc(c)}</button>`).join('')}<div aria-live="polite">${q.done?`<p><b>${q.right?'Correct.':'Not quite.'}</b> ${esc(q.why)}</p><button type="button" class="vbtn pri" data-u="next">${z.at_+1<z.list.length?'Next':'See results'}</button>`:''}</div><p><button type="button" class="vbtn ghost" data-u="exit">Exit quiz</button></p>`;
  };
  host.onchange=e=>{const f=e.target.dataset.f;if(!f)return;if(f==='mode')mode=e.target.value;else count=+e.target.value;draw()};
  host.onclick=e=>{const b=e.target.closest('button');if(!b)return;const u=b.dataset.u,q=z?.list[z.at_];
    if(u==='start')z=session(mix(pool(mode,nouns)).slice(0,count));
    else if(u==='retry')z={...session(mix(z.list.filter(x=>!x.right).map(x=>({...x,done:false,given:'',choices:mix(x.choices)})))),retry:true};
    else if(u==='next')z.at_++;
    else if(u==='exit')z=null;
    else if(b.dataset.i!==undefined&&q&&!q.done){q.given=q.choices[+b.dataset.i];q.done=true;q.right=q.given===q.ans;saveHistory(z)}
    else return;
    draw()};
  draw();
}
