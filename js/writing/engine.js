// Pure rules for the writing editor: timer, word status, undo history, text export. No DOM, so Node tests can run it.
import {countWords} from './store.js';

/* ---------- timer (timestamps only: nothing depends on how often the screen ticks) ---------- */
export const newTimer=(type,limitSeconds=0,now=Date.now())=>({type,limitSeconds:type==='exam'||type==='countdown'?limitSeconds:0,startedAt:now,accumulatedMs:0,runningSince:type==='none'?0:now,lastSeenAt:now,warned:[]});
export const elapsedMs=(t,now=Date.now())=>t?t.accumulatedMs+(t.runningSince?Math.max(0,now-t.runningSince):0):0;
export const remainingMs=(t,now=Date.now())=>t?.limitSeconds?Math.max(0,t.limitSeconds*1000-elapsedMs(t,now)):Infinity;
export const expired=(t,now=Date.now())=>!!t?.limitSeconds&&remainingMs(t,now)===0;
export const pause=(t,now=Date.now())=>t.type==='exam'||!t.runningSince?t:{...t,accumulatedMs:elapsedMs(t,now),runningSince:0}; // an exam clock cannot be paused
export const resume=(t,now=Date.now())=>t.type==='none'||t.runningSince?t:{...t,runningSince:now};
// A practice clock that was never paused (app killed) counts only up to the last time the app was seen.
export const restore=(t,now=Date.now())=>t.type==='exam'?t:resume(pause(t,Math.min(now,t.lastSeenAt||now)),now);
export const WARN_AT=[600,300];
// Warnings that have just come due. Short sessions skip warnings that would fire immediately.
export function dueWarnings(t,now=Date.now()){
  const left=remainingMs(t,now)/1000;
  return left>0?WARN_AT.filter(s=>t.limitSeconds>s&&left<=s&&!t.warned.includes(s)):[];
}
export const clock=ms=>{const s=Math.ceil(ms/1000),h=Math.floor(s/3600),p=n=>String(n).padStart(2,'0');return (h?h+':'+p(Math.floor(s/60)%60):p(Math.floor(s/60)))+':'+p(s%60)};

/* ---------- word count ---------- */
// "Healthy range" is Companion guidance, not an IELTS rule. Going past it is never penalised.
export const HEALTHY={task1:[165,220],task2:[265,330]};
export function wordStatus(text,task,min){
  const n=countWords(text),[lo,hi]=HEALTHY[task];
  const [key,label]=n<min?['below','Below minimum']:n>=lo&&n<=hi?['healthy','Healthy working range']:['met','Minimum achieved'];
  return {n,key,label};
}

/* ---------- undo / redo (one per answer, so switching tasks keeps each history) ---------- */
export function createHistory(initial='',limit=200){
  let items=[{v:initial,c:initial.length}],i=0,at=0,open=false;
  return {
    record(v,c=v.length,now=Date.now()){
      if(v===items[i].v)return;
      // typing in one burst is one undo step; a space, newline or large change starts a new step
      const merge=open&&i===items.length-1&&now-at<1000&&Math.abs(v.length-items[i].v.length)===1&&!/\s/.test(v[c-1]||' ');
      if(merge)items[i]={v,c};else{items=items.slice(0,i+1);items.push({v,c});if(items.length>limit)items.shift();i=items.length-1}
      at=now;open=true;
    },
    undo(){open=false;return i>0?items[--i]:null},
    redo(){open=false;return i<items.length-1?items[++i]:null},
    get canUndo(){return i>0},get canRedo(){return i<items.length-1},
  };
}

export const PLAN_FIELDS={
  task1:[['intro','Introduction'],['overview','Overview'],['body1','Body Paragraph 1'],['body2','Body Paragraph 2']],
  task2:[['intro','Introduction / Thesis'],['arg1','Main Argument 1'],['arg2','Main Argument 2'],['examples','Supporting Examples'],['conclusion','Conclusion']],
};
export const exportText=(tasks,responses)=>tasks.map(t=>{
  const a=responses[t.id]?.text||'';
  return `IELTS Academic Writing ${t.task==='task1'?'Task 1':'Task 2'} (write at least ${t.minWords} words)\n\nQUESTION\n${t.promptText}\n${t.visualAsset?.data?`\nDATA SHOWN IN THE VISUAL\n${[t.visualAsset.data.columns,...t.visualAsset.data.rows].map(r=>r.join(' | ')).join('\n')}\n`:t.visualAsset?'\n[A chart or diagram was attached to this question. Attach the image separately.]\n':''}\nMY RESPONSE (${countWords(a)} words)\n${a||'[no answer written]'}`;
}).join('\n\n----------\n\n');
