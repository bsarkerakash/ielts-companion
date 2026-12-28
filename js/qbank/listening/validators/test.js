// Validates one Listening test manifest. Returns a list of error strings (empty = valid).
import {TYPES,FORMATS,AUDIO_STATUS,DIFFICULTIES,ATTRIBUTION,audioPath} from '../schemas/types.js';
import {withinLimit,normalise} from './answer.js';
const str=x=>typeof x==='string'&&x.trim()!=='';
export function validateTest(t){
  const errors=[],need=(ok,msg)=>{if(!ok)errors.push(msg)};
  need(str(t?.id)&&str(t?.title),'test needs id and title');
  if(!Array.isArray(t?.parts)||!Array.isArray(t?.questions))return [...errors,'parts and questions must be arrays'];
  need(AUDIO_STATUS.includes(t.audioStatus),'bad audioStatus');
  need(t.attribution===ATTRIBUTION,'attribution missing or changed');
  need(DIFFICULTIES.includes(t.difficulty),'bad test difficulty');
  need(t.parts.map(p=>p.number).join()==='1,2,3,4','parts must be 1-4 in order');
  const refs=new Set(),ids=new Set(),numbers=new Set();
  for(const p of t.parts){
    need(p.audio===audioPath(t.id,p.number),`part ${p.number}: audio must be ${audioPath(t.id,p.number)}`);
    for(const l of p.transcript||[]){need(str(l.id)&&!refs.has(l.id),`part ${p.number}: duplicate or missing transcript id`);refs.add(l.id)}
  }
  for(const q of t.questions){
    const at=q.id||'question',type=TYPES[q.type];
    need(str(q.id)&&!ids.has(q.id),`${at}: id missing or duplicate`);ids.add(q.id);
    need(Number.isInteger(q.number)&&q.number>=1&&q.number<=40&&!numbers.has(q.number),`${at}: number invalid or duplicate`);numbers.add(q.number);
    need(q.part===Math.ceil(q.number/10),`${at}: part does not match number`);
    need(!!type,`${at}: unknown type ${q.type}`);
    need(FORMATS.includes(q.format),`${at}: bad format`);
    need(str(q.prompt)&&str(q.answer)&&str(q.explanation),`${at}: prompt, answer and explanation required`);
    need(Array.isArray(q.acceptedVariants),`${at}: acceptedVariants must be an array`);
    need(DIFFICULTIES.includes(q.difficulty),`${at}: bad difficulty`);
    need(!!t.parts[q.part-1]?.transcript?.some(l=>l.id===q.transcriptRef),`${at}: transcriptRef not found in its part`);
    if(type?.kind==='choice'){
      need(q.format==='letter'&&Array.isArray(q.options)&&q.options.length>1,`${at}: choice needs letter format and options`);
      need(!!q.options?.some(o=>normalise(o.key)===normalise(q.answer)),`${at}: answer is not an option key`);
    }else if(type){
      need(Number.isInteger(q.wordLimit?.words)&&q.wordLimit.words>=0,`${at}: wordLimit required`);
      for(const a of [q.answer,...(Array.isArray(q.acceptedVariants)?q.acceptedVariants:[])])need(withinLimit(a,q.wordLimit,q.format),`${at}: "${a}" breaks the word limit`);
    }
  }
  if(!t.partial)need(t.questions.length===40,"a full test needs 40 questions");
  let last="";
  for(const q of [...t.questions].sort((a,b)=>a.number-b.number)){
    const line=t.parts[q.part-1]?.transcript?.find(l=>l.id===q.transcriptRef);
    need(!q.evidence||!!line?.text.includes(q.evidence),`${q.id}: evidence not in its transcript line`);
    need(String(q.transcriptRef)>=last,`${q.id}: out of audio order`);last=String(q.transcriptRef);
  }
  for(const p of t.parts)need([0,10].includes(t.questions.filter(q=>q.part===p.number).length),`part ${p.number}: needs 10 questions`);
  return errors;
}
