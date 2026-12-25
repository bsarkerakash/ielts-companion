// Text-to-speech shared by Vocabulary Bank and Grammar Academy.
// Android app: the WebView has no speechSynthesis, so the native Capacitor TextToSpeech plugin is used.
// Website: the browser's speechSynthesis.
const native=()=>globalThis.Capacitor?.isNativePlatform?.()?globalThis.Capacitor.Plugins?.TextToSpeech:null;
const web=typeof speechSynthesis!=='undefined'&&typeof SpeechSynthesisUtterance!=='undefined';
export const canSpeak=!!native()||web;
export const getAccent=()=>{try{return localStorage.getItem('vocabAccent')==='en-GB'?'en-GB':'en-US'}catch{return 'en-US'}};
export const setAccent=a=>{try{localStorage.setItem('vocabAccent',a)}catch{}};

// Symbols used in grammar text are turned into words or pauses.
const clean=s=>String(s??'').replace(/\s*→\s*/g,', ').replace(/\s*\+\s*/g,' plus ').replace(/\s+\/\s+|(?<=[a-z])\/(?=[a-z])/gi,' or ').replace(/_{2,}/g,' blank ').replace(/\s+/g,' ').trim();
// One sentence at a time: some browsers cut off long utterances.
const split=s=>s.match(/.+?(?:[.!?]+["”’)]*(?=\s|$)|$)/g)?.map(x=>x.trim()).filter(Boolean)||[];

// release: the Android plugin's stop() drops pending requests without settling them, so stop() ends the wait itself.
let run=0,active=null,keep=null,release=null;
const mark=(b,on)=>{b?.classList.toggle('on',on);if(b?.hasAttribute('aria-pressed'))b.setAttribute('aria-pressed',on)};
const fail=()=>{const h=document.querySelector('#toasts');if(!h)return;const e=document.createElement('div');e.className='toast err';
  e.textContent=native()?'Voice could not play. Check that an English voice is installed in Android Settings, under Text-to-speech.':'Voice could not play in this browser.';h.append(e);setTimeout(()=>e.remove(),5000)};

export function stop(){
  run++;mark(active,false);active=null;release?.();release=null;
  const n=native();
  if(n)n.stop().catch(()=>{});else if(web)speechSynthesis.cancel();
}

// Android: the plugin only calls tts.setLanguage(), which many engines ignore (they keep their default voice, often en-US or the
// phone's own region). So a voice is chosen by index from getSupportedVoices() and sent with every request, for BOTH accents.
let nvoices=null,nload=null;
const tag=v=>String(v?.lang||'').replace('_','-').toLowerCase();
export const loadNativeVoices=()=>{
  const n=native();if(!n?.getSupportedVoices)return Promise.resolve([]);
  if(nvoices?.length)return Promise.resolve(nvoices);
  return nload||(nload=n.getSupportedVoices().then(r=>nvoices=r?.voices||[],()=>[]).finally(()=>{nload=null}));
};
// Index of the best voice for an accent: exact en-GB / en-US, local (offline) voices first. -1 = none installed.
export const pickVoice=(voices,lang)=>{
  const want=String(lang).toLowerCase();let best=-1;
  (voices||[]).forEach((v,i)=>{if(tag(v)!==want)return;if(best<0||(v.localService&&!voices[best].localService))best=i});
  return best;
};
// true / false once the voice list is known, null while it is not.
export const nativeHas=lang=>nvoices?.length?pickVoice(nvoices,lang)>=0:null;
const sayNative=async(n,text,lang,rate,id)=>{
  const vs=await loadNativeVoices(),i=pickVoice(vs,lang);
  if(id!==run)return; // stopped while the voice list was loading
  const go=(l,voice)=>n.speak({text,lang:l,rate,...(voice>=0?{voice}:{})});
  try{await go(lang,i)}
  catch(e){if(id!==run)return;if(lang==='en-US')throw e;await go('en-US',pickVoice(vs,'en-US'))} // accent not installed: American instead
};
if(native())loadNativeVoices(); // warm the voice list
const sayWeb=(text,lang,rate)=>new Promise((res,rej)=>{
  const u=keep=new SpeechSynthesisUtterance(text),vs=speechSynthesis.getVoices();u.lang=lang;u.rate=rate;
  const m=vs.find(x=>x.lang.replace('_','-')===lang)||vs.find(x=>x.lang.toLowerCase().startsWith('en'));if(m)u.voice=m;
  u.onend=res;u.onerror=e=>['canceled','interrupted'].includes(e.error)?res():rej(e);
  speechSynthesis.speak(u);
});

// Reads a string, or a list of strings, aloud. Pressing the button that is already playing stops it.
// rate is optional (Pronunciation shadowing speed); every other caller keeps the .9 default.
export async function speak(text,btn,lang=getAccent(),rate=.9){
  if(!(rate>=.5&&rate<=1.5))rate=.9;
  const parts=[text].flat().flatMap(t=>split(clean(t)));
  const again=btn&&btn===active;
  if(!canSpeak||!parts.length)return;
  stop();if(again)return;
  const id=run,n=native(),stopped=new Promise(r=>release=r);active=btn;mark(btn,true);
  try{
    for(const p of parts){if(id!==run)return;await(n?Promise.race([sayNative(n,p,lang,rate,id),stopped]):sayWeb(p,lang,rate))}
  }catch{if(id===run)fail()}
  if(id===run){mark(btn,false);active=null}
}

if(typeof document!=='undefined'){
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  addEventListener('hashchange',stop);addEventListener('popstate',stop);addEventListener('pagehide',stop);
}
