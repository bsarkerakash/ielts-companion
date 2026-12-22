// Pronunciation Academy audio helper (shared by every Pronunciation tab).
// Order: 1) bundled local audio for this item, 2) browser/native speech for WORDS and SENTENCES only, 3) a clear notice.
// Isolated IPA phonemes are never sent to speech synthesis: generated speech is not a reliable model for a bare sound.
// BUNDLED lists the 44 isolated-sound clips in audio/sounds/ (computer-made with espeak-ng, British voice; every file is also listed in sw.js FILES).
// Plosives, affricates and /h r j w/ carry a very soft schwa because they cannot be said completely alone. Add entries only for files that really exist.
// Accent: the same localStorage setting the Vocabulary and Grammar voices use (js/speech.js, key "vocabAccent").
import {canSpeak,speak,stop as stopSpeech,getAccent,setAccent,nativeHas,loadNativeVoices} from './speech.js';
export {getAccent,setAccent,loadNativeVoices};

export const ACCENTS={'en-GB':'British','en-US':'American'};
// id -> {'en-GB'?:path,'en-US'?:path,any?:path}; paths are relative to index.html, and each file must also be listed in sw.js FILES.
export const BUNDLED={
  'v-iː':{any:'audio/sounds/i-long.mp3'},
  'v-ɪ':{any:'audio/sounds/i-short.mp3'},
  'v-e':{any:'audio/sounds/e-short.mp3'},
  'v-æ':{any:'audio/sounds/a-short.mp3'},
  'v-ɑː':{any:'audio/sounds/ah-long.mp3'},
  'v-ɒ':{any:'audio/sounds/o-short.mp3'},
  'v-ɔː':{any:'audio/sounds/aw-long.mp3'},
  'v-ʊ':{any:'audio/sounds/u-short.mp3'},
  'v-uː':{any:'audio/sounds/u-long.mp3'},
  'v-ʌ':{any:'audio/sounds/uh-short.mp3'},
  'v-ɜː':{any:'audio/sounds/er-long.mp3'},
  'v-ə':{any:'audio/sounds/schwa.mp3'},
  'v-eɪ':{any:'audio/sounds/ei.mp3'},
  'v-aɪ':{any:'audio/sounds/ai.mp3'},
  'v-ɔɪ':{any:'audio/sounds/oi.mp3'},
  'v-əʊ':{any:'audio/sounds/ou.mp3'},
  'v-aʊ':{any:'audio/sounds/au.mp3'},
  'v-ɪə':{any:'audio/sounds/ia.mp3'},
  'v-eə':{any:'audio/sounds/ea.mp3'},
  'v-ʊə':{any:'audio/sounds/ua.mp3'},
  'c-p':{any:'audio/sounds/p.mp3'},
  'c-b':{any:'audio/sounds/b.mp3'},
  'c-t':{any:'audio/sounds/t.mp3'},
  'c-d':{any:'audio/sounds/d.mp3'},
  'c-k':{any:'audio/sounds/k.mp3'},
  'c-g':{any:'audio/sounds/g.mp3'},
  'c-f':{any:'audio/sounds/f.mp3'},
  'c-v':{any:'audio/sounds/v.mp3'},
  'c-θ':{any:'audio/sounds/th-voiceless.mp3'},
  'c-ð':{any:'audio/sounds/th-voiced.mp3'},
  'c-s':{any:'audio/sounds/s.mp3'},
  'c-z':{any:'audio/sounds/z.mp3'},
  'c-ʃ':{any:'audio/sounds/sh.mp3'},
  'c-ʒ':{any:'audio/sounds/zh.mp3'},
  'c-h':{any:'audio/sounds/h.mp3'},
  'c-tʃ':{any:'audio/sounds/ch.mp3'},
  'c-dʒ':{any:'audio/sounds/j.mp3'},
  'c-m':{any:'audio/sounds/m.mp3'},
  'c-n':{any:'audio/sounds/n.mp3'},
  'c-ŋ':{any:'audio/sounds/ng.mp3'},
  'c-l':{any:'audio/sounds/l.mp3'},
  'c-r':{any:'audio/sounds/r.mp3'},
  'c-j':{any:'audio/sounds/y.mp3'},
  'c-w':{any:'audio/sounds/w.mp3'}
};
export const SYNTH_NOTE='Computer-generated voice: a guide for words and sentences, not an authoritative model.';
export const PHONEME_NOTE='No recorded audio for this sound yet. Browser speech cannot say a lone IPA sound reliably, so nothing is played.';

export const bundledPath=(id,accent,table=BUNDLED)=>{const e=table[id];return e?e[accent]||e.any||null:null};

