// Local-calendar-day helpers for Band Upgrades (no storage). The streak counts consecutive local days with at least one recorded studied word,
// ending today, or yesterday if nothing has been studied yet today. No recorded days = no streak (null), so nothing is ever invented.
export const dayKeyOf=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export function streakFrom(activity,now=new Date()){
  const has=k=>Array.isArray(activity?.[k])&&activity[k].length>0;
  const d=new Date(now.getFullYear(),now.getMonth(),now.getDate(),12);
  if(!has(dayKeyOf(d)))d.setDate(d.getDate()-1);
  let n=0;while(has(dayKeyOf(d))){n++;d.setDate(d.getDate()-1)}
  return n>0?n:null;
}
