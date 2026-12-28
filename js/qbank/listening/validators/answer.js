// Strict marking. Only harmless typography is normalised. Spelling variants, singular/plural, hyphen or
// apostrophe omissions and words-for-digits are accepted ONLY when listed in acceptedVariants.
export function normalise(value,format='text'){
  let s=String(value??'').normalize('NFKC').toLowerCase()
    .replace(/[‘’ʼ′`´]/g,"'").replace(/[‐‑‒–—−]/g,'-')
    .replace(/\s+/g,' ').trim().replace(/\.$/,'').trim();
  s=s.replace(/(?<=[\p{L}\p{N}]) ?- ?(?=[\p{L}\p{N}])/gu,'-');
  if(format==='number')s=s.replace(/(?<![\d,.])\d{1,3}(,\d{3})+(?![\d,])/g,n=>n.replace(/,/g,''));
  if(format==='phone')s=s.replace(/[ ()-]/g,'');
  if(format==='code')s=s.replace(/ /g,'');
  return s;
}
const NUMERIC=/^[£$€]?\d[\d,.:/-]*(st|nd|rd|th|%|am|pm)?$/;
// limit: {words, number}. number:true means "AND/OR A NUMBER": one numeric token is free.
export function withinLimit(value,limit,format='text'){
  if(!limit)return true;
  const tokens=normalise(value,format).split(' ').filter(Boolean);
  const free=limit.number&&tokens.some(x=>NUMERIC.test(x))?1:0;
  return tokens.length-free<=limit.words;
}
export function markAnswer(q,response){
  const got=normalise(response,q.format);
  if(!got)return {correct:false,reason:'blank'};
  if(!withinLimit(response,q.wordLimit,q.format))return {correct:false,reason:'word-limit'};
  const ok=[q.answer,...(q.acceptedVariants||[])].some(a=>normalise(a,q.format)===got);
  return {correct:ok,reason:ok?'match':'no-match'};
}
