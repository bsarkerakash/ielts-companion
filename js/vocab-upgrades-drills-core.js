// Vocabulary Bank > Band Upgrades, Step 4B: pure question generators for the six lightweight practice drills.
// No DOM, no storage, no network. Every option, prompt and explanation is copied from (or sliced out of) the 200-entry offline dataset
// (commonWord, upgradeWord, alternatives, collocations, pitfall, registerNote, skills, sentences). Nothing is invented: when an entry
// cannot support a mode (for example it has no clean "do not say" form), it is simply left out of that mode's pool.
import {topicLabel,gloss} from './vocab-upgrades-core.js';
export const DRILL_MODES=[
  {id:'upgrade',label:'Upgrade the Sentence',blurb:'Replace the highlighted words in a plain sentence.'},
  {id:'best',label:'Choose the Best Expression',blurb:'Pick the strongest, most natural upgrade for the idea.'},
  {id:'colloc',label:'Collocation Challenge',blurb:'Complete a natural word partnership.'},
  {id:'mistake',label:'Spot the Mistake',blurb:'Find the unnatural or incorrect phrasing.'},
  {id:'speaking',label:'Speaking Application',blurb:'Choose the wording that sounds natural in conversation.'},
  {id:'writing',label:'Writing Application',blurb:'Choose the wording suited to formal Academic Writing.'}];
