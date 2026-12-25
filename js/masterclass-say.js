// Spoken lesson summary for the Masterclass header. Speech itself lives in speech.js (shared with Vocabulary and Grammar).
import {canSpeak,speak,stop,getAccent,setAccent} from './speech.js';

const ENT={amp:'and',lt:'less than',gt:'more than',nbsp:' ',quot:'"','#39':"'"};
const clean=s=>String(s??'').replace(/<[^>]*>/g,' ').replace(/&(amp|lt|gt|nbsp|quot|#39);/g,(m,k)=>ENT[k])
  .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'').replace(/[*_`#•✓✔★☆→]+/g,' ').replace(/\s+/g,' ').trim();
const sentence=s=>{const t=clean(s);return !t||/[.!?]["”’)]*$/.test(t)?t:t+'.'};

export const summaryText=(c,L)=>[
  `${c.track} class ${c.no}: ${c.title}`,
  L.intro,
  L.takeaway&&`Remember: ${clean(L.takeaway)}`,
  L.trap&&`Common trap: ${clean(L.trap)}`
].filter(Boolean).map(sentence).filter(Boolean);

const ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path class="p" d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 010 6M18.500 6.500a8 8 0 010 11"/><path class="s" d="M7 7h10v10H7z"/></svg>';
const accentText=()=>getAccent()==='en-GB'?'UK voice':'US voice';

export const sayBar=()=>canSpeak
  ?`<div class="mc-say-bar"><button type="button" class="mc-say" data-say><span class="mc-say-ic">${ICON}</span><span class="idle">Listen to summary</span><span class="busy">Playing · Stop</span></button><button type="button" class="mc-accent" data-accent title="Change voice accent">${accentText()}</button></div>`
  :'<p class="mc-say-bar mc-say-off">Audio summary is not available: this browser has no speech support.</p>';

// Returns true when the click belonged to the audio controls.
export function sayClick(b,c,L){
  if('say' in b.dataset){speak(summaryText(c,L),b);return true}
  if('accent' in b.dataset){stop();setAccent(getAccent()==='en-GB'?'en-US':'en-GB');b.textContent=accentText();return true}
  return false;
}
