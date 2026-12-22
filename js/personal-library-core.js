// Personal Library (#library), storage core (Step 1A). No DOM, no IndexedDB. Storage is injectable for tests.
// One localStorage key holds everything: 'ielts_personal_library_v1' = {version:1, materials:[], packages:[], collections:[]}.
// Like 'theme' and 'ielts_error_notebook_v1' it is NOT part of backup/restore/erase. There is no seed data: a new library is empty.
// Missing, empty or malformed data is recovered to an empty library; the unreadable text is kept once under '<key>_bad' and is never silently destroyed.
// Data written by a NEWER schema version is never rewritten (writes return code 'newer-version'), so an older build cannot damage it.
export const KEY='ielts_personal_library_v1';
export const VERSION=1;
export const KINDS=['note','excerpt','cue_card'];
export const SKILLS=['Listening','Reading','Writing','Speaking','Grammar','Vocabulary','General'];
export const KIND_LABEL={note:'Note',excerpt:'Excerpt',cue_card:'Cue card'};
export const SCHEMA_VERSIONS=[1];
export const MAX_RAW=1000000,MAX_ITEMS=2000,MAX_PACKAGES=20;
export const SORTS=['pinned','updated','added','title'];
export const UNASSIGNED='__none';
export const LIMITS={collections:50,title:120,url:500,content:10000,bengaliNote:1000,tag:30,tags:10,description:500,name:80};
export const LIBRARY_EVENT='ielts:library-change';

