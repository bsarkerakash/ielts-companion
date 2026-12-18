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

let run=0,active=null,keep=null;
const mark=(b,on)=>{b?.classList.toggle('on',on);if(b?.hasAttribute('aria-pressed'))b.setAttribute('aria-pressed',on)};
const fail=()=>{const h=document.querySelector('#toasts');if(!h)return;const e=document.createElement('div');e.className='toast err';
  e.textContent=native()?'Voice could not play. Check that an English voice is installed in Android Settings, under Text-to-speech.':'Voice could not play in this browser.';h.append(e);setTimeout(()=>e.remove(),5000)};

export function stop(){
  run++;mark(active,false);active=null;
  const n=native();
  if(n)n.stop().catch(()=>{});else if(web)speechSynthesis.cancel();
}

const sayNative=async(n,text,lang,rate)=>{
  try{await n.speak({text,lang,rate})}
  catch(e){if(lang==='en-US')throw e;await n.speak({text,lang:'en-US',rate})} // accent not installed
};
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
  const id=run,n=native();active=btn;mark(btn,true);
  try{
    for(const p of parts){if(id!==run)return;await(n?sayNative(n,p,lang,rate):sayWeb(p,lang,rate))}
  }catch{if(id===run)fail()}
  if(id===run){mark(btn,false);active=null}
}

if(typeof document!=='undefined'){
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  addEventListener('hashchange',stop);addEventListener('popstate',stop);
}
