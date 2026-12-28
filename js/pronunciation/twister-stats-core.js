// Tongue Twisters: pure summaries for the Practice Library and My Performance (no DOM, no storage).
import {WINDOWS} from './tongue-twisters-store.js';
import {parFor,tier} from './twister-arena-core.js';

export const STAGES=['New','Practising','Cleared','Mastered'];
// From personal bests (kept for good), not from the capped history.
// New: never run. Practising: run, par not yet reached. Cleared: par reached for at least one round length. Mastered: for all three.
export function stage(t,data){
  const best=data.personalBests[t.id]||{}, met=WINDOWS.filter(s=>best[s]&&best[s].reps>=parFor(t,s)).length;
  if(met===WINDOWS.length)return 'Mastered';
  if(met)return 'Cleared';
  return data.progression[t.id]||Object.keys(best).length?'Practising':'New';
}

const norm=s=>String(s??'').normalize('NFC').toLowerCase().replace(/[\/\[\]]/g,'').replace(/’/g,"'").trim();
export function filterLibrary(list,data,{q='',level='all',mastery='all'}={},symbols={}){
  const n=norm(q);
  return list.filter(t=>(level==='all'||t.difficulty===level)&&(mastery==='all'||stage(t,data)===mastery)
    &&(!n||[t.text,t.ipaFocus,t.articulationTip,...t.commonMistakes,...t.targetSounds.map(id=>symbols[id]||'')].some(x=>norm(x).includes(n)))).map(t=>t.id);
}

const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
// Everything about the saved runs (at most 50) that pass the round-length and level filters.
export function performance(list,data,{seconds='all',level='all'}={}){
  const byId=new Map(list.map(t=>[t.id,t])), last=new Map(), all=[];
  for(const a of data.attemptHistory){ // oldest first, so `last` is always the previous run of the same twister and length
    const t=byId.get(a.twisterId);if(!t)continue;
    const key=a.twisterId+':'+a.seconds, prev=last.get(key), par=parFor(t,a.seconds);
    last.set(key,a);
    all.push({...a,twister:t,par,rating:tier(a.reps,par),clarity:data.selfAssessments[a.id]?.rating||null,change:prev?a.reps-prev.reps:null,previous:prev?prev.reps:null});
  }
  const runs=all.filter(r=>(seconds==='all'||r.seconds===seconds)&&(level==='all'||r.twister.difficulty===level)).reverse();
  const groups=new Map();
  for(const r of runs){const g=groups.get(r.twisterId)||{twister:r.twister,ratios:[]};g.ratios.push(r.reps/r.par);groups.set(r.twisterId,g)}
  const ranked=[...groups.values()].map(g=>({twister:g.twister,runs:g.ratios.length,pct:Math.round(mean(g.ratios)*100)})).sort((a,b)=>b.pct-a.pct||b.runs-a.runs);
  const differ=ranked.length>1&&ranked[0].pct!==ranked[ranked.length-1].pct;
  const clarity={'needs-improvement':0,fair:0,clear:0,unrated:0};
  for(const r of runs)clarity[r.clarity||'unrated']++;
  const bests=list.filter(t=>data.personalBests[t.id]&&(level==='all'||t.difficulty===level))
    .map(t=>({twister:t,best:data.personalBests[t.id]})).filter(x=>seconds==='all'||x.best[seconds]);
  return {
    runs,bests,clarity,
    count:runs.length,
    avgPct:runs.length?Math.round(mean(runs.map(r=>r.reps/r.par))*100):null,
    cleared:runs.filter(r=>r.reps>=r.par).length,
    avgReps:WINDOWS.map(s=>({seconds:s,avg:mean(runs.filter(r=>r.seconds===s).map(r=>r.reps))})).filter(x=>x.avg!==null),
    best:ranked[0]||null,
    hardest:differ?ranked[ranked.length-1]:null
  };
}
