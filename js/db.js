// Storage layer: the only file that touches IndexedDB.
const NAME='ielts-companion', VERSION=1;
export const STORES=['profile','kv','attempts','sessions','mistakes','vocab','writing','speaking','evaluations','plans','notes'];
let dbp;
export const open=()=>dbp??=new Promise((res,rej)=>{
  const r=indexedDB.open(NAME,VERSION);
  r.onupgradeneeded=e=>{ // Add migrations here: if(e.oldVersion<2){...}. Never delete stores.
    for(const s of STORES) if(!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s,{keyPath:'id',autoIncrement:true});
  };
  r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); r.onblocked=()=>rej(new Error('Close other tabs using this app, then reload.'));
});
async function run(store,mode,fn){
  const db=await open();
  return new Promise((res,rej)=>{const t=db.transaction(store,mode);const q=fn(t.objectStore(store));
    t.oncomplete=()=>res(q?.result);t.onerror=t.onabort=()=>rej(t.error);});
}
export const get=(s,id)=>run(s,'readonly',o=>o.get(id));
export const all=s=>run(s,'readonly',o=>o.getAll());
export const put=(s,v)=>run(s,'readwrite',o=>o.put(v));
export const del=(s,id)=>run(s,'readwrite',o=>o.delete(id));
export async function counts(){const out={};for(const s of STORES)out[s]=(await run(s,'readonly',o=>o.count()));return out}
export async function exportAll(){
  const stores={};for(const s of STORES)stores[s]=await all(s);
  return {app:'ielts-companion',schemaVersion:VERSION,exportedAt:new Date().toISOString(),stores};
}
// Replaces everything in one transaction: it either fully succeeds or changes nothing.
export async function importAll(data){
  if(!data||data.app!=='ielts-companion'||!data.stores||typeof data.stores!=='object') throw new Error('This is not an IELTS Companion backup file.');
  if(data.schemaVersion>VERSION) throw new Error('This backup is from a newer version of the app. Update the app first.');
  const db=await open();
  return new Promise((res,rej)=>{
    const t=db.transaction(STORES,'readwrite');
    t.oncomplete=()=>res();t.onabort=()=>rej(t.error||new Error('Restore failed. Your data was not changed.'));
    try{for(const s of STORES){const o=t.objectStore(s);o.clear();for(const v of data.stores[s]||[])o.put(v)}}
    catch(e){t.abort();rej(new Error('This backup is damaged. Your data was not changed.'))}
  });
}
export async function clearAll(){const db=await open();return new Promise((res,rej)=>{const t=db.transaction(STORES,'readwrite');STORES.forEach(s=>t.objectStore(s).clear());t.oncomplete=()=>res();t.onerror=t.onabort=()=>rej(t.error)})}