export const MODE_IDS=DRILL_MODES.map(m=>m.id);
export const modeLabel=id=>(DRILL_MODES.find(m=>m.id===id)||{}).label||id;
// ---- small text helpers ----------------------------------------------------------------------------------------------------------------
export const clean=s=>String(s??'').replace(/\s*\((?:Speaking|Writing)\)\s*/gi,' ').replace(/\s+/g,' ').trim();
export const norm=s=>String(s??'').toLowerCase().replace(/\([^)]*\)/g,' ').replace(/[^a-z0-9'\s-]/g,' ').replace(/\s+/g,' ').trim();
const core=s=>norm(s).replace(/^(?:a|an|the)\s+/,'');
const slashParts=s=>String(s??'').split('/').map(x=>x.trim()).filter(Boolean);
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
const rx=t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
// Seeded generator so tests (and a later spaced-repetition step) can reproduce a question. Math.random is the default at runtime.
export function makeRng(seed){let a=(seed>>>0)||1;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
export function shuffle(arr,r=Math.random){const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
// Every wording the dataset treats as acceptable for an entry (upgradeWord, each slash part, every alternative).
export function acceptable(u){const s=new Set();for(const x of [u.upgradeWord,...slashParts(u.upgradeWord),...(u.alternatives||[])]){const c=core(x);if(c)s.add(c)}return s}
// A typed answer counts as a match only when it equals an acceptable wording (case, punctuation and a leading article are ignored).
export const checkTyped=(u,text)=>{const c=core(text);return !!c&&acceptable(u).has(c)};
// ---- facts sliced out of the dataset text --------------------------------------------------------------------------------------------
const HEDGE=/routinely|without (?:any )?context|unless|memoris|wordy|in (?:a |an )?(?:speaking|writing|essay|formal|part\s*\d)|speaking answer|as a ranking|for ordinary|stiff|forced|sounds? (?:like|stiff)|for a single|too (?:formal|informal)|to mean|of someone|of something|casually|stock phrase|general statement|for general|with no context|only when/i;
// "Do not say 'X'" / "Say 'Y', not 'X'" in the pitfall -> X. Only clear grammar/collocation errors are kept: forms whose sentence hedges about
// register, context or tone are dropped, because they are not wrong on their own. Returns [] when the pitfall has no such form.
export function wrongForms(u){
  const p=String(u.pitfall??''),out=[];let m;
  const sentences=p.split(/(?<=[.!?])\s+/);
  const keep=(form,sentence)=>{const f=clean(form);if(f.length<4||f.length>60||HEDGE.test(sentence)||out.some(x=>norm(x)===norm(f)))return;if(acceptable(u).has(core(f)))return;out.push(f)};
  for(const s of sentences){
    const r1=/(?:Do not|Don't)\s+say\s+'([^']{3,60})'/gi;while((m=r1.exec(s)))keep(m[1],s);
    const r2=/\bnot\s+'([^']{3,60})'/gi;if(/\b(?:say|use|it is|it's|the word is|pattern is|spell)\b/i.test(s))while((m=r2.exec(s)))keep(m[1],s);
  }
  return out;
}
// Labelled register forms in registerNote: "Speaking: 'a' or 'b'. Writing: 'c'." (also "in Speaking say 'a'"). Writing falls back to the upgradeWord.
export function registerForms(u){
  const n=String(u.registerNote??'');
  const quotes=t=>[...String(t).matchAll(/'([^']{2,60})'/g)].map(x=>clean(x[1]));
  const seg=(label,other)=>{const m=new RegExp(label+'(?:\\s+(?:Part\\s*\\d|Task\\s*\\d(?:\\s+only)?))?\\s*:\\s*(.+?)(?=\\s*(?:Formal\\s+)?'+other+'(?:\\s+(?:Part\\s*\\d|Task\\s*\\d))?\\s*:|$)','is').exec(n);return m?quotes(m[1]):[]};
  let speaking=seg('Speaking','Writing'),writing=seg('Writing','Speaking');
  if(!speaking.length){const m=/in Speaking,?\s+(?:say|use)\s+('(?:[^']+)'(?:\s*(?:or|,)\s*'[^']+')*)/i.exec(n);if(m)speaking=quotes(m[1])}
  const un=a=>a.filter((x,i)=>x&&a.findIndex(y=>norm(y)===norm(x))===i);
  speaking=un(speaking);writing=un(writing);
  if(!speaking.length)return null;
  if(!writing.length)writing=[clean(slashParts(u.upgradeWord)[0]||u.upgradeWord)];
  writing=writing.filter(w=>!speaking.some(s=>norm(s)===norm(w)));
  return writing.length?{speaking,writing}:null;
}
// The first collocation that contains the upgrade wording (or one slash part of it): returns the sentence with a gap and the exact gap text.
export function cloze(u){
  const parts=[u.upgradeWord,...slashParts(u.upgradeWord),...(u.alternatives||[])].map(clean).filter(x=>x&&x.length>=4);
  for(const c of u.collocations||[])for(const p of parts){
    const m=new RegExp('(^|[^A-Za-z])('+rx(p)+')(?![A-Za-z])','i').exec(c);
    if(m){const at=m.index+m[1].length,rest=c.slice(0,at)+c.slice(at+m[2].length);
      if(!/[A-Za-z]/.test(rest))continue; // the collocation IS the upgrade wording: no context left to complete
      return {text:c.slice(0,at)+'____'+c.slice(at+m[2].length),gap:m[2],collocation:c,atStart:at===0}}
  }
  return null;
}
// ---- pools -----------------------------------------------------------------------------------------------------------------------------
const supports={
  upgrade:u=>!!u.basicSentence,best:()=>true,
  colloc:u=>(u.collocations||[]).length>0,
  mistake:u=>wrongForms(u).length>0,
  speaking:u=>!!registerForms(u),
  writing:u=>!!registerForms(u)};
const paired=u=>!!(u.id&&u.upgradeWord&&u.commonWord);
export const canBuild=(mode,u)=>paired(u)&&(supports[mode]||(()=>false))(u);
export const poolFor=(items,mode,topic='All')=>items.filter(u=>(topic==='All'||u.topic===topic)&&canBuild(mode,u));
const pickN=(arr,n,r)=>shuffle(arr,r).slice(0,n);
const distinct=(list,avoid=[])=>{const seen=new Set(avoid.map(core)),out=[];for(const o of list){const k=core(o.text);if(!k||seen.has(k))continue;seen.add(k);out.push(o)}return out};
// Same-topic upgrades first (their meanings are close enough to tempt), then the rest of the dataset.
const others=(all,u,r)=>{const items=all.filter(paired);const same=shuffle(items.filter(v=>v.id!==u.id&&v.topic===u.topic),r),rest=shuffle(items.filter(v=>v.id!==u.id&&v.topic!==u.topic),r);return [...same,...rest]};
const finish=(q,correctText,wrong,r)=>{
  const opts=shuffle([{text:correctText,note:q.rightNote,right:true},...wrong],r);
  return {...q,options:opts.map(o=>({text:o.text,note:o.note||''})),correct:opts.findIndex(o=>o.right)};
};
const common=(u,mode)=>({mode,id:u.id,key:`${mode}:${u.id}`,topic:u.topic,topicLabel:topicLabel(u.topic),skills:u.skills});
// What every drill reveals after an answer (concise: the sentence pair, why it works, register, collocations, pitfall).
export const revealFor=u=>({upgrade:u.upgradeWord,alternatives:(u.alternatives||[]).map(clean),bengali:u.bengali,nuance:u.nuance,basic:u.basicSentence,target:u.targetBandSentence,audio:u.audioText,why:u.whyItWorks,register:u.registerNote,collocations:u.collocations||[],pitfall:u.pitfall});
// ---- the six builders --------------------------------------------------------------------------------------------------------------
function buildUpgrade(items,u,r){
  const bad=acceptable(u),pool=distinct(others(items,u,r).map(v=>({text:v.upgradeWord,note:`'${v.upgradeWord}' upgrades '${v.commonWord}', not '${u.commonWord}'.`})),[...bad]);
  const q={...common(u,'upgrade'),prompt:'Replace the highlighted words with a stronger expression.',stem:{kind:'sentence',sentence:u.basicSentence,common:u.commonWord},typed:true,accept:[...bad],rightNote:u.whyItWorks,reveal:revealFor(u),tts:[{label:`Hear ${u.upgradeWord}`,text:u.upgradeWord},{label:'Hear the target sentence',text:u.audioText}]};
  return finish(q,u.upgradeWord,pool.slice(0,3),r);
}
function buildBest(items,u,r){
  const bad=acceptable(u),wf=wrongForms(u).map(f=>({text:f,note:u.pitfall}));
  const pool=distinct([...pickN(wf,1,r),...others(items,u,r).map(v=>({text:v.upgradeWord,note:`'${v.upgradeWord}' is the upgrade for '${v.commonWord}'.`}))],[...bad]);
  const q={...common(u,'best'),prompt:`Which is the strongest, most natural upgrade for \u201c${u.commonWord}\u201d?`,stem:{kind:'phrase',text:u.commonWord,hint:gloss(u.bengali)},typed:false,rightNote:u.nuance,reveal:revealFor(u),tts:[{label:`Hear ${u.upgradeWord}`,text:u.upgradeWord},{label:'Hear the target sentence',text:u.audioText}]};
  return finish(q,u.upgradeWord,pool.slice(0,3),r);
}
// Collocation Challenge has two forms of the same task: a gap inside one of the entry's own collocations (when it has enough context around the
// upgrade wording), or a pairing: the idea (commonWord) -> its natural collocation, against an unidiomatic form from the pitfall and
// collocations that belong to other ideas in the same topic.
function buildColloc(items,u,r){
  const c=cloze(u);
  if(c&&r()<.5)return buildCloze(items,u,r,c);
  const own=u.collocations||[],right=pickN(own,1,r)[0];if(!right)return null;
  const wf=pickN(wrongForms(u).map(f=>({text:f,note:u.pitfall})),1,r);
  const ownKeys=own.map(norm);
  const cand=shuffle(items.filter(v=>v.id!==u.id&&v.topic===u.topic),r).flatMap(v=>pickN(v.collocations||[],1,r).map(t=>({text:t,note:`\u2018${t}\u2019 is a collocation of \u2018${clean(v.upgradeWord)}\u2019 (${v.commonWord}), a different idea.`})));
  const pool=distinct([...wf,...cand].filter(o=>!ownKeys.some(k=>k===norm(o.text))),[right]).slice(0,3);
  const q={...common(u,'colloc'),sub:'pair',prompt:`Which phrase is a natural collocation for the idea \u201c${u.commonWord}\u201d?`,stem:{kind:'phrase',text:u.commonWord,hint:gloss(u.bengali)},typed:false,rightNote:`Natural collocation: ${right}`,reveal:revealFor(u),filled:right,tts:[{label:'Hear the collocation',text:right},{label:'Hear the target sentence',text:u.audioText}]};
  return finish(q,right,pool,r);
}
function buildCloze(items,u,r,c){
  const fit=s=>c.atStart?cap(s):s.toLowerCase(),gw=c.gap.split(/\s+/).length,self=acceptable(u);
  const cand=others(items,u,r).map(v=>({text:fit(clean(slashParts(v.upgradeWord)[0]||v.upgradeWord)),note:`'${clean(v.upgradeWord)}' fits a different idea ('${v.commonWord}').`,w:Math.abs(clean(v.upgradeWord).split(/\s+/).length-gw)}));
  const pool=distinct(cand.slice(0,24).sort((a,b)=>a.w-b.w),[...self,c.gap]).slice(0,3);
  const q={...common(u,'colloc'),sub:'cloze',prompt:'Which expression completes this natural collocation?',stem:{kind:'cloze',text:c.text},typed:false,rightNote:`Natural collocation: ${c.collocation}`,reveal:revealFor(u),filled:c.collocation,tts:[{label:'Hear the collocation',text:c.collocation},{label:'Hear the target sentence',text:u.audioText}]};
  return finish(q,fit(c.gap),pool,r);
}
function buildMistake(items,u,r){
  const wf=wrongForms(u);if(!wf.length)return null;
  const wrong=pickN(wf,1,r)[0],clashes=t=>norm(t).includes(norm(wrong))||norm(wrong).includes(norm(t));
  const natural=distinct([u.upgradeWord,...(u.collocations||[]),...(u.alternatives||[])].map(t=>({text:clean(t),note:'Natural usage.'})),[wrong]).filter(o=>!clashes(o.text));
  const nat=pickN(natural,3,r);if(nat.length<2)return null;
  const q={...common(u,'mistake'),prompt:'Which one is unnatural or incorrect in IELTS English?',stem:{kind:'text',text:`Topic: ${topicLabel(u.topic)}`},typed:false,rightNote:u.pitfall,reveal:revealFor(u),tts:[{label:'Hear the target sentence',text:u.audioText}]};
  return finish(q,wrong,nat,r);
}
// Speaking / Writing application: the dataset's own labelled register forms. The wrong options are the opposite register of the SAME entry
// (so the clash is about register, not meaning); a third/fourth option is filled from other same-topic entries' labelled forms only if needed.
function buildRegister(items,u,r,mode){
  const f=registerForms(u);if(!f)return null;
  const speak=mode==='speaking',rightPool=speak?f.speaking:f.writing,clashPool=speak?f.writing:f.speaking;
  const right=pickN(rightPool,1,r)[0],noteClash=u.registerNote;
  const clashNote=t=>speak?`\u2018${t}\u2019 is the formal Writing wording, so it sounds stiff in conversation.`:`\u2018${t}\u2019 is the spoken wording, which is too informal for an academic essay.`;
  let wrong=pickN(clashPool,2,r).map(t=>({text:t,note:clashNote(t)}));
  if(!speak&&norm(u.commonWord)!==norm(right))wrong.push({text:clean(u.commonWord),note:'Everyday wording: it works in conversation but is too plain for a formal essay.'});
  if(speak&&norm(u.upgradeWord)!==norm(right)&&!wrong.some(o=>norm(o.text)===norm(u.upgradeWord)))wrong.push({text:clean(slashParts(u.upgradeWord)[0]||u.upgradeWord),note:clashNote(clean(u.upgradeWord))});
  let list=distinct(wrong,[right]);
  if(list.length<3){
    const fill=others(items,u,r).map(v=>({v,f:registerForms(v)})).filter(x=>x.f).map(x=>({text:(speak?x.f.writing:x.f.speaking)[0],note:speak?`A formal Writing form for another idea ('${x.v.commonWord}').`:`A spoken form for another idea ('${x.v.commonWord}').`}));
    list=distinct([...wrong,...fill],[right]);
  }
  list=list.slice(0,3);if(list.length<2)return null;
  const q={...common(u,mode),prompt:speak?`In a Speaking answer, which wording sounds most natural for \u201c${u.commonWord}\u201d?`:`In a Task 2 essay, which wording suits formal Academic Writing for \u201c${u.commonWord}\u201d?`,stem:{kind:'phrase',text:u.commonWord,hint:gloss(u.bengali)},typed:false,rightNote:noteClash,reveal:revealFor(u),tts:[{label:'Hear the best wording',text:right},{label:'Hear the target sentence',text:u.audioText}]};
  return finish(q,right,list,r);
}
const BUILD={upgrade:buildUpgrade,best:buildBest,colloc:buildColloc,mistake:buildMistake,speaking:(i,u,r)=>buildRegister(i,u,r,'speaking'),writing:(i,u,r)=>buildRegister(i,u,r,'writing')};
export const buildQuestion=(items,mode,u,r=Math.random)=>{const b=BUILD[mode];return b?b(items,u,r):null};
// nextQuestion: an unseen entry from the mode's pool (shuffled). seen = entry ids already answered in this run. Returns {question} | {exhausted:true,pool} | {empty:true}.
export function nextQuestion(items,mode,{topic='All',seen=[],avoid=null,rng=Math.random}={}){
  const pool=poolFor(items,mode,topic);if(!pool.length)return {empty:true,pool:0};
  const done=new Set(seen),fresh=shuffle(pool.filter(u=>!done.has(u.id)&&u.id!==avoid),rng);
  for(const u of fresh){const q=buildQuestion(items,mode,u,rng);if(q&&q.options.length>=3&&q.correct>=0)return {question:q,pool:pool.length,left:fresh.length}}
  return {exhausted:true,pool:pool.length};
}
// ---- feedback and run helpers --------------------------------------------------------------------------------------------------------
// pick: option index | null (Show answer) ; typed: the learner's typed text (upgrade mode only). Returns {result:'correct'|'wrong'|'revealed', headline, lines[]}.
export function judge(q,{pick=null,typed=''}={}){
  const right=q.options[q.correct];
  if(typeof typed==='string'&&typed.trim()&&q.typed){
    const ok=(q.accept||[]).includes(core(typed));
    return ok?{result:'correct',headline:'Correct: that matches an accepted upgrade.',lines:[q.rightNote]}
      :{result:'revealed',headline:'Compare your wording with the model answer.',lines:[`Model: ${right.text}.`,q.rightNote]};
  }
  if(pick==null)return {result:'revealed',headline:'Answer shown.',lines:[`${right.text}`,q.rightNote]};
  if(q.mode==='mistake'){
    return pick===q.correct?{result:'correct',headline:'Correct: that is the unnatural phrasing.',lines:[q.rightNote]}
      :{result:'wrong',headline:'Not quite: that one is natural.',lines:[`The unnatural one is \u201c${right.text}\u201d.`,q.rightNote]};
  }
  if(pick===q.correct)return {result:'correct',headline:'Correct.',lines:[q.rightNote]};
  const o=q.options[pick];return {result:'wrong',headline:'Not quite.',lines:[o?.note||'That option does not fit here.',`Best: ${right.text}. ${q.rightNote}`]};
}
export const accuracy=run=>run&&(run.correct+run.wrong)>0?Math.round(run.correct/(run.correct+run.wrong)*100):null;
// The words missed most often (wrong answers only), from the saved drills.errors map. Read-only, ready for Step 5.
export function mostMissed(drills,items,limit=3){
  const e=drills?.errors||{},map=new Map(items.map(u=>[u.id,u])),rows=[];
  for(const [id,modes] of Object.entries(e)){const u=map.get(id);if(!u)continue;const n=Object.values(modes).reduce((a,x)=>a+(x?.n||0),0);if(n)rows.push({id,upgradeWord:u.upgradeWord,n})}
  return rows.sort((a,b)=>b.n-a.n||a.id.localeCompare(b.id)).slice(0,limit);
}
