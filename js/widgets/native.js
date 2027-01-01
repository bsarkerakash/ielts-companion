// Sends Dashboard figures to the Android home screen widget. Read-only; does nothing in a browser.
import * as DB from '../db.js';
import {setIntent} from './intent.js';
import {syncWatch} from './watch.js';
import {study,exam,masterclass} from './model.js';
import WORDS from '../vocab-data.js';
import {VOCABULARY_UPGRADES as UP} from '../vocab-upgrades-data.js';
import PHRASES from '../phrases-data.js';
import COMPOUNDS from '../compounds-data.js';
import {NOUNS} from '../vocab/uncountable-nouns.js';
import {TONGUE_TWISTERS} from '../pronunciation/tongue-twisters.js';
import {PILLARS} from '../grammar-data.js';
const some=(list,n=40)=>list.filter((_,i)=>i%Math.max(1,Math.floor(list.length/n))===0).slice(0,n);
const content=()=>({
  words:some(WORDS.filter(f=>f[7])).map(f=>({w:f[0],pos:f[2],m:f[3],syn:f[7].split(/[;,]/)[0].trim()})),
  twisters:some(TONGUE_TWISTERS.map(t=>t.text)),
  up:some(UP.map(u=>u.upgradeWord+'\n'+u.commonWord)),
  ph:some(PHRASES.map(p=>p.phrase+'\n'+p.meaning)),
  co:some(COMPOUNDS.closed.split('\n').filter(Boolean).map(l=>l.split('|')[0])),
  un:some(NOUNS.filter(x=>x.c===false).map(x=>x.w+'\nuncountable')),
  grammar:PILLARS.map(p=>p[1])
});
const master=()=>{try{return JSON.parse(localStorage.getItem('ielts_masterclass_v1')||'{}')}catch{return {}}};
const plugin=()=>window.Capacitor?.Plugins?.HomeWidget;
let timer;
async function push(){
  try{
    if(!plugin())return;
    const [sessions,kv,profile]=await Promise.all(['sessions','kv','profile'].map(s=>DB.all(s)));
    const s=study({sessions,kv,profile},Date.now()),e=exam({profile},Date.now());
    let lesson='';try{lesson=masterclass({master:master(),notebook:{}}).next?.title||''}catch(err){console.warn(err)}
    const res=await plugin().update({...content(),lesson,examDate:e.date,target:String(e.target||''),goal:s.goal,
      days:[...new Set(sessions.map(x=>x.day))].join(','),
      minutes:sessions.reduce((m,x)=>(m[x.day]=(m[x.day]||0)+(+x.minutes||0),m),{})});
    if(res?.route){ // "page:tab" opens that Vocabulary Bank view
      const [page,tab]=res.route.split(':');
      if(tab)setIntent({tab});
      if(location.hash==='#'+page)dispatchEvent(new HashChangeEvent('hashchange'));else location.hash=page;
    }
    syncWatch(plugin()).catch(err=>console.warn('widget watch failed',err));
  }catch(err){console.warn('widget update failed',err)}
}
const later=()=>{clearTimeout(timer);timer=setTimeout(push,800)};
addEventListener(DB.CHANGED,later);
addEventListener('ielts:watch',later);
later();
addEventListener('visibilitychange',()=>{if(!document.hidden)later()});
