// Release check: schema, counts, answer key, manifests, audio files, sw.js, network references, parity.
// Usage: node tools/listening-verify.mjs [other-project-folder]
import {readFileSync,existsSync,readdirSync,statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,resolve} from 'node:path';
import test from '../js/qbank/listening/tests/test-001.js';
import {validateTest} from '../js/qbank/listening/validators/test.js';
import {markAnswer} from '../js/qbank/listening/validators/answer.js';
import {build} from './listening-manifest.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),read=(f,r=root)=>readFileSync(join(r,f),'utf8');
let bad=0;const check=(ok,msg)=>{console.log(ok?'PASS':'FAIL',msg);if(!ok)bad++};
check(!validateTest(test).length,'schema');
check(test.questions.length===40&&test.parts.every(p=>test.questions.filter(q=>q.part===p.number).length===10),'40 questions, 10 per part');
check(test.questions.every(q=>q.explanation&&[q.answer,...q.acceptedVariants].every(a=>markAnswer(q,a).correct)),'answer key complete and self-marking');
for(const p of test.parts)check(JSON.stringify(JSON.parse(read(p.audio.replace('.mp3','.manifest.json'))))===JSON.stringify(build(p)),`part ${p.number} manifest valid JSON and current`);
const have=test.parts.filter(p=>existsSync(join(root,p.audio))).length;
check(test.audioStatus==='ready'?have===4:have===0,`audio files present: ${have}/4, status ${test.audioStatus}`);
const walk=(d,r=root)=>readdirSync(join(r,d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(`${d}/${e.name}`,r):[`${d}/${e.name}`]);
const shared=['js/listening','js/qbank/listening','assets/audio/listening'].flatMap(d=>walk(d));
const sw=read('sw.js'),files=eval(sw.match(/const FILES=(\[.*?\]);/s)[1]);
check(shared.filter(f=>/\.(js|json)$/.test(f)).every(f=>files.includes(f)),'sw.js precaches all Listening code and manifests');
check(!files.some(f=>f.includes('assets/')&&f.endsWith('.mp3'))&&sw.includes("LAUDIO='listening-audio-v1'"),'MP3s are runtime cached only');
check(shared.every(f=>!/https?:\/\/|speechSynthesis/.test(read(f).replace(/http:\/\/www\.w3\.org\/\S+/g,''))),'no remote URLs or speech synthesis in shipped Listening files');
const other=process.argv[2]&&resolve(process.argv[2]);
if(other){
  const all=[...shared,...walk('tools').filter(f=>f.includes('/listening-')),'tests/listening.mjs'];
  const diff=all.filter(f=>!existsSync(join(other,f))||!readFileSync(join(root,f)).equals(readFileSync(join(other,f))));
  check(!diff.length,`parity: ${all.length} shared files identical ${diff.join(' ')}`);
  const tail=s=>s.slice(s.indexOf('// Listening recordings'),s.indexOf('const FILES'))+s.slice(s.indexOf('// Always fetch and store'));
  check(tail(sw)===tail(read('sw.js',other))&&sw.match(/const V='[^']+'/)[0]===read('sw.js',other).match(/const V='[^']+'/)[0],'parity: cache version and audio caching code');
}
process.exit(bad?1:0);
