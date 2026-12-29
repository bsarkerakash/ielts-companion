// Widget layout only, never learning data. Not part of backup/restore. Reading never writes.
export const KEY='ielts_dashboard_widgets_v1'; // key name kept; the payload is version 2 (instances)
export const VERSION=2, MAX=60, SIZES=['1x1','2x1','2x2'];
const START=[['countdown','1x1'],['continue','1x1'],['study','1x1'],['vocab','1x1'],['plan','1x1'],['skills','1x1'],['tests','1x1'],['wotd','1x1']];
export const defaults=()=>START.map(([type,size],i)=>({uid:'d'+i,type,size,hidden:false}));
const str=x=>typeof x==='string'&&x!=='';
export function parse(raw){
  let d=null;try{d=JSON.parse(raw)}catch{}
  if(!Array.isArray(d?.items))return {items:defaults(),newer:d?.version>VERSION};
  const seen=new Set(),items=[];
  d.items.slice(0,MAX).forEach((x,i)=>{
    const type=x?.type??x?.id; if(!str(type))return; // version 1 rows used `id` as the type
    let uid=str(x.uid)&&/^[\w-]+$/.test(x.uid)?x.uid:'m'+i; while(seen.has(uid))uid+='x'; seen.add(uid);
    items.push({uid,type,size:SIZES.includes(x.size)?x.size:'1x1',hidden:x.hidden===true});
  });
  return {items,newer:d.version>VERSION};
}
// Layouts saved before the compact dashboard are shown once as squares. Sizes chosen afterwards are kept.
export const load=(s=globalThis.localStorage)=>{try{const raw=s.getItem(KEY),r=parse(raw);let old=false;try{old=!JSON.parse(raw).compact}catch{}
  return old&&!r.newer?{...r,items:r.items.map(x=>({...x,size:'1x1'}))}:r}catch{return parse(null)}};
export function save(items,s=globalThis.localStorage){try{if(load(s).newer)return false;s.setItem(KEY,JSON.stringify({version:VERSION,compact:true,items}));return true}catch{return false}}
export const add=(items,type,size='1x1')=>items.length>=MAX?items:[...items,{uid:'w'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),type,size,hidden:false}];
// Put the items named in `uids` into that order; every other item keeps its place.
export function reorder(items,uids){const q=uids.map(u=>items.find(x=>x.uid===u));let i=0;return items.map(x=>uids.includes(x.uid)?q[i++]:x)}
