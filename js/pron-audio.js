// Pronunciation Academy audio helper (shared by every Pronunciation tab).
// Order: 1) bundled local audio for this item, 2) browser/native speech for WORDS and SENTENCES only, 3) a clear notice.
// Isolated IPA phonemes are never sent to speech synthesis: generated speech is not a reliable model for a bare sound.
// No audio files are shipped yet, so BUNDLED is empty; add entries only for files that really exist in the app.
// Accent: the same localStorage setting the Vocabulary and Grammar voices use (js/speech.js, key "vocabAccent").
import {canSpeak,speak,stop as stopSpeech,getAccent,setAccent} from './speech.js';
export {getAccent,setAccent};

export const ACCENTS={'en-GB':'British','en-US':'American'};
// id -> {'en-GB'?:path,'en-US'?:path,any?:path}; paths are relative to index.html, and each file must also be listed in sw.js FILES.
export const BUNDLED={};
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
    if(native())return accent==='en-GB'
      ?{code:'native',level:'info',message:'Using the Android text-to-speech voice. If a British voice is not installed, American English is used.'}
      :{code:'ok',level:'ok',message:'American English voice is ready.'};
    const vs=voices();
    if(!vs.length)return {code:'voices-pending',level:'info',message:'Voices are still loading.'};
    const lang=v=>String(v.lang||'').replace('_','-');
    if(vs.some(v=>lang(v)===accent))return {code:'ok',level:'ok',message:`${name} English voice is ready.`};
    const en=vs.find(v=>lang(v).toLowerCase().startsWith('en'));
    return en?{code:'accent-fallback',level:'warn',message:`No ${name} English voice found; using “${en.name}” instead.`}
             :{code:'no-english-voice',level:'warn',message:'No English voice is installed, so speech may not sound English. Install one in your device’s text-to-speech settings.'};
  }

  function playClip(path,rate){
    return new Promise(res=>{
      if(!Aud)return res(false);
      let a;try{a=new Aud(path)}catch{return res(false)}
      if(rate)try{a.playbackRate=rate}catch{}
      clip=a;a.onended=()=>res(true);a.onerror=()=>res(false);
      Promise.resolve(a.play()).catch(()=>res(false));
    });
  }
  function stop(){if(clip){try{clip.pause()}catch{}clip=null}halt()}

  // item: {id, kind:'word'|'sentence'|'phoneme', text?, accent?, btn?, rate?}  (rate: optional speech speed, e.g. 0.75 or 1; omitted = the shared default)
  // Returns {ok, source:'bundled'|'speech'|null, synthetic, code, notice}; it never throws.
  async function play(item){
    const {id,kind,text,btn,rate}=item||{},accent=ACCENTS[item?.accent]?item.accent:getAccent();
    const path=id?bundledPath(id,accent,table):null;
    if(path&&await playClip(path,rate))return {ok:true,source:'bundled',synthetic:false,code:'bundled',notice:''};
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
