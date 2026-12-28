// Band 9 Writing Library. Intros, overviews and models are read from the question bank, so they never drift from it.
import * as Bank from '../qbank/writing/index.js';
import {esc,visualHtml,bindVisualFallback} from './visual.js';

export const CATS={model1:'Task 1 model answers',model2:'Task 2 model essays',intro:'Annotated introductions',overview:'Effective overviews',body:'Body paragraph structures',vocab:'Advanced vocabulary',sentence:'Sentence structures',cohesion:'Cohesive devices',mistake:'Common mistakes'};
const WHY={
 'cw-t1-commuting':['It restates what is measured, where and when in fresh wording, so the reader is oriented without a copied prompt.','It reports the largest patterns before any detail, which makes the main trends easy to find.'],
 'cw-t1-riverside':['It names both time points and makes comparison the purpose of the report.','It summarises the change of land use as a whole instead of listing buildings one by one.'],
 'cw-t1-glass':['It identifies the process and its start and end products without listing stages too early.','It gives the shape of the process (a cycle and its number of stages) before the steps.'],
 'cw-t2-remote':['It introduces the issue, then states a position with a condition that the essay can develop.'],
 'cw-t2-university':['It frames the two views and says which one the writer favours, so every paragraph has a direction.'],
 'cw-t2-food-waste':['It paraphrases the problem and previews both causes and solutions, matching the two-part task.']};
// [category, task, title, example, why]
const CORE=[
 ['body','t1','Task 1 body paragraph','Group → lead figure → comparison → exception','Grouping similar items shows selection; comparison stops the paragraph becoming a list.'],
 ['body','t2','Task 2 body paragraph','Topic sentence → explanation → example → link to your position','Each step deepens one idea, which develops an argument better than three thin reasons.'],
 ['vocab','t1','Precise change language','Bus use fell steadily, whereas cycling rose marginally.','Verb plus adverb states direction and size accurately. Accuracy matters more than rarity.'],
 ['vocab','t2','Natural collocations','Governments can tackle food waste by raising public awareness.','“Tackle” and “raise awareness” are common pairings, so they sound precise rather than decorative.'],
 ['sentence','t1','Contrast with while','While car travel became more common, bus travel declined.','One complex sentence puts two trends side by side and shows their relationship.'],
 ['sentence','t2','Concession','Although remote work saves time, it can isolate new employees.','It accepts the other side while keeping your point in the main clause.'],
 ['cohesion','t2','Referring back','Many families overbuy. This habit leaves fresh food unused.','“This habit” links the sentences without another opening connector.'],
 ['cohesion','t1','Sequencing a process','The glass is sorted, after which it is crushed.','“After which” joins stages inside the sentence and avoids a run of “then”.'],
 ['mistake','t1','No clear overview','Weak: The chart shows many changes. Better: Overall, car use rose while bus use fell.','An overview must say what the main changes were.'],
 ['mistake','t2','Memorised openings','Weak: In this modern era, this is a hot topic. Better: Start with the actual issue in the question.','Stock phrases add no meaning and examiners can discount memorised language.']];

export function entries(){
  const out=[];
  for(const q of Bank.listQuestions()){
    const t=q.task==='task1'?'t1':'t2',paras=q.modelAnswer.text.split(/\n+/).filter(Boolean),[intro,over]=WHY[q.id]||[];
    out.push({id:`model-${q.id}`,cat:t==='t1'?'model1':'model2',task:t,title:q.title,text:q.modelAnswer.text,why:`Plan it follows: ${q.outlineHints.join('; ')}.`,q});
    if(intro)out.push({id:`intro-${q.id}`,cat:'intro',task:t,title:q.title,text:paras[0],why:intro});
    const o=t==='t1'&&paras.find(p=>p.startsWith('Overall'));
    if(o&&over)out.push({id:`overview-${q.id}`,cat:'overview',task:t,title:q.title,text:o,why:over});
  }
  return out.concat(CORE.map(([cat,task,title,text,why],i)=>({id:`core-${i}`,cat,task,title,text,why})));
}

export function mountLibrary(panel,ui,store,saved){
  const all=entries(),have=new Set(saved.map(n=>n.id)),f=ui.lib??={cat:'all',task:'all',q:''};
  const box=document.createElement('section');box.className='wbox';
  const opts=(o,sel)=>Object.entries(o).map(([v,l])=>`<option value="${v}"${v===sel?' selected':''}>${l}</option>`).join('');
  box.innerHTML=`<h2>Band 9 Writing Library</h2><p>Study why each example works. Memorising model answers or templates does not guarantee Band 9.</p><p class="mute">Companion material. No answer here has been scored by an examiner.</p>
  <div class="lw-bar"><select data-k="cat" aria-label="Category">${opts({all:'All categories',...CATS},f.cat)}</select><select data-k="task" aria-label="Task">${opts({all:'Both tasks',t1:'Task 1',t2:'Task 2'},f.task)}</select><input data-k="q" placeholder="Search the library" aria-label="Search the library" value="${esc(f.q)}"></div><p class="werr" role="alert"></p><div class="lw-items"></div>`;
  const list=box.querySelector('.lw-items');
  const draw=()=>{
    const hits=all.filter(e=>(f.cat==='all'||e.cat===f.cat)&&(f.task==='all'||e.task===f.task)&&`${e.title} ${e.text} ${e.why}`.toLowerCase().includes(f.q.toLowerCase()));
    list.innerHTML=hits.map(e=>`<details data-id="${e.id}" data-libkind="${e.cat}"><summary>${esc(e.title)} <small class="mute">${CATS[e.cat]}</small></summary>${e.q?`<p class="wprompt">${esc(e.q.promptText)}</p><div data-vis></div>`:''}<p class="wpre">${esc(e.text)}</p><p><b>Why it works:</b> ${esc(e.why)}</p><button type="button" class="clr" data-bm="${e.id}"${have.has('wnote-bm-'+e.id)?' disabled>Saved to Notebook':'>Save to Notebook'}</button></details>`).join('')||'<p>No entries match. Change a filter or clear the search.</p>';
    // charts are built on first open
    list.querySelectorAll('details').forEach(d=>d.addEventListener('toggle',()=>{const v=d.querySelector('[data-vis]');if(d.open&&v&&!v.innerHTML){v.innerHTML=visualHtml(all.find(e=>e.id===d.dataset.id).q.visualAsset);bindVisualFallback(v)}}));
  };
  for(const ev of ['input','change'])box.addEventListener(ev,e=>{const k=e.target.dataset.k;e.stopPropagation();if(k){f[k]=e.target.value;draw()}});
  box.addEventListener('click',async ev=>{
    const b=ev.target.closest('[data-bm]');if(!b)return;const e=all.find(x=>x.id===b.dataset.bm);b.disabled=true;
    try{const row=await store.saveNote({id:'wnote-bm-'+e.id,type:'note',title:e.title,text:`${CATS[e.cat]}\n\n${e.text}\n\nWhy it works: ${e.why}`,questionId:e.q?.id});saved.push(row);have.add(row.id);b.textContent='Saved to Notebook'}
    catch(err){b.disabled=false;box.querySelector('.werr').textContent=`Not saved: ${err.message}`}
  });
  draw();panel.replaceChildren(box);
}
