// Pure data layer (no DOM or storage) so quizzes and Node checks can import it.
import ROWS from './compounds-data.js';
import EXTRA from './compounds-extra.js';
// Spaces and long dashes separate words; hyphens do not. Tokens with no letter or digit are ignored.
export const countIeltsWords=text=>String(text??'').split(/[\s\u2013\u2014]+/).filter(t=>/[\p{L}\p{N}]/u.test(t)).length;
export const norm=t=>String(t).toLowerCase().replace(/[-\s]+/g,'');
const POS={n:'noun',a:'adjective',v:'verb',d:'adverb'},REL={l:'listening',r:'reading',b:'both'};
const extra=new Map(EXTRA.trim().split('\n').map(l=>{const [t,...x]=l.split('|');return [t,x]}));
export const COMPOUNDS=(()=>{const seen=new Set();return Object.entries(ROWS).flatMap(([compoundForm,text])=>text.trim().split('\n').map(line=>{
  const [term,p,bn,note,example]=line.split('|'),[rel,ipa,coll,vars]=extra.get(term)||[],wordCount=countIeltsWords(term),wordLimitTrap=note[0]==='!';
  const variants=vars?vars.split(';').map(v=>{const [form,use]=v.split('~');const kind=form[0]==='='?'spelling':'contrast',t=form.replace(/^=/,'');return {term:t,wordCount:countIeltsWords(t),use,kind,interchangeable:false}}):[];
  const contrast=variants.some(v=>v.kind==='contrast'),spelling=variants.some(v=>v.kind==='spelling'),countShift=variants.some(v=>v.wordCount!==wordCount);
  return {id:'cw-'+term.toLowerCase().replace(/[^a-z0-9]+/g,'-'),term,compoundForm,partOfSpeech:POS[p],wordCount,ipa:ipa||'',bn,ieltsRelevance:REL[rel],variants,trapNote:note.replace(/^!/,''),wordLimitTrap,example,collocations:coll?coll.split(';'):[],
    difficulty:countShift||wordCount>2?'hard':wordLimitTrap?'medium':'easy',tags:[compoundForm,...(wordLimitTrap?['word-limit-trap']:[]),...(contrast?['contrast']:[]),...(spelling?['spelling-variant']:[])]}})).filter(e=>!seen.has(norm(e.term))&&seen.add(norm(e.term)))})();
