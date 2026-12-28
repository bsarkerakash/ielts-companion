#!/usr/bin/env node
// LOCAL PC BUILD TOOL. Not part of the app and never cached by sw.js. Needs Node 18+ and ffmpeg/ffprobe.
//   node tools/listening-synth.mjs --dry-run
//   GOOGLE_TTS_API_KEY=... node tools/listening-synth.mjs --provider google [--part 1]
//   ELEVENLABS_API_KEY=... node tools/listening-synth.mjs --provider elevenlabs --voices my-voices.json
//   node tools/listening-synth.mjs --qc
// --out <dir> writes MP3s somewhere else. Keys are read from the environment only and never saved.
import {readFileSync,writeFileSync,mkdirSync,existsSync,statSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join,basename,dirname} from 'node:path';
import test from '../js/qbank/listening/tests/test-001.js';
import {validateTest} from '../js/qbank/listening/validators/test.js';
import {build} from './listening-manifest.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),RATE=24000;
const args=process.argv.slice(2),opt=n=>{const i=args.indexOf('--'+n);return i<0?null:args[i+1]},has=n=>args.includes('--'+n);
const fail=m=>{console.error(m);process.exit(1)};
const parts=test.parts.filter(p=>!opt('part')||p.number===+opt('part'));
const outOf=p=>opt('out')?join(opt('out'),basename(p.audio)):join(root,p.audio);
const load=p=>JSON.parse(readFileSync(join(root,p.audio.replace('.mp3','.manifest.json')),'utf8'));

// Checks that need no audio: content valid, manifest in step with the script.
const errors=validateTest(test);
if(!parts.length)errors.push('no such part');
for(const p of parts){
  try{if(JSON.stringify(load(p))!==JSON.stringify(build(p)))errors.push(`part ${p.number}: manifest is stale, run node tools/listening-manifest.mjs`)}
  catch(e){errors.push(`part ${p.number}: ${e.message}`)}
}
if(errors.length)fail(errors.join('\n'));

if(has('qc')){
  let bad=0;const check=(ok,msg)=>{console.log(ok?'PASS':'FAIL',msg);if(!ok)bad++};
  for(const p of parts){
    const f=outOf(p),want=load(p).expectedDurationSeconds;
    if(!existsSync(f)){check(false,`part ${p.number}: ${f} missing`);continue}
    check(statSync(f).size>100_000,`part ${p.number}: file size`);
    let got=0;try{got=+execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',f]).toString()}catch(e){check(false,`ffprobe: ${e.message}`)}
    check(Math.abs(got-want)<=want*0.15,`part ${p.number}: ${Math.round(got)} s, estimate ${want} s (±15%)`);
  }
  console.log('\nListen to every part before setting audioStatus to "ready":\n'+[
    'Every line is present, in order, in the right voice, with no spoken tags or markup',
    'Spelled names, phone number, prices and dates are clear and match the answer key',
    'Self-corrections and distractors sound natural and are not over-stressed',
    'Speakers are easy to tell apart; British accent throughout',
    'Reading and checking pauses are correct; volume matches across parts; no clicks or clipping',
    'A listener who has not seen the key completes all 40 questions'].map(x=>'[ ] '+x).join('\n'));
  process.exit(bad?1:0);
}

const provider=opt('provider');
if(has('dry-run')){
  for(const p of parts){const m=load(p);console.log(`part ${p.number}: ${m.segments.length} requests, ${m.segments.reduce((n,s)=>n+s.ssml.length,0)} SSML characters, about ${m.expectedDurationSeconds} s`)}
  process.exit(0);
}
const key={google:process.env.GOOGLE_TTS_API_KEY,elevenlabs:process.env.ELEVENLABS_API_KEY};
if(!(provider in key))fail('Use --provider google or --provider elevenlabs (or --dry-run, --qc).');
if(!key[provider])fail(`Set ${provider==='google'?'GOOGLE_TTS_API_KEY':'ELEVENLABS_API_KEY'} first. Nothing was generated.`);
const ids=provider==='elevenlabs'?JSON.parse(readFileSync(opt('voices')||fail('ElevenLabs needs --voices file.json: {"Narrator":"voiceId",...}'),'utf8')):{};
if(provider==='elevenlabs'){
  const missing=[...new Set(parts.flatMap(p=>load(p).segments.map(s=>s.speakerId)))].filter(k=>!ids[k]);
  if(missing.length)fail('Missing voice IDs for: '+missing.join(', '));
}
try{execFileSync('ffmpeg',['-version'],{stdio:'ignore'})}catch{fail('ffmpeg was not found on PATH. Nothing was generated.')}

// Both providers are asked for 24 kHz 16-bit mono so segments join exactly.
function request(seg,voice){
  if(provider==='google'){const g=voice.googleCloud;return {url:'https://texttospeech.googleapis.com/v1/text:synthesize',headers:{'x-goog-api-key':key.google},
    body:{input:{ssml:seg.ssml},voice:{languageCode:g.languageCode,name:g.voice},audioConfig:{audioEncoding:'LINEAR16',sampleRateHertz:RATE}}}}
  return {url:`https://api.elevenlabs.io/v1/text-to-speech/${ids[seg.speakerId]}?output_format=pcm_${RATE}`,headers:{'xi-api-key':key.elevenlabs},
    body:{text:seg.elevenLabsText,model_id:voice.elevenLabs.modelId}};
}
const pcmOfWav=b=>{for(let i=12;i+8<=b.length;i+=8+b.readUInt32LE(i+4))if(b.toString('ascii',i,i+4)==='data')return b.subarray(i+8,i+8+b.readUInt32LE(i+4));fail('Unexpected audio format from Google.')};
const cache=join(root,'tools/.tts-cache');mkdirSync(cache,{recursive:true});
async function synth(seg,voice){
  const r=request(seg,voice),file=join(cache,createHash('sha256').update(r.url+JSON.stringify(r.body)).digest('hex')+'.pcm');
  if(!has('out')&&existsSync(file))return readFileSync(file); // a rerun does not pay twice
  const res=await fetch(r.url,{method:'POST',headers:{'Content-Type':'application/json',...r.headers},body:JSON.stringify(r.body),signal:AbortSignal.timeout(120000)});
  if(!res.ok)fail(`${seg.segmentId}: HTTP ${res.status} ${(await res.text()).slice(0,300)}`);
  const pcm=provider==='google'?pcmOfWav(Buffer.from((await res.json()).audioContent,'base64')):Buffer.from(await res.arrayBuffer());
  if(!has('out'))writeFileSync(file,pcm);
  return pcm;
}
for(const p of parts){
  const m=load(p),chunks=[];
  for(const s of m.segments){chunks.push(await synth(s,m.voices[s.speakerId]),Buffer.alloc(Math.round(s.pauseAfterMs*RATE/1000)*2));process.stdout.write(`\rpart ${p.number}: ${s.sequence}/${m.segments.length}`)}
  const out=outOf(p),raw=out+'.pcm';mkdirSync(dirname(out),{recursive:true});writeFileSync(raw,Buffer.concat(chunks));
  try{execFileSync('ffmpeg',['-y','-v','error','-f','s16le','-ar',String(RATE),'-ac','1','-i',raw,'-af','loudnorm=I=-18:TP=-2','-ar','44100','-b:a','96k',out])}finally{rmSync(raw,{force:true})}
  console.log(`\nwrote ${out}`);
}
console.log('Now run: node tools/listening-synth.mjs --qc');
