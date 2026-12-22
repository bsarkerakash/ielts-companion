// Vocabulary Bank > Band Upgrades, Step 3: pure helpers for the overview, topic cards, search/filters and session picking.
// No DOM, no storage, no network. Everything is derived from the dataset + the saved progress object (never seeded or invented).
import {streakFrom,dayKeyOf} from './vocab-upgrades-days.js';
import {isDue,isWeak,weakIds,pickWeak,normStatus,dueLabel} from './vocab-upgrades-srs.js';
export {isDue,isWeak,weakIds,pickWeak,dueLabel};
export const DAILY_TARGET=5;
export const TOPIC_LABELS={Education:'Education',Environment:'Environment',Technology:'Technology',Health:'Health',Society:'Society',Economy:'Economy & Employment',Culture:'Culture & Tradition',Government:'Government & Public Policy',Science:'Science & Innovation','Daily Life':'Daily Life & General Opinions'};
export const topicLabel=t=>TOPIC_LABELS[t]||t;
export const MASTERY=[['new','New'],['learning','Learning'],['review_later','Review Later'],['mastered','Mastered']];
export const masteryLabel=s=>(MASTERY.find(m=>m[0]===s)||MASTERY[0])[1];
export const statusOf=(progress,id)=>normStatus(progress?.[id]?.status);
// Learned = studied at least once (status Learning, Review Later or Mastered). Due = studied and nextReviewAt has arrived (Step 5A; Mastered items come due too).
// Weak = Review Later, or missed 2+ times and not Mastered (recall misses + wrong drill answers). Streak = consecutive local days with a real review (activity days + lastReviewedAt days).
// Days on which a word was really reviewed: the saved activity map plus every row's lastReviewedAt (local day). Manual status marks are not reviews.
export function reviewDays(state){
  const out={};for(const [d,ids] of Object.entries(state?.activity||{}))if(Array.isArray(ids)&&ids.length)out[d]=ids;
  for(const [id,r] of Object.entries(state?.progress||{})){const t=Date.parse(r?.lastReviewedAt);if(Number.isNaN(t))continue;const k=dayKeyOf(new Date(t));(out[k]=out[k]||[]).includes(id)||out[k].push(id)}
  return out;
}
export function overview(items,state,now=Date.now()){
  const p=state?.progress||{},act=state?.activity||{},errs=state?.drills?.errors||{};let learned=0,mastered=0,due=0,weak=0;
  for(const u of items){const r=p[u.id];if(isWeak(r,errs[u.id]))weak++;if(!r)continue;const st=normStatus(r.status);if(st!=='new')learned++;if(st==='mastered')mastered++;if(isDue(r,now))due++}
  const today=dayKeyOf(new Date(now)),todayIds=(act[today]||[]).filter(id=>items.some(u=>u.id===id));
  return {total:items.length,learned,mastered,due,weak,target:DAILY_TARGET,todayDone:todayIds.length,streak:streakFrom(reviewDays(state),new Date(now))};
}
export function topicSummaries(items,progress,order){
  return order.map(t=>{const list=items.filter(u=>u.topic===t);let learned=0;for(const u of list)if(statusOf(progress,u.id)!=='new')learned++;
    return {topic:t,label:topicLabel(t),count:list.length,learned,pct:list.length?Math.round(learned/list.length*100):0}});
}
const norm=s=>String(s??'').toLowerCase().normalize('NFC');
export const defaultFilters=()=>({q:'',topic:'All',skill:'All',mastery:'All',difficulty:'All',fav:false,weak:false});
export const filtersActive=f=>!!(f.q?.trim()||f.topic!=='All'||f.skill!=='All'||f.mastery!=='All'||f.difficulty!=='All'||f.fav||f.weak);
// Live match across commonWord, upgradeWord, alternatives and the Bengali meaning (case-insensitive; every typed term must match somewhere).
export function matches(u,f,progress,drills){
  const st=statusOf(progress,u.id);
  if(f.topic!=='All'&&u.topic!==f.topic)return false;
  if(f.skill!=='All'&&u.skills!==f.skill)return false;
  if(f.difficulty!=='All'&&u.difficulty!==f.difficulty)return false;
  if(f.mastery!=='All'&&st!==f.mastery)return false;
  if(f.fav&&!progress?.[u.id]?.bookmarked)return false;
  if(f.weak&&!isWeak(progress?.[u.id],drills?.errors?.[u.id]))return false;
  const terms=norm(f.q).split(/\s+/).filter(Boolean);
  if(terms.length){const hay=norm([u.commonWord,u.upgradeWord,...(u.alternatives||[]),u.bengali].join(' \n '));if(!terms.every(t=>hay.includes(t)))return false}
  return true;
}
export const filterItems=(items,f,progress,drills)=>items.filter(u=>matches(u,f,progress,drills));
// Short Bengali gloss for the collapsed row: the text before the first sentence stop (full text stays in the drawer).
export function gloss(bn){const s=String(bn??'').trim();const i=s.search(/[\u0964.]/);return (i>0?s.slice(0,i):s).trim()}
// Pick up to `size` unique ids for a session: due first (earliest review date first), then New, then Learning; dataset order inside each group. Not-yet-due Review Later/Mastered last.
export function pickSession(items,progress,{topic='All',size=5,now=Date.now()}={}){
  const pool=items.filter(u=>topic==='All'||u.topic===topic);
  const rank=u=>{const r=progress?.[u.id],s=normStatus(r?.status);if(isDue(r,now))return 0;if(s==='new')return 1;if(s==='learning')return 2;return 3};
  const when=u=>{const t=Date.parse(progress?.[u.id]?.nextReviewAt);return Number.isNaN(t)?0:t};
  return pool.map((u,i)=>({u,i,r:rank(u)})).sort((a,b)=>a.r-b.r||(a.r===0?when(a.u)-when(b.u):0)||a.i-b.i).slice(0,size).map(x=>x.u.id);
}
// A saved session is only offered when every id still exists in the dataset (otherwise it is ignored, never shown half-broken).
export function liveSession(session,items){
  const q=session?.queueIds;if(!Array.isArray(q)||!q.length)return null;
  const map=new Map(items.map(u=>[u.id,u])),list=q.map(id=>map.get(id)).filter(Boolean);
  return list.length===q.length?{...session,items:list}:null;
}
// ---- Step 4A: learning card helpers -------------------------------------------------------------------------------------------------
// The status a rating produces. Opening a card never changes status. "I Got It" needs two successes to reach Mastered: New/Review Later -> Learning, Learning/Mastered -> Mastered.
// `from` is the status the word had when it was first rated in this session, so re-rating a card never double-promotes it.
// Step 5A: superseded by the spaced-repetition rules (vocab-upgrades-srs.js applyRecall); kept only so old imports do not break.
export const statusAfterRating=(from,result)=>result==='review'?'review_later':(from==='learning'||from==='mastered')?'mastered':'learning';
const rx=t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
// Splits the sentence into [{t,hit}] so the common word can be highlighted (exact phrase first, then any word of it by stem). Never invents text.
export function highlightParts(sentence,common){
  const sen=String(sentence??''),c=String(common??'').trim();if(!sen)return [];
  const find=re=>{const m=re.exec(sen);return m?[sen.slice(0,m.index),m[0],sen.slice(m.index+m[0].length)]:null};
  let hit=c?(find(new RegExp('\\b'+rx(c)+"[a-z']*",'i'))||find(new RegExp(rx(c),'i'))):null;
  if(!hit){const stem=t=>t.length>4?t.slice(0,-2):t;for(const t of c.toLowerCase().split(/[^a-z']+/).filter(x=>x.length>=3)){hit=find(new RegExp('\\b'+rx(stem(t))+"[a-z']*",'i'));if(hit)break}}
  return hit?[{t:hit[0],hit:false},{t:hit[1],hit:true},{t:hit[2],hit:false}].filter(x=>x.t):[{t:sen,hit:false}];
}
export function sessionSummary(session){
  const q=session?.queueIds||[],a=session?.answers||{};let got=0,review=0;
  for(const id of q){const r=a[id]?.result;if(r==='got')got++;else if(r==='review')review++}
  return {total:q.length,reviewed:got+review,got,review,skipped:q.length-got-review};
}
export const firstUnrated=session=>{const q=session?.queueIds||[];const i=q.findIndex(id=>!session.answers?.[id]?.result);return i<0?null:i};
