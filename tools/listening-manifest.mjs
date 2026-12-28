// Writes TTS manifests from the transcript (single source of script text). It does NOT generate audio.
// Usage: node tools/listening-manifest.mjs
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from '../js/qbank/listening/tests/test-001.js';
const WPM=140;
const V=(voice,gem,brief,style)=>({googleCloud:{languageCode:'en-GB',voice,audioEncoding:'MP3',input:'ssml'},gemini:{model:'gemini-3.8-flash-tts',voice:gem,style},elevenLabs:{modelId:'eleven_multilingual_v2',voiceId:null,voiceBrief:brief,input:'ssml-breaks'}});
const VOICES={
  Narrator:V('en-GB-Neural2-D','Charon','British male, neutral exam announcer','Neutral British exam announcer, clear and unhurried'),
  Adviser:V('en-GB-Neural2-A','Kore','British female, friendly office professional','Southern British English, warm, helpful, natural'),
  Student:V('en-GB-Neural2-B','Puck','British male, about 19','Young British student, relaxed, natural hesitation on corrections'),
  Guide:V('en-GB-Wavenet-B','Fenrir','British male, about 40, outdoor guide','British guide addressing a group, welcoming, stress the directions'),
  Tutor:V('en-GB-Neural2-F','Leda','British female, about 50, academic','British university tutor, measured and encouraging'),
  Priya:V('en-GB-Neural2-C','Aoede','British female, about 20, lively','British undergraduate, quick and engaged, sounds her doubts'),
  Marcus:V('en-GB-Wavenet-D','Orus','British male, about 21, deeper than the Part 1 student','British undergraduate, sceptical at first, audibly concedes'),
  Lecturer:V('en-GB-Wavenet-A','Sulafat','British female lecturer, authoritative','British academic lecture, steady pace, stress the signposting')};
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
// Spelled names ("H, A, V, ...") get a short gap after each letter.
const speech=s=>esc(s).replace(/\b((?:double )?[A-Z]),(?= )/g,'$1,<break time="300ms"/>');
export const build=p=>{
  const segments=p.transcript.map((l,i)=>({sequence:i+1,segmentId:`${test.id}.${l.id}`,speakerId:l.speaker,text:l.text,ssml:`<speak>${speech(l.text)}</speak>`,elevenLabsText:speech(l.text),pauseAfterMs:l.pause*1000,
    expectedSeconds:+(l.text.split(/\s+/).length/WPM*60).toFixed(1)}));
  return {testId:test.id,partId:`${test.id}.part-${p.number}`,status:'not_generated',outputFile:p.audio,accent:'en-GB',assumedWordsPerMinute:WPM,
    assembly:'Synthesise each segment with one voice, then join in sequence, adding pauseAfterMs of silence in the audio editor.',
    expectedDurationSeconds:Math.round(segments.reduce((n,s)=>n+s.expectedSeconds+s.pauseAfterMs/1000,0)),
    voices:Object.fromEntries([...new Set(segments.map(s=>s.speakerId))].map(k=>[k,VOICES[k]])),segments};
};
if(process.argv[1]===fileURLToPath(import.meta.url))for(const p of test.parts.filter(p=>p.transcript.length)){
  const m=build(p),f=p.audio.replace('.mp3','.manifest.json');
  writeFileSync(new URL('../'+f,import.meta.url),JSON.stringify(m,null,1));
  console.log(f,m.segments.length,'segments,',m.expectedDurationSeconds,'s,',p.transcript.reduce((n,l)=>n+l.text.split(/\s+/).length,0),'words');
}
