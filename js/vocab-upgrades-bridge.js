// Vocabulary Bank > Band Upgrades, Step 5B: cross-module bridges. Pure builders + two injectable save functions; no DOM, no storage of their own.
//  - Add to My Words:  the Vocabulary Bank's own addWords(list) (vocab.js). It de-duplicates by lower-cased word and never overwrites a saved record.
//  - Log Pitfall:      window.IELTSNotebook.addError(entry) (app.js -> notebook-core.js, key ielts_error_notebook_v1). The notebook de-duplicates by sourceModule + attemptId + questionId.
// Both fail gracefully (a message, never a throw). Nothing here touches the Study Planner or Progress & Analytics.
export const NB_SOURCE='vocabulary-band-upgrades';
const MY_WORDS_TOPICS=['Education','Environment','Technology','Science','Health','Society','Culture','Economy','Government']; // Band Upgrades topics that are also Vocabulary Bank topics; others are left blank, never invented
const cut=(s,n)=>{const t=String(s??'').trim();return t.length>n?t.slice(0,n-1).trimEnd()+'\u2026':t};
// The Vocabulary Bank record for one upgrade (only fields addWords whitelists). Bengali meaning, target sentence, alternatives and collocations come straight from the dataset.
export function myWordsEntry(u){
  const e={word:String(u?.upgradeWord??'').trim(),bn:u?.bengali||'',ex:u?.targetBandSentence||'',source:'band-upgrades',createdAt:Date.now(),
    note:cut(`Band upgrade for \u201C${u?.commonWord??''}\u201D. ${u?.nuance??''}`.trim(),300)};
  const syn=(u?.alternatives||[]).join('; '),coll=(u?.collocations||[]).join('; ');
  if(syn)e.syn=syn;if(coll)e.coll=coll;
  if(MY_WORDS_TOPICS.includes(u?.topic))e.topic=u.topic;
  if(u?.difficulty==='Advanced')e.band='8.0';else if(u?.difficulty==='Intermediate')e.band='7.0';
  return e;
}
// -> {ok:true,added:boolean,text} | {ok:false,text}. `add` is injectable (defaults to vocab.js addWords, loaded on click).
export async function addToMyWords(u,add){
  const e=myWordsEntry(u);if(!e.word)return {ok:false,text:'Nothing to add.'};
  try{
    const fn=add||(await import('./vocab.js')).addWords;
    const n=await fn([e]);
    return n>0?{ok:true,added:true,text:'Added to My Words'}:{ok:true,added:false,text:'Already in My Words'};
  }catch{return {ok:false,text:'Could not add to My Words.'}}
}
// The Error Notebook entry: expression, the common phrasing, the natural target sentence and the pitfall. Limits follow notebook-core (title 120, myMistake 500, correction 500, note 1000).
export function notebookEntry(u){
  return {skill:'vocabulary',title:cut(`${u.commonWord} \u2192 ${u.upgradeWord}`,120),
    myMistake:cut(`Common phrasing: \u201C${u.basicSentence}\u201D (weak word: ${u.commonWord}).`,500),
    correction:cut(`Natural: \u201C${u.targetBandSentence}\u201D Use \u201C${u.upgradeWord}\u201D.`,500),
    note:cut(`Pitfall: ${u.pitfall}`,1000),sourceModule:NB_SOURCE,attemptId:'band-upgrades',questionId:String(u.id)};
}
export function logPitfall(u,api=globalThis.IELTSNotebook){
  if(!u)return {ok:false,text:'Nothing to log.'};
  if(!api||typeof api.addError!=='function')return {ok:false,text:'The Notebook is not available on this page.'};
  try{
    const r=api.addError(notebookEntry(u));
    if(!r||!r.ok)return {ok:false,text:(r&&r.message)||'Could not log to the Notebook.'};
    return r.added?{ok:true,added:true,text:'Logged to Notebook'}:{ok:true,added:false,text:'Already in Notebook'};
  }catch{return {ok:false,text:'Could not log to the Notebook.'}}
}
