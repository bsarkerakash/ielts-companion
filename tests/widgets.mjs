// node tests/widgets.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {KEY,parse,load,save,add,reorder} from '../js/widgets/store.js';
const mem=v=>{const s={v,writes:0,getItem:()=>s.v,setItem:(k,x)=>{assert.equal(k,KEY);s.v=x;s.writes++}};return s};
test('empty or damaged data gives defaults without writing',()=>{for(const raw of [null,'{bad']){const s=mem(raw);assert.equal(load(s).items.length,8);assert.equal(s.writes,0)}});
test('version 1 layout migrates and keeps unknown types',()=>{const i=parse('{"version":1,"items":[{"id":"zz","size":"9x9"},{"id":"tests","size":"2x2","hidden":true}]}').items;assert.deepEqual(i.map(x=>[x.type,x.size,x.hidden]),[['zz','1x1',false],['tests','2x2',true]])});
test('same type can be added twice; an emptied dashboard stays empty',()=>{const i=add(add([],'vocab'),'vocab');assert.equal(new Set(i.map(x=>x.uid)).size,2);assert.equal(parse('{"version":2,"items":[]}').items.length,0)});
test('newer version is never overwritten',()=>{const s=mem('{"version":3,"items":[]}');assert.equal(save([],s),false);assert.equal(s.writes,0)});
test('reorder moves only the listed items',()=>{const it=['a','b','c'].map(uid=>({uid}));assert.deepEqual(reorder(it,['c','a']).map(x=>x.uid),['c','b','a'])});

// Version 218: models and catalogue.
const M=await import('../js/widgets/model.js');
const {W,CATS}=await import('../js/widgets/catalog.js');
const {createSources}=await import('../js/widgets/sources.js');
const NOW=new Date('2026-12-28T10:00').getTime();
const NINETEEN=['study','streak','week','countdown','masterclass','continue','favourites','revision','vprogress','wotd','vocab','bee','recent','skills','tests','target','plan','launch','resume'];
const junk=[undefined,null,0,'x',[],{},[null,1,'a',{}],{items:'x',entries:5,sessions:{},progress:[],done:'y'},
  [{id:'me',examDate:'31/02',target:'abc',dailyMinutes:'zz'},{id:'planner:tasks',tasks:'no'},{id:'phrases',items:3},{id:'read:exam',done:false,answers:null},{word:7,createdAt:'q'},{day:5,minutes:'NaN',module:'reading',date:'never',band:'8'}]];
const KEYS=['profile','kv','sessions','vocab','attempts','writing','master','notebook','upgrades','bee','speaking'];
test('all 19 widgets exist in the five categories',()=>{assert.equal(NINETEEN.length,19);for(const t of NINETEEN)assert.ok(W[t]&&W[t].c<5,t);assert.equal(Object.values(W).filter(d=>d.c<5).length,19);assert.equal(CATS.length,6)});
test('every widget survives empty and damaged records at every size, and only links to real routes',()=>{
  const routes=/^#(dashboard|profile|planner|analytics|masterclass(-[\w-]+)?|vocabulary(-compounds)?|history|mocks|bands|notebook|listening|reading|writing|speaking|grammar|pronunciation|tips)$/;
  for(const j of junk){const d=Object.fromEntries(KEYS.map(k=>[k,j]));
    for(const [type,w] of Object.entries(W))for(const [wide,tall] of [[false,false],[true,false],[true,true]]){
      const html=w.r(w.m(d,NOW),wide,tall);
      assert.ok(html&&!/NaN|undefined|\[object|Invalid Date|Infinity/.test(html),`${type} ${wide}/${tall}: ${html}`);
      for(const m of html.matchAll(/href="([^"]*)"/g))assert.match(m[1],routes,type);
      assert.match(html,/<a /,type+' has no action');assert.doesNotMatch(html,/<button/,type);
    }
  }
});
test('streak, weekly minutes and goal come from saved sessions',()=>{
  const d={sessions:[{day:'2026-12-27',minutes:30},{day:'2026-12-26',minutes:'15'},{day:'2026-12-20',minutes:99}],kv:[],profile:[]},s=M.study(d,NOW);
  assert.deepEqual([s.streak,s.weekMin,s.today,s.goal,s.goalDefault,s.activeDays],[2,45,0,60,true,2]);
  assert.equal(M.study({...d,kv:[{id:'planner:settings',dailyMinutes:90}]},NOW).goal,90);
});
test('performance uses saved results only, never Band Score Engine estimates',()=>{
  const kv=[{id:'bands',scores:{listening:9,reading:9,writing:9,speaking:9},saved:[{}]}];
  assert.equal(M.targetProgress({kv,profile:[{id:'me',target:7}]}).any,false);
  const d={profile:[{id:'me',target:7}],attempts:[{module:'reading',score:9,total:13,date:'2026-12-01'},{module:'writing',band:6,date:'2026-11-01'}],writing:[{kind:'draft'},{kind:'attempt',submittedAt:'2026-12-02'}]};
  assert.deepEqual(M.fourSkills(d).map(x=>[x.count,x.last?.label??null]),[[0,null],[1,'9/13'],[2,'Submitted'],[0,null]]);
  const t=M.targetProgress(d);assert.equal(t.modules[2].gap,1);assert.equal(t.overall,null);
});
test('masterclass: next lesson, favourites and revision queue',()=>{
  const m=M.masterclass({master:{done:{'listening-1':1},saved:{'reading-2':'2026-12-01T00:00:00Z'},last:'listening-1'},notebook:{entries:[{sourceModule:'masterclass',attemptId:'reading-2'},{sourceModule:'masterclass',attemptId:'reading-2',status:'mastered'}]}});
  assert.deepEqual([m.done,m.total,m.next.id,m.resumed,m.favourites[0].id,m.queueItems],[1,54,'listening-2',false,'reading-2',1]);
});
test('word of the day is stable for a day and ignores entry order',()=>{const v=['a','b','c','d'].map(word=>({word}));assert.equal(M.wordOfDay({vocab:v},NOW).word,M.wordOfDay({vocab:[...v].reverse()},NOW+3600e3).word)});
test('sources read each record once until it changes, and report failures without caching them',async()=>{
  let n=0,bad=0;const s=createSources({db:{all:async k=>{n++;if(k==='vocab'&&!bad++)throw 1;return []}},read:()=>null});
  await Promise.all([s.get(['sessions']),s.get(['sessions','kv'])]);assert.equal(n,2);
  s.drop('sessions');await s.get(['sessions','kv']);assert.equal(n,3);
  assert.ok((await s.get(['vocab'])).failed.has('vocab'));assert.equal((await s.get(['vocab'])).failed.size,0);
});
test('skill text colours keep at least 4.5:1 on light and dark cards',()=>{
  const L=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
  const ratio=(a,b)=>{const [x,y]=[L(a),L(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05)};
  for(const c of ['#047857','#1d4ed8','#b45309','#6d28d9'])assert.ok(ratio(c,'#FFFFFF')>=4.5,c);
  for(const c of ['#34d399','#60a5fa','#fb923c','#c084fc'])assert.ok(ratio(c,'#111A2E')>=4.5,c);
});
