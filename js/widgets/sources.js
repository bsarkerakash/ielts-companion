// Read-only access to the saved records the widgets show. Nothing here writes.
// Each source is read at most once per cache and only when a visible widget needs it; a change drops only that source.
import * as DB from '../db.js';

const json=k=>{const raw=localStorage.getItem(k);return raw?JSON.parse(raw):null};
// IndexedDB stores (the key is the store name).
const IDB=['profile','kv','sessions','vocab','attempts','writing'];
// localStorage records: source name -> key.
export const LS={master:'ielts_masterclass_v1',notebook:'ielts_error_notebook_v1',upgrades:'ielts_vocabulary_upgrades_v1',bee:'ielts_spelling_bee_v1',speaking:'ielts_speaking_v1'};
export const sourceOfKey=key=>Object.keys(LS).find(n=>LS[n]===key)||null;

export function createSources({db=DB,read=json}={}){
  const cache=new Map();
  const load=name=>{
    if(!cache.has(name)){
      const p=(async()=>IDB.includes(name)?await db.all(name):read(LS[name]))();
      cache.set(name,p);p.catch(()=>cache.delete(name)); // a failed read is retried next time
    }
    return cache.get(name);
  };
  return {
    // -> {data:{name:value}, failed:Set<name>}. One unreadable record never hides the others.
    async get(names){
      const data={},failed=new Set();
      await Promise.all(names.map(async n=>{try{data[n]=await load(n)}catch{failed.add(n)}}));
      return {data,failed};
    },
    drop:name=>cache.delete(name),
  };
}
