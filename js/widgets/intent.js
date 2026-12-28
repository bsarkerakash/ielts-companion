// One-shot "open this tab" hint from a widget link to the Vocabulary Bank. Session only; holds no learning data.
const KEY='wg:intent';
export function setIntent(v){try{sessionStorage.setItem(KEY,JSON.stringify(v))}catch{}}
export function takeIntent(){try{const v=JSON.parse(sessionStorage.getItem(KEY));sessionStorage.removeItem(KEY);return v&&typeof v==='object'?v:null}catch{return null}}
