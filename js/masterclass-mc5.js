// Listening Class 05 (Multiple Choice): overview, distractor map, mechanics, worked examples and recap. Nothing is saved.
import {BENCH} from './masterclass-benchmark.js';

const ROWS=[
 ['Just mentioned','Don’t auto-pick','“<strong>We looked at A, B, and C</strong>…”','Hearing an option’s name only means it <strong>entered the conversation</strong>; verify whether it answers the exact question.'],
 ['Rejected / pivot','Cross it out or track override','“Not A anymore—<strong>actually</strong>, let’s book B.”','Speakers often self-correct with a <strong>pivot word</strong> rather than a blunt rejection.'],
 ['Past plan','Check the present','“Earlier I thought C, <strong>now it’s B</strong>.”','Outdated intentions are classic traps; anchor to the <strong>current decision</strong>.'],
 ['Other person','Match the subject','“Tom wants A, <strong>Sarah prefers B</strong>.”','Confirm <strong>whose opinion</strong>, reason, or action the question stem asks about.']];
const CARDS=[
 ['Stem','Find the <strong>exact focus</strong>: main reason, first step or biggest problem, and whose it is.','Words such as “main”, “first”, “finally” and “the woman” decide which of several true statements is the answer.','“What does the man decide to do first?” What two limits are in this stem?','It must be the man’s decision, and the first action.'],
 ['Options','Summarise each option in <strong>two or three words</strong> and <strong>predict a paraphrase</strong>.','For “cost of travel”, listen for fare, expensive or afford. A speaker rarely repeats the option as printed.','Paraphrase “The library closes too early.”','For example: “I can’t study there in the evenings.”'],
 ['Two answers','For “Choose TWO”, <strong>order does not matter</strong>, but each letter needs <strong>its own confirmation</strong>.','Keep a mark beside every option: yes, no or undecided. Each correct letter normally earns one mark.','“We need a projector. Chairs? They’re there already. Oh, and a microphone.” Which two are needed?','Projector and microphone.']];
const ICONS={Stem:'M6 3h9l4 4v14H6zM9 12h7M9 16h7',Options:'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01','Two answers':'M5 5h14v15H5zM8 3v4M16 3v4M5 10h14'};
const cue=t=>`<mark class="mc5-cue">${t}</mark>`;
const ex=(title,q,script,why,take)=>({title,steps:[['Question and options',q],['Transcript with cues',script]],reveal:[['Option by option',`<ul>${why.map(w=>`<li>${w}</li>`).join('')}</ul>`],['Examiner takeaway',take]],summary:'Show answer and breakdown'});

export function mc5(LESSONS){
  const L=LESSONS['listening-5'];
  L.examples=[
   ex('Worked example 1: main problem','What was the <b>main</b> problem with the trip?<br>A cost<br>B weather<br>C transport',
    `“It ${cue('wasn’t')} cheap, and it rained on the second day, ${cue('but')} what ${cue('really')} spoiled it was the coach breaking down.”`,
    ['A is wrong: the trip was expensive (“wasn’t cheap”), but <strong>that is not called the main problem</strong>.','B is wrong: the rain happened, but it comes before “but” and <strong>is outranked</strong>.','<b>C is correct:</b> “what really spoiled it” matches “main problem”, and the coach is transport.'],
    'Several options can be true; only one answers the word “main”.'),
   ex('Worked example 2: a changed plan','Which activity will the woman book?<br>A kayaking<br>B cycling tour<br>C cooking class',
    `“I was ${cue('going to')} book kayaking, and Sam’s keen on the cooking class. ${cue('Actually')}, after seeing the forecast, I’ll take the bikes ${cue('instead')}.”`,
    ['A is wrong: it was a <strong>past plan</strong>, replaced after “actually”.','<b>B is correct:</b> “take the bikes” is her <strong>current choice</strong>, paraphrasing “cycling tour”.','C is wrong: it is Sam’s interest, not the woman’s booking.'],
    'Follow the named person to the final decision.'),
   ex('Worked example 3: Choose TWO','Which <b>TWO</b> improvements will the club make?<br>A new lighting<br>B more lockers<br>C longer opening hours<br>D a café<br>E online booking',
    `“Members asked for a café, ${cue('but')} there’s no space for one. Booking online is definitely going ahead. Lockers were ${cue('last year’s')} project. ${cue('Oh, and')} we’ve agreed to replace the lights.”`,
    ['<b>A is correct:</b> “agreed to replace the lights” confirms new lighting.','B is wrong: lockers belong to last year.','C is wrong: opening hours are never discussed.','D is wrong: requested, then ruled out for lack of space.','<b>E is correct:</b> booking online is “definitely going ahead”.','Write A and E in either order. <strong>Both are needed for both marks</strong>, and the second one can come late.'],
    'Do not stop listening after the first confirmed choice.')];
  L.booster='Eliminate clearly rejected options, but watch for soft pivots (“actually”, “instead”, “on second thoughts”) before locking in an answer.';
  L.trap='Exact words in the audio do not prove an answer; match meaning and paraphrase.';
  const points=['Read the stem for the focus and the person.','Wait for the final, confirmed meaning, not the first matching word.','For “Choose TWO”, confirm both letters; order does not matter.'];
  L.takeaway=points.join(' ');
  const sec=(name,cls,html)=>`<div class="mc-sec ${cls}" data-sec="${name}" tabindex="-1">${html}</div>`;
  BENCH['listening-5']={
   body:sec('Introduction','mc-intro',`<h3>Section 1: Overview</h3><p>${L.intro}</p><p class="mc5-hint"><b>Click a distractor type to see what to do when you hear it.</b></p><div class="mc5-map">${ROWS.map(([a,b,e,w],i)=>`<div class="mc5-item"><button type="button" data-mc5="row" aria-expanded="false" aria-controls="mc5-${i}"><b>${a}</b><span>→ ${b}</span></button><div class="mc5-body" id="mc5-${i}" hidden><p><b>You hear</b>${e}</p><p><b>Why</b>${w}</p></div></div>`).join('')}</div>`)
    +sec('Core mechanics','',`<h3>Section 2: Core mechanics</h3><div class="mc-terms mc5-cards">${CARDS.map(([t,s,more,q,a])=>`<div><dt><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[t]}"/></svg>${t}</dt><dd>${s}<details name="mc5-card"><summary>More and try it</summary><p>${more}</p><p><b>Try it:</b> ${q}</p><details><summary>Check</summary><p>${a}</p></details></details></dd></div>`).join('')}</div>`),
   remember:sec('Remember','',`<h3>Remember</h3><ul>${points.map(p=>`<li>${p}</li>`).join('')}</ul><button type="button" class="alt" data-mc5="practice">Go to Practice</button>`)};
}

globalThis.document?.addEventListener('click',e=>{
  const b=e.target.closest?.('[data-mc5]');if(!b)return;
  if(b.dataset.mc5==='practice')return document.querySelector('.mc-bar [data-view="practice"]')?.click();
  const open=b.getAttribute('aria-expanded')!=='true'; // a second click closes the row
  for(const x of b.closest('.mc5-map').querySelectorAll('button')){
    const on=open&&x===b;x.setAttribute('aria-expanded',on);x.nextElementSibling.hidden=!on;
  }
});
