// Progress & Analytics, Step 1B: period filter helpers. Pure, no storage. The selected period lives only in memory (never saved).
export const dayKey=ms=>new Date(ms).toLocaleDateString('en-CA'); // local date key, same as the Dashboard, Study Planner and analytics-core
export const shift=(key,n)=>{const [y,m,d]=key.split('-').map(Number);return dayKey(new Date(y,m-1,d+n))};
export const RANGES=[{key:'7',label:'7 Days',days:7},{key:'30',label:'30 Days',days:30},{key:'all',label:'All Time',days:null}];
export const rangeKey=r=>RANGES.some(x=>x.key===String(r))?String(r):'all';

// Window of local days ending today (inclusive). prev = the equally long block right before it (null for All Time: nothing to compare with).
export function windowFor(range,now){
  const r=RANGES.find(x=>x.key===rangeKey(range)),end=dayKey(now);
  if(!r.days)return {key:'all',label:r.label,days:null,start:null,end,prev:null};
  const start=shift(end,-(r.days-1));
  return {key:r.key,label:r.label,days:r.days,start,end,prev:{start:shift(start,-r.days),end:shift(start,-1)}};
}
// day = 'YYYY-MM-DD' or null (unknown date). All Time keeps everything, including rows whose date cannot be read; 7/30 Days keep only dated rows inside the window.
export const inWin=(day,w)=>w.start===null?true:typeof day==='string'&&day>=w.start&&day<=w.end;
export const inPrev=(day,w)=>!!w.prev&&typeof day==='string'&&day>=w.prev.start&&day<=w.prev.end;

const MON={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
// ISO strings (attempts.date) or the Band Score Engine's saved label ("19 Dec 2026, 10:30", en-GB medium; "Sept" is accepted). null = unreadable.
export function parseStamp(v){
  if(typeof v!=='string')return null;const s=v.trim();
  const iso=s.match(/^(\d{4})-(\d{2})-(\d{2})$/);if(iso){const t=new Date(+iso[1],+iso[2]-1,+iso[3]).getTime();return Number.isNaN(t)?null:t}
  if(/^\d{4}-\d{2}-\d{2}T/.test(s)){const t=Date.parse(s);return Number.isNaN(t)?null:t}
  const m=s.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\.?\s+(\d{4})(?:,?\s+(\d{1,2}):(\d{2}))?/);if(!m)return null;
  const mo=MON[m[2].slice(0,3).toLowerCase()];if(mo===undefined)return null;
  const t=new Date(+m[3],mo,+m[1],+(m[4]||0),+(m[5]||0)).getTime();return Number.isNaN(t)?null:t;
}
export const dayOf=v=>{const t=parseStamp(v);return t===null?null:dayKey(t)};