export function createAudio(d={}){
  const can=d.canSpeak??canSpeak,say=d.speak||speak,halt=d.stop||stopSpeech,table=d.bundled||BUNDLED;
  const Aud=d.Audio||globalThis.Audio;
  const native=()=>d.native??!!globalThis.Capacitor?.isNativePlatform?.();
  const voices=()=>d.voices?d.voices():(typeof speechSynthesis!=='undefined'?speechSynthesis.getVoices():[]);
  let clip=null;

  // Which voice will be used for this accent? {code, level:'ok'|'info'|'warn', message}
  function status(accent){
    const name=ACCENTS[accent]||'English';
    if(!can)return {code:'no-speech',level:'warn',message:'Speech is not available on this device or browser. Recorded audio will play where it exists; otherwise read the text.'};
    if(native()){
      const has=d.nativeHas?d.nativeHas(accent):nativeHas(accent);
      if(has===false)return {code:'native-missing',level:'warn',message:accent==='en-GB'
        ?'No British English voice is installed on this phone, so American English is used. Install one in Android Settings, under Text-to-speech.'
        :'No American English voice is installed on this phone. Install one in Android Settings, under Text-to-speech.'};
      return {code:has?'ok':'native',level:has?'ok':'info',message:has?`${name} English voice is ready.`:'Checking the Android text-to-speech voices.'};
    }
    const vs=voices();
    if(!vs.length)return {code:'voices-pending',level:'info',message:'Voices are still loading.'};
    const lang=v=>String(v.lang||'').replace('_','-');
    if(vs.some(v=>lang(v)===accent))return {code:'ok',level:'ok',message:`${name} English voice is ready.`};
    const en=vs.find(v=>lang(v).toLowerCase().startsWith('en'));
    return en?{code:'accent-fallback',level:'warn',message:`No ${name} English voice found; using “${en.name}” instead.`}
             :{code:'no-english-voice',level:'warn',message:'No English voice is installed, so speech may not sound English. Install one in your device’s text-to-speech settings.'};
  }

  // Preferred: fetch the file and decode it with Web Audio. This does not depend on media range requests, the server's MIME type or the
  // service worker's handling of <audio>, and it caches the decoded sound. Returns null when Web Audio is not available (or an Audio class is injected for tests).
  let actx=null,srcNode=null;const bufs=new Map();
  async function webClip(path,rate){
    const C=d.Audio?null:(globalThis.AudioContext||globalThis.webkitAudioContext);if(!C)return null;
    actx=actx||new C();if(actx.state==='suspended')await actx.resume().catch(()=>{});
    let buf=bufs.get(path);
    if(!buf){const r=await fetch(path);if(!r.ok)throw new Error('HTTP '+r.status);buf=await actx.decodeAudioData(await r.arrayBuffer());bufs.set(path,buf)}
    return new Promise(res=>{const s=actx.createBufferSource();s.buffer=buf;if(rate)s.playbackRate.value=rate;s.connect(actx.destination);srcNode=s;s.onended=()=>{if(srcNode===s)srcNode=null;res(true)};s.start()});
  }
  async function playClip(path,rate){
    try{const r=await webClip(path,rate);if(r!==null)return r}catch{}
    return elClip(path,rate);
  }
  // Says why a clip failed: file missing (404) or present but not playable.
  async function diagnose(path){
    try{const r=await(d.fetch||globalThis.fetch)(path,{method:'HEAD'});return r.ok?'unplayable':'HTTP '+r.status}catch{return 'unreachable'}
  }
  function elClip(path,rate){
    return new Promise(res=>{
      if(!Aud)return res(false);
      let a;try{a=new Aud(path)}catch{return res(false)}
      if(rate)try{a.playbackRate=rate}catch{}
      clip=a;a.onended=()=>res(true);a.onerror=()=>res(false);
      Promise.resolve(a.play()).catch(()=>res(false));
    });
  }
  function stop(){if(clip){try{clip.pause()}catch{}clip=null}if(srcNode){try{srcNode.onended=null;srcNode.stop()}catch{}srcNode=null}halt()}

  // item: {id, kind:'word'|'sentence'|'phoneme', text?, accent?, btn?, rate?}  (rate: optional speech speed, e.g. 0.75 or 1; omitted = the shared default)
  // Returns {ok, source:'bundled'|'speech'|null, synthetic, code, notice}; it never throws.
  async function play(item){
    const {id,kind,text,btn,rate}=item||{},accent=ACCENTS[item?.accent]?item.accent:getAccent();
    const path=id?bundledPath(id,accent,table):null;
    if(path&&await playClip(path,rate))return {ok:true,source:'bundled',synthetic:false,code:'bundled',notice:''};
    if(kind==='phoneme'&&path){
      const why=await diagnose(path);
      return {ok:false,source:null,synthetic:false,code:'clip-failed',notice:why==='HTTP 404'
        ?`The sound file ${path} was not found. Copy the whole audio folder next to index.html, then refresh the page with Ctrl+Shift+R.`
        :`The sound file ${path} could not be played (${why}). Refresh the page with Ctrl+Shift+R and try again.`};
    }
    if(kind==='phoneme')return {ok:false,source:null,synthetic:false,code:'phoneme-no-audio',notice:PHONEME_NOTE};
    if(kind!=='word'&&kind!=='sentence'||!String(text??'').trim())return {ok:false,source:null,synthetic:false,code:'bad-request',notice:'Nothing to play for this item.'};
    const st=status(accent);
    if(st.code==='no-speech')return {ok:false,source:null,synthetic:false,code:st.code,notice:st.message};
    try{await say(text,btn,accent,rate)}catch{return {ok:false,source:null,synthetic:false,code:'speech-failed',notice:'Speech could not play. Try again or read the text.'}}
    return {ok:true,source:'speech',synthetic:true,code:st.code,notice:st.level==='ok'?SYNTH_NOTE:`${st.message} ${SYNTH_NOTE}`};
  }
  return {status,play,stop};
}

export const audio=createAudio();