const str=v=>typeof v==='string'?v.trim():(typeof v==='number'&&Number.isFinite(v)?String(v):'');
const cut=(v,n)=>str(v).slice(0,n);
// Free text: keep line breaks and tabs, drop other control characters (stored and imported text is only ever shown as text, never as HTML).
const txt=(v,n)=>str(v).replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,'').trim().slice(0,n);
export function cleanTags(v){
  const a=Array.isArray(v)?v:typeof v==='string'?v.split(/[,\n]/):[],seen=new Set(),out=[];
  for(const t of a){const x=txt(t,LIMITS.tag).replace(/^#+/,'').replace(/\s+/g,' ').trim();const k=x.toLowerCase();if(x&&!seen.has(k)){seen.add(k);out.push(x)}}
  return out.slice(0,LIMITS.tags);
}
export const norm=s=>str(s).normalize('NFC').toLowerCase().replace(/\s+/g,' ').trim();
const iso=v=>typeof v==='string'&&!Number.isNaN(Date.parse(v))?v:'';
const nowIso=()=>new Date().toISOString();
const isObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const rnd=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);

export const emptyLibrary=()=>({version:VERSION,materials:[],packages:[],collections:[]});

// Clean one stored or incoming row. Returns null when it has no usable title. Ids are NOT made unique here (see sanitize / add).
export function cleanMaterial(x){
  if(!isObj(x))return null;
  const title=cut(x.title,LIMITS.title);if(!title)return null;
  const created=iso(x.createdAt)||nowIso();
  // Step 1A rows had {type,url,note}; they are read as kind 'note', skill 'General', content = note. A stored url is kept untouched (never shown as a link).
  const k=norm(x.kind),sk=SKILLS.find(v=>v.toLowerCase()===norm(x.skill));
  const m={id:str(x.id),kind:KINDS.includes(k)?k:'note',skill:sk||'General',title,content:txt(x.content??x.note,LIMITS.content),bengaliNote:txt(x.bengaliNote,LIMITS.bengaliNote),
    tags:cleanTags(x.tags),pinned:x.pinned===true,collectionId:str(x.collectionId),createdAt:created,updatedAt:iso(x.updatedAt)||created};
  const u=cut(x.url,LIMITS.url);if(u)m.url=u;
  // Step 4A: items saved from other modules remember where they came from (never shown as a link, never edited by the form).
  const sm=cut(x.sourceModule,60),sid=cut(x.sourceId,80);if(sm&&sid){m.sourceModule=sm;m.sourceId=sid}
  return m;
}
// Validate form input for create/edit. -> {ok,errors:{field:message},value}. Nothing is trimmed away silently: too-long input is an error, not a cut.
export function validateMaterial(i,{collections=[]}={}){
  const e={},v=isObj(i)?i:{};
  const title=str(v.title),content=txt(v.content,1e9),bn=txt(v.bengaliNote,1e9);
  const kind=norm(v.kind),skill=SKILLS.find(s=>s.toLowerCase()===norm(v.skill));
  if(!KINDS.includes(kind))e.kind='Choose a type.';
  if(!skill)e.skill='Choose a skill.';
  if(!title)e.title='Enter a title.';else if(title.length>LIMITS.title)e.title='Title must be '+LIMITS.title+' characters or fewer (now '+title.length+').';
  if(!content)e.content='Enter the content.';else if(content.length>LIMITS.content)e.content='Content must be '+LIMITS.content+' characters or fewer (now '+content.length+').';
  if(bn.length>LIMITS.bengaliNote)e.bengaliNote='Bengali note must be '+LIMITS.bengaliNote+' characters or fewer (now '+bn.length+').';
  const raw=Array.isArray(v.tags)?v.tags:typeof v.tags==='string'?v.tags.split(/[,\n]/):[];
  const tags=cleanTags(raw),named=raw.map(t=>str(t).replace(/^#+/,'').trim()).filter(Boolean);
  if(named.some(t=>t.length>LIMITS.tag))e.tags='Each tag must be '+LIMITS.tag+' characters or fewer.';
  else if(new Set(named.map(t=>t.toLowerCase())).size>LIMITS.tags)e.tags='Use at most '+LIMITS.tags+' tags.';
  const cid=str(v.collectionId);if(cid&&!collections.some(c=>c.id===cid))e.collectionId='That collection no longer exists.';
  return {ok:!Object.keys(e).length,errors:e,value:{kind,skill:skill||'',title,content,bengaliNote:bn,tags,pinned:v.pinned===true,collectionId:cid}};
}
// Package row: {id,name,version,itemCount,enabled,source,rawJson,createdAt,updatedAt}. Step 1A rows used `title`; it is read as `name`.
export function cleanPackage(x){
  if(!isObj(x))return null;
  const name=txt(x.name??x.title,LIMITS.title).replace(/\s+/g,' ');if(!name)return null;
  const created=iso(x.createdAt)||nowIso();
  return {id:str(x.id),name,version:txt(x.version,40),itemCount:Number.isInteger(x.itemCount)&&x.itemCount>=0?x.itemCount:0,enabled:x.enabled!==false,
    source:txt(x.source,140),rawJson:typeof x.rawJson==='string'?x.rawJson.slice(0,MAX_RAW):'',createdAt:created,updatedAt:iso(x.updatedAt)||created};
}
export function cleanCollection(x){
  if(!isObj(x))return null;
  const name=cut(x.name,LIMITS.name);if(!name)return null;
  const created=iso(x.createdAt)||nowIso();
  return {id:str(x.id),name,itemIds:Array.isArray(x.itemIds)?[...new Set(x.itemIds.map(str).filter(Boolean))]:[],createdAt:created,updatedAt:iso(x.updatedAt)||created};
}

// Duplicate keys: a package by name + version. Materials are the user's own writing, so two notes may share a title and are never dropped as duplicates.
export const packageKey=p=>'pkg\u241F'+norm(p.name)+'\u241F'+norm(p.version);

// A new id that is not used anywhere in the library (materials, packages and collections share one id space).
export function uniqueId(lib,prefix='pl'){
  const used=new Set([...lib.materials,...lib.packages,...lib.collections].map(x=>x.id));
  let id;do{id=prefix+'_'+rnd()}while(used.has(id));return id;
}

// Clean a parsed object into a valid library. Drops unusable rows, repeated ids and repeated duplicate keys. dropped = rows discarded.
export function sanitize(d){
  const lib=emptyLibrary();let dropped=0;
  const src=isObj(d)?d:{};
  const run=(arr,clean,keyOf,prefix,out)=>{
    const keys=new Set();
    for(const r of Array.isArray(arr)?arr:[]){
      const e=clean(r);if(!e){dropped++;continue}
      const k=keyOf?keyOf(e):null;if(k&&keys.has(k)){dropped++;continue}
      if(!e.id||[...lib.materials,...lib.packages,...lib.collections,...out].some(x=>x.id===e.id))e.id=uniqueId({materials:lib.materials,packages:lib.packages,collections:lib.collections.concat(out)},prefix);
      if(k)keys.add(k);out.push(e);
    }
  };
  run(src.materials,cleanMaterial,null,'mat',lib.materials);
  run(src.packages,cleanPackage,packageKey,'pkg',lib.packages);
  run(src.collections,cleanCollection,null,'col',lib.collections);
  for(const m of lib.materials)if(m.collectionId&&!lib.collections.some(c=>c.id===m.collectionId))m.collectionId='';
  return {lib,dropped};
}


// ---- Package import: strict validation of pasted or uploaded JSON (pure; nothing is executed, rendered as HTML or scored) ----
// Format: {schema:1, name, version, items:[{id, prompt, type?, options?, answer?, explanation?}], description?, module?}.
// Unknown extra fields are allowed and kept only inside rawJson; `answer` is stored as data and is never used to mark anything.
const ITEM_ID=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;
const BAD_KEYS=new Set(['__proto__','constructor','prototype']);
function scan(v,depth,st){
  if(depth>10)return 'nested more than 10 levels deep';
  if(++st.n>200000)return 'has too many values';
  if(Array.isArray(v)){for(const x of v){const r=scan(x,depth+1,st);if(r)return r}return ''}
  if(isObj(v)){for(const k of Object.keys(v)){if(BAD_KEYS.has(k))return 'contains the reserved key \u201C'+k+'\u201D';const r=scan(v[k],depth+1,st);if(r)return r}}
  return '';
}
const strOk=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
// -> {ok, errors:[message], value?:{name,version,itemCount,rawJson}}
export function parsePackage(text){
  const fail=(...m)=>({ok:false,errors:m});
  if(typeof text!=='string')return fail('Choose a file or paste JSON.');
  const raw=text.replace(/^\uFEFF/,'');
  if(!raw.trim())return fail('Choose a file or paste JSON.');
  if(raw.length>MAX_RAW)return fail('This is too large ('+raw.length.toLocaleString()+' characters). The maximum is '+MAX_RAW.toLocaleString()+' (about 1 MB).');
  let d;try{d=JSON.parse(raw)}catch(e){return fail('This is not valid JSON: '+String(e&&e.message||e).slice(0,160))}
  if(!isObj(d))return fail('The top level must be a JSON object { \u2026 }, not '+(Array.isArray(d)?'a list':d===null?'null':'a '+typeof d)+'.');
  if(!Object.keys(d).length)return fail('The JSON object is empty.');
  const bad=scan(d,0,{n:0});if(bad)return fail('The package '+bad+'.');
  const e=[];
  if(d.schema===undefined)e.push('Missing required property \u201Cschema\u201D (use 1).');
  else if(!SCHEMA_VERSIONS.includes(d.schema))e.push('Unsupported schema version '+JSON.stringify(d.schema).slice(0,30)+'. Supported: '+SCHEMA_VERSIONS.join(', ')+'.');
  if(d.name===undefined)e.push('Missing required property \u201Cname\u201D.');
  else if(!strOk(d.name,LIMITS.title))e.push('\u201Cname\u201D must be text of 1 to '+LIMITS.title+' characters.');
  if(d.version===undefined)e.push('Missing required property \u201Cversion\u201D.');
  else if(!(strOk(d.version,40)||(typeof d.version==='number'&&Number.isFinite(d.version))))e.push('\u201Cversion\u201D must be text (up to 40 characters) or a number.');
  if(d.description!==undefined&&!(typeof d.description==='string'&&d.description.length<=LIMITS.description))e.push('\u201Cdescription\u201D must be text of up to '+LIMITS.description+' characters.');
  if(d.module!==undefined&&!(typeof d.module==='string'&&d.module.length<=30))e.push('\u201Cmodule\u201D must be text of up to 30 characters.');
  if(d.items===undefined)e.push('Missing required property \u201Citems\u201D.');
  else if(!Array.isArray(d.items))e.push('\u201Citems\u201D must be a list.');
  else if(!d.items.length)e.push('\u201Citems\u201D is empty. Add at least one item.');
  else if(d.items.length>MAX_ITEMS)e.push('\u201Citems\u201D has '+d.items.length+' entries; the maximum is '+MAX_ITEMS+'.');
  else{
    const seen=new Map();let more=0;
    d.items.forEach((it,i)=>{
      const p=[],tag='Item '+(i+1);
      if(!isObj(it)){p.push('must be an object');}
      else{
        if(!(typeof it.id==='string'&&ITEM_ID.test(it.id)))p.push('\u201Cid\u201D must be 1 to 64 letters, digits, . _ : or - (starting with a letter or digit)');
        else if(seen.has(it.id.toLowerCase()))p.push('\u201Cid\u201D \u201C'+it.id+'\u201D repeats item '+seen.get(it.id.toLowerCase()));
        else seen.set(it.id.toLowerCase(),i+1);
        if(!strOk(it.prompt,5000))p.push('\u201Cprompt\u201D must be text of 1 to 5000 characters');
        if(it.type!==undefined&&!(typeof it.type==='string'&&it.type.length<=40))p.push('\u201Ctype\u201D must be text of up to 40 characters');
        if(it.options!==undefined&&!(Array.isArray(it.options)&&it.options.length>=2&&it.options.length<=12&&it.options.every(o=>strOk(o,500))))p.push('\u201Coptions\u201D must be a list of 2 to 12 non-empty texts');
        if(it.answer!==undefined&&!(strOk(it.answer,500)||(typeof it.answer==='number'&&Number.isFinite(it.answer))||(Array.isArray(it.answer)&&it.answer.length>0&&it.answer.length<=12&&it.answer.every(o=>strOk(o,500)))))p.push('\u201Canswer\u201D must be text, a number, or a list of texts');
        if(it.explanation!==undefined&&!(typeof it.explanation==='string'&&it.explanation.length<=5000))p.push('\u201Cexplanation\u201D must be text of up to 5000 characters');
      }
      if(p.length){if(e.length<8)e.push(tag+(isObj(it)&&typeof it.id==='string'&&it.id.length<=40?' ('+it.id+')':'')+': '+p.join('; ')+'.');else more++}
    });
    if(more)e.push('\u2026and '+more+' more item problem'+(more===1?'':'s')+'.');
  }
  if(e.length)return {ok:false,errors:e};
  return {ok:true,errors:[],value:{name:txt(d.name,LIMITS.title).replace(/\s+/g,' '),version:txt(String(d.version),40),itemCount:d.items.length,rawJson:raw}};
}

// ---- Package preview (pure; reads only the stored text, executes and scores nothing) ----
// inspectPackage(rawJson) -> {status:'compatible'|'unsupported'|'invalid', errors:[], summary?}
//   compatible  = passes parsePackage (schema supported)
//   unsupported = valid JSON whose structure is fine under the supported rules but whose `schema` is a version this build does not support
//   invalid     = anything else (damaged or hand-edited stored text, no stored text, etc.)
// summary = {schema,name,version,description,module,itemCount,types:[[type,count]],withOptions,withAnswer,withExplanation,rawChars,items:[{id,type,prompt,options,hasAnswer}] (first 50), more}
const clip=(v,n)=>{const a=Array.from(String(v));return a.length>n?a.slice(0,n).join('')+'\u2026':a.join('')};
function summarize(d,raw){
  const types=new Map();let o=0,a=0,x=0;
  for(const it of d.items){const t=typeof it.type==='string'&&it.type?it.type:'(no type)';types.set(t,(types.get(t)||0)+1);if(it.options)o++;if(it.answer!==undefined)a++;if(it.explanation!==undefined)x++}
  return {schema:d.schema,name:clip(txt(d.name,LIMITS.title),LIMITS.title),version:txt(String(d.version),40),description:typeof d.description==='string'?txt(d.description,LIMITS.description):'',module:typeof d.module==='string'?txt(d.module,30):'',
    itemCount:d.items.length,types:[...types].sort((p,q)=>q[1]-p[1]||p[0].localeCompare(q[0])),withOptions:o,withAnswer:a,withExplanation:x,rawChars:raw.length,
    items:d.items.slice(0,50).map(it=>({id:it.id,type:typeof it.type==='string'?it.type:'',prompt:clip(txt(it.prompt,5000).replace(/\s+/g,' '),160),options:Array.isArray(it.options)?it.options.length:0,hasAnswer:it.answer!==undefined})),more:Math.max(0,d.items.length-50)};
}
export function inspectPackage(rawJson){
  if(typeof rawJson!=='string'||!rawJson.trim())return {status:'invalid',errors:['No imported JSON is stored for this package (it was saved by an older version of the app).']};
  const raw=rawJson.replace(/^\uFEFF/,''),r=parsePackage(raw);
  if(r.ok)return {status:'compatible',errors:[],summary:summarize(JSON.parse(raw),raw)};
  let d=null;try{d=JSON.parse(raw)}catch{}
  if(isObj(d)&&Number.isInteger(d.schema)&&d.schema>0&&!SCHEMA_VERSIONS.includes(d.schema)){
    const copy=JSON.stringify({...d,schema:SCHEMA_VERSIONS[0]});
    if(parsePackage(copy).ok)return {status:'unsupported',errors:['Schema version '+d.schema+' is not supported by this version of the app (supported: '+SCHEMA_VERSIONS.join(', ')+').'],summary:summarize({...d},raw)};
  }
  return {status:'invalid',errors:r.errors};
}
// Safe download name for an exported package: "<name>-v<version>.json" (letters, digits, . _ -; Bengali-only names fall back to "package").
export function exportFileName(p){
  const slug=(v,n)=>String(v||'').normalize('NFKD').replace(/[^A-Za-z0-9._-]+/g,'-').replace(/^[-.]+|[-.]+$/g,'').slice(0,n);
  const n=slug(p.name,60)||'package',v=slug(p.version,20);
  return n+(v?'-v'+v:'')+'.json';
}

// Live search + filters (pure). Every search word must appear somewhere in title, content, Bengali note or tags (case-insensitive, NFC; a leading # is ignored).
// f = {q, skill ('' = all), pinned (bool), col ('' = all, UNASSIGNED, or a collection id), sort ('pinned' pinned first then recently updated | 'updated' | 'added' | 'title')}.
const hay=m=>norm([m.title,m.content,m.bengaliNote,...(m.tags||[])].join(' '));
export const filtersActive=f=>!!(norm(f.q)||f.skill||f.pinned||f.col);
export function filterMaterials(list,f={}){
  const terms=norm(f.q).split(' ').map(t=>t.replace(/^#+/,'')).filter(Boolean),col=f.col||'';
  const r=list.filter(m=>(!f.skill||m.skill===f.skill)&&(!f.pinned||m.pinned)&&(!col||(col===UNASSIGNED?!m.collectionId:m.collectionId===col))&&(!terms.length||terms.every(t=>hay(m).includes(t))));
  const by=k=>(a,b)=>b[k].localeCompare(a[k])||a.id.localeCompare(b.id);
  const sort=f.sort||'pinned';
  if(sort==='title')return r.sort((a,b)=>a.title.localeCompare(b.title,undefined,{sensitivity:'base'})||a.id.localeCompare(b.id));
  if(sort==='added')return r.sort(by('createdAt'));
  if(sort==='updated')return r.sort(by('updatedAt'));
  return r.sort((a,b)=>(b.pinned-a.pinned)||by('updatedAt')(a,b));
}
// Material counts per collection: {all, unassigned, byId:{id:n}}.
export function collectionCounts(lib){
  const byId={};let un=0;
  for(const c of lib.collections)byId[c.id]=0;
  for(const m of lib.materials){if(m.collectionId&&m.collectionId in byId)byId[m.collectionId]++;else un++}
  return {all:lib.materials.length,unassigned:un,byId};
}
// Collection name rules: required, <= 80 characters, unique ignoring case and spacing. -> '' when fine, else the message.
export function collectionNameError(name,lib,exceptId=''){
  const n=str(name).replace(/\s+/g,' ');
  if(!n)return 'Enter a collection name.';
  if(n.length>LIMITS.name)return 'Name must be '+LIMITS.name+' characters or fewer (now '+n.length+').';
  if(lib.collections.some(c=>c.id!==exceptId&&norm(c.name)===norm(n)))return 'A collection with this name already exists.';
  return '';
}

export function createLibrary({storage,notify}={}){
  const store=()=>{try{return storage||globalThis.localStorage||null}catch{return null}};
  const fire=detail=>{try{(notify||(d=>globalThis.dispatchEvent?.(new CustomEvent(LIBRARY_EVENT,{detail:d}))))(detail)}catch{}};
  // -> {lib, state:'ok'|'missing'|'damaged'|'newer'|'unavailable', dropped, raw}. Reading never writes.
  const read=()=>{
    const s=store();let raw=null;
    try{raw=s?s.getItem(KEY):null}catch{return {lib:emptyLibrary(),state:'unavailable',dropped:0,raw:null}}
    if(!s)return {lib:emptyLibrary(),state:'unavailable',dropped:0,raw:null};
    if(raw==null||raw.trim()==='')return {lib:emptyLibrary(),state:'missing',dropped:0,raw};
    let d;try{d=JSON.parse(raw)}catch{return {lib:emptyLibrary(),state:'damaged',dropped:0,raw}}
    if(!isObj(d))return {lib:emptyLibrary(),state:'damaged',dropped:0,raw};
    const v=d.version;
    if(typeof v==='number'&&v>VERSION){const{lib,dropped}=sanitize(d);return {lib,state:'newer',dropped,raw}}
    const{lib,dropped}=sanitize(d);
    // version missing / 0 / not a number: older or hand-made data, migrated to version 1 on the next write
    return {lib,state:'ok',dropped,raw,migrated:v!==VERSION};
  };
  const write=(lib,prev)=>{
    const s=store();if(!s||(prev&&prev.state==='unavailable'))return {ok:false,code:'storage-unavailable'};
    if(prev&&prev.state==='newer')return {ok:false,code:'newer-version'};
    try{
      if(prev&&prev.raw&&(prev.state==='damaged'||prev.dropped>0)&&s.getItem(KEY+'_bad')==null)s.setItem(KEY+'_bad',prev.raw);
      // collections list their materials' ids (non-material ids already stored are kept); materials' collectionId is the source of truth
      {const mid=new Set(lib.materials.map(m=>m.id));for(const c of lib.collections)c.itemIds=[...c.itemIds.filter(x=>!mid.has(x)),...lib.materials.filter(m=>m.collectionId===c.id).map(m=>m.id)]}
      s.setItem(KEY,JSON.stringify({version:VERSION,materials:lib.materials,packages:lib.packages,collections:lib.collections}));
      return {ok:true};
    }catch{return {ok:false,code:'write-failed'}}
  };
  // Create the key when it is missing, and repair it when it is damaged or holds unusable rows. Safe to call on every visit.
  const ensure=()=>{
    const r=read();
    if(r.state==='newer')return {ok:true,state:'newer'};
    if(r.state==='missing'||r.state==='damaged'||r.dropped>0||r.migrated){const w=write(r.lib,r);if(w.ok)fire({type:'repair'});return {...w,state:r.state}}
    return {ok:r.state!=='unavailable',state:r.state};
  };
  const load=()=>read().lib;
  const sorted=(arr,f='createdAt')=>arr.slice().sort((a,b)=>(b.pinned-a.pinned)||b[f].localeCompare(a[f]));
  const materials=()=>sorted(load().materials,'updatedAt');
  const collections=()=>load().collections.slice().sort((a,b)=>a.name.localeCompare(b.name,undefined,{sensitivity:'base'})||a.id.localeCompare(b.id));
  const packages=()=>sorted(load().packages);
  const stats=(lib=load())=>({total:lib.materials.length+lib.packages.length,pinned:lib.materials.filter(x=>x.pinned).length+lib.packages.filter(x=>x.pinned).length,materials:lib.materials.length,packages:lib.packages.length});
  const fail=(w,m)=>({ok:false,code:w.code,message:w.code==='newer-version'?'This library was saved by a newer version of the app, so it cannot be changed here.':m||'Could not save to this browser\u2019s storage.'});
  // add -> {ok, added, duplicate?, item} or {ok:false, code, errors?, message}. Materials are validated (errors per field); a duplicate package saves nothing and returns the existing item.
  const add=(kind,input)=>{
    const prev=read(),lib=prev.lib;
    if(kind==='material'){
      const v=validateMaterial(input,{collections:lib.collections});
      if(!v.ok)return {ok:false,code:'invalid',errors:v.errors,message:'Please fix the highlighted fields.'};
      const t=nowIso(),item=cleanMaterial({...v.value,createdAt:t,updatedAt:t});item.id=uniqueId(lib,'mat');
      lib.materials.push(item);
      const w=write(lib,prev);if(!w.ok)return fail(w);
      fire({type:'add',kind,id:item.id});return {ok:true,added:true,item};
    }
    return {ok:false,code:'bad-kind',message:'Unknown item kind. Packages are added with importPackage().'};
  };
  // update a material from form input (all form fields). Keeps id and createdAt, sets updatedAt. Unknown fields (e.g. a legacy url) are kept.
  const update=(id,input)=>{
    const prev=read(),lib=prev.lib,i=lib.materials.findIndex(x=>x.id===id);
    if(i<0)return {ok:false,code:'not-found',message:'This material no longer exists.'};
    const v=validateMaterial(input,{collections:lib.collections});
    if(!v.ok)return {ok:false,code:'invalid',errors:v.errors,message:'Please fix the highlighted fields.'};
    const old=lib.materials[i];
    lib.materials[i]=cleanMaterial({...old,...v.value,id:old.id,createdAt:old.createdAt,updatedAt:nowIso()});
    const w=write(lib,prev);if(!w.ok)return fail(w);
    fire({type:'update',kind:'material',id});return {ok:true,item:lib.materials[i]};
  };
  // pin or unpin (does not change updatedAt, which means "content last edited")
  const setPinned=(id,pinned)=>{
    const prev=read(),lib=prev.lib,m=lib.materials.find(x=>x.id===id);
    if(!m)return {ok:false,code:'not-found',message:'This material no longer exists.'};
    m.pinned=pinned===true;
    const w=write(lib,prev);if(!w.ok)return fail(w);
    fire({type:'pin',kind:'material',id});return {ok:true,item:m};
  };
  const remove=id=>{
    const prev=read(),lib=prev.lib,n=lib.materials.length;
    lib.materials=lib.materials.filter(x=>x.id!==id);
    if(lib.materials.length===n)return {ok:false,code:'not-found',message:'This material no longer exists.'};
    for(const c of lib.collections)c.itemIds=c.itemIds.filter(x=>x!==id);
    const w=write(lib,prev);if(!w.ok)return fail(w);
    fire({type:'remove',kind:'material',id});return {ok:true};
  };

  // Collections. A collection never owns its materials: deleting one only clears collectionId on them (they become Unassigned).
  const addCollection=name=>{
    const prev=read(),lib=prev.lib,err=collectionNameError(name,lib)||(lib.collections.length>=LIMITS.collections?'You can have at most '+LIMITS.collections+' collections.':'');
    if(err)return {ok:false,code:'invalid',errors:{name:err},message:err};
    const t=nowIso(),c=cleanCollection({name:str(name).replace(/\s+/g,' '),itemIds:[],createdAt:t,updatedAt:t});c.id=uniqueId(lib,'col');lib.collections.push(c);
    const w=write(lib,prev);if(!w.ok)return fail(w);
    fire({type:'add',kind:'collection',id:c.id});return {ok:true,item:c};
  };
  const renameCollection=(id,name)=>{
    const prev=read(),lib=prev.lib,c=lib.collections.find(x=>x.id===id);
    if(!c)return {ok:false,code:'not-found',message:'This collection no longer exists.'};
    const err=collectionNameError(name,lib,id);if(err)return {ok:false,code:'invalid',errors:{name:err},message:err};
    c.name=str(name).replace(/\s+/g,' ');c.updatedAt=nowIso();
    const w=write(lib,prev);if(!w.ok)return fail(w);
    fire({type:'update',kind:'collection',id});return {ok:true,item:c};
  };
  // -> {ok, moved: number of materials returned to Unassigned}. Materials are kept, byte for byte, apart from collectionId.
  const removeCollection=id=>{
    const prev=read(),lib=prev.lib;
    if(!lib.collections.some(x=>x.id===id))return {ok:false,code:'not-found',message:'This collection no longer exists.'};
    let moved=0;for(const m of lib.materials)if(m.collectionId===id){m.collectionId='';moved++}
    lib.collections=lib.collections.filter(x=>x.id!==id);
    const w=write(lib,prev);if(!w.ok)return fail(w);
    fire({type:'remove',kind:'collection',id});return {ok:true,moved};
  };
  // assign / move one material ('' = Unassigned). Does not change updatedAt (organising is not editing).
  const moveMaterial=(id,collectionId)=>{
    const prev=read(),lib=prev.lib,m=lib.materials.find(x=>x.id===id),cid=str(collectionId);
    if(!m)return {ok:false,code:'not-found',message:'This material no longer exists.'};
    if(cid&&!lib.collections.some(c=>c.id===cid))return {ok:false,code:'not-found',message:'That collection no longer exists.'};
    m.collectionId=cid;
    const w=write(lib,prev);if(!w.ok)return fail(w);
    fire({type:'move',kind:'material',id});return {ok:true,item:m};
  };

  // Test packages. importPackage(text, source) validates (see parsePackage) and stores the text as-is; ids are always generated here, never taken from the file.
  // -> {ok,item} or {ok:false,code,errors:[...],message}. Duplicate = same name + version.
  const importPackage=(text,source='')=>{
    const v=parsePackage(text);
    if(!v.ok)return {ok:false,code:'invalid',errors:v.errors,message:v.errors[0]};
    const prev=read(),lib=prev.lib,t=nowIso();
    if(lib.packages.length>=MAX_PACKAGES){const m='You can keep at most '+MAX_PACKAGES+' packages. Delete one first.';return {ok:false,code:'limit',errors:[m],message:m}}
    const item=cleanPackage({...v.value,enabled:true,source,createdAt:t,updatedAt:t});
    if(lib.packages.some(x=>packageKey(x)===packageKey(item))){const m='\u201C'+item.name+'\u201D version '+(item.version||'?')+' is already in your library. Delete it first, or change the package version.';return {ok:false,code:'duplicate',errors:[m],message:m}}
    item.id=uniqueId(lib,'pkg');lib.packages.push(item);
    const w=write(lib,prev);
    if(!w.ok){const m=w.code==='write-failed'?'This browser\u2019s storage is full or blocked, so the package could not be saved. Nothing was changed.':fail(w).message;return {ok:false,code:w.code,errors:[m],message:m}}
    fire({type:'add',kind:'package',id:item.id});return {ok:true,item};
  };
  const setPackageEnabled=(id,enabled)=>{
    const prev=read(),lib=prev.lib,p=lib.packages.find(x=>x.id===id);
    if(!p)return {ok:false,code:'not-found',message:'This package no longer exists.'};
    p.enabled=enabled===true;
    const w=write(lib,prev);if(!w.ok)return fail(w);
    fire({type:'update',kind:'package',id});return {ok:true,item:p};
  };
  const removePackage=id=>{
    const prev=read(),lib=prev.lib,n=lib.packages.length;
    lib.packages=lib.packages.filter(x=>x.id!==id);
    if(lib.packages.length===n)return {ok:false,code:'not-found',message:'This package no longer exists.'};
    for(const c of lib.collections)c.itemIds=c.itemIds.filter(x=>x!==id);
    const w=write(lib,prev);if(!w.ok)return fail(w);
    fire({type:'remove',kind:'package',id});return {ok:true};
  };
  // Step 4A: cross-module save (window.IELTSLibrary.saveMaterial, installed by app.js). Plain data in, plain data out; this file imports nothing.
  // item = {title, content, skill?, kind?, bengaliNote?, tags?, sourceModule?, sourceId?}. -> {status:'saved'|'exists', id} or {status:'error', code, message}.
  // Duplicate: same sourceModule + sourceId; when either is missing, the same kind + skill + title + content. Too-long text is cut, never rejected. The source item is never touched.
  const saveMaterial=item=>{
    const it=isObj(item)?item:{},sm=cut(it.sourceModule,60),sid=cut(it.sourceId,80),bySource=!!(sm&&sid);
    const prev=read(),lib=prev.lib;
    const input={kind:KINDS.includes(norm(it.kind))?norm(it.kind):'note',skill:SKILLS.find(x=>x.toLowerCase()===norm(it.skill))||'General',title:cut(it.title,LIMITS.title),content:txt(it.content,LIMITS.content),bengaliNote:txt(it.bengaliNote,LIMITS.bengaliNote),tags:cleanTags(it.tags),pinned:false,collectionId:''};
    const v=validateMaterial(input,{collections:lib.collections});
    if(!v.ok)return {status:'error',code:'invalid',message:Object.values(v.errors)[0]};
    const fp=m=>[m.kind,m.skill,norm(m.title),norm(m.content)].join('\u241F');
    const dup=lib.materials.find(m=>bySource?(m.sourceModule===sm&&m.sourceId===sid):fp(m)===fp(v.value));
    if(dup)return {status:'exists',id:dup.id};
    const t=nowIso(),row=cleanMaterial({...v.value,sourceModule:sm,sourceId:sid,createdAt:t,updatedAt:t});row.id=uniqueId(lib,'mat');
    lib.materials.push(row);
    const w=write(lib,prev);if(!w.ok)return {status:'error',code:w.code,message:fail(w).message};
    fire({type:'add',kind:'material',id:row.id});return {status:'saved',id:row.id};
  };
  return {read,ensure,load,materials,saveMaterial,packages,collections,stats,add,update,setPinned,remove,importPackage,setPackageEnabled,removePackage,addCollection,renameCollection,removeCollection,moveMaterial,key:KEY};
}

export const library=createLibrary();
