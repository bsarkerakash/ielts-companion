// Tongue Twisters Challenge Arena: pure rules (no DOM, no storage, clock and random injected). Tested in Node.
export const POOLS=[['all','All'],['beginner','Beginner'],['intermediate','Intermediate'],['advanced','Advanced'],['marathon','Marathon']];
export const TIERS=['Warming Up','Steady','Sharp','Razor-Sharp'];

export const inPool=(list,pool)=>pool==='all'?list:list.filter(t=>t.difficulty===pool);
// Random twister from the pool, never the one already showing (unless it is the only one).
export function pickTwister(list,pool,lastId,random=Math.random){
  const all=inPool(list,pool), rest=all.filter(t=>t.id!==lastId), from=rest.length?rest:all;
  return from[Math.min(from.length-1,Math.floor(random()*from.length))]||null;
}
export const parFor=(t,seconds)=>t['par'+seconds];
// App rating from the rep count against par: under half, under par, par to 1.3x, 1.3x and above.
export function tier(reps,par){const r=reps/par;return TIERS[r>=1.3?3:r>=1?2:r>=.5?1:0]}

// One round. status: 'idle' | 'running' | 'paused' | 'done'. Time left comes from timestamps, never from counting ticks.
// pause('auto') (page or sub-tab hidden) is the only pause that autoResume() undoes; a pause the learner chose stays.
export function createRound(seconds=30,now=Date.now){
  let status, left, endAt, reps, auto;
  const reset=(s=seconds)=>{seconds=s;status='idle';left=s*1000;endAt=0;reps=0;auto=false};
  reset();
  const msLeft=()=>status==='running'?Math.max(0,endAt-now()):left;
  // Returns true once, on the call that finds the time has run out.
  const tick=()=>{if(status!=='running'||msLeft()>0)return false;status='done';left=0;return true};
  const run=()=>{status='running';auto=false;endAt=now()+left};
  const start=()=>{if(status!=='idle'&&status!=='paused')return false;run();return true};
  const pause=why=>{
    if(status==='paused'&&why!=='auto')auto=false;
    if(status!=='running'||msLeft()<=0)return false;
    left=msLeft();status='paused';auto=why==='auto';return true;
  };
  const autoResume=()=>{if(status!=='paused'||!auto)return false;run();return true};
  const add=()=>{if(status!=='running'||msLeft()<=0)return false;reps=Math.min(999,reps+1);return true};
  const undo=()=>{if((status!=='running'&&status!=='paused')||reps<1||(status==='running'&&msLeft()<=0))return false;reps--;return true};
  const setReps=n=>{if(status!=='done'||!Number.isInteger(n)||n<0||n>999)return false;reps=n;return true};
  return {setReps,reset,start,pause,autoResume,add,undo,tick,msLeft,get status(){return status},get reps(){return reps},get seconds(){return seconds}};
}
