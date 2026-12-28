// Learn to Write (#writing > Learn). Offline lesson curriculum and renderer. Lesson text is trusted app content.
// Add content: put blocks in CONTENT under the lesson id. A lesson with no blocks shows "In Development".
// Blocks: explain{title,text} compare{weak,strong,why} annotate{parts:[[text,note]]}
//         diagram{title,steps:[[label,detail]]} practice{prompt,answer} assess{items:[]}
const TITLES={
 t1:['Understanding Academic Writing Task 1','Identifying Key Features','Writing Introductions','Writing Effective Overviews','Selecting and Comparing Data','Describing Trends','Maps','Process Diagrams','Mixed Charts','Paragraph Organisation','Cohesion and Vocabulary','Common Mistakes and Advanced Techniques'],
 t2:['Understanding the Question','Identifying Question Types','Brainstorming Ideas','Developing Thesis Statements','Writing Introductions','Building Body Paragraphs','Topic Sentences','Supporting Arguments and Examples','Conclusions','Coherence and Cohesion','Advanced Vocabulary','Complex Grammar','Handling Abstract Topics','Avoiding Memorised Language','Common Mistakes','Band 9 Techniques']};

const CONTENT={
 't1-4':[
  {type:'explain',title:'What an overview does',text:'It states the main trends or differences across the whole visual, usually without figures. Without a clear overview, Task Achievement is unlikely to reach Band 7.'},
  {type:'compare',weak:'Overall, there were many changes in the chart.',strong:'Overall, car use rose throughout the period, while bus travel declined and remained the least popular option by the end.',why:'The strong version names what changed, in which direction, and how the items ranked.'},
  {type:'annotate',parts:[['Overall,','Signals the summary.'],['car use rose throughout the period,','Main trend.'],['while bus travel declined','Contrasting trend.'],['and remained the least popular option by the end.','Ranking, with no figures.']]},
  {type:'diagram',title:'Build an overview',steps:[['Scan','Look at the start, the end and the extremes.'],['Group','Put items that move alike together.'],['Choose','Keep the two biggest features.'],['Write','Use one or two sentences without figures.']]},
  {type:'practice',prompt:'Sales of tea fell from 40% to 25% while coffee climbed from 20% to 45% (2000 to 2020). Write a one-sentence overview.',answer:'Overall, coffee overtook tea over the two decades, as the former gained popularity and the latter lost it.'},
  {type:'assess',items:['My overview covers the whole visual.','It names at least two key features.','It contains no unnecessary figures.']}],
 't2-4':[
  {type:'explain',title:'What a thesis does',text:'It answers the exact question and tells the reader your position. In opinion essays, keep that position the same to the last line.'},
  {type:'compare',weak:'This essay will discuss public transport and give my opinion.',strong:'I largely agree that cities should fund free public transport, because it cuts congestion and helps low-income residents reach work.',why:'The strong version states the position and previews two reasons.'},
  {type:'annotate',parts:[['I largely agree','Position and its strength.'],['that cities should fund free public transport,','The issue, in your words.'],['because it cuts congestion','Reason for body paragraph 1.'],['and helps low-income residents reach work.','Reason for body paragraph 2.']]},
  {type:'diagram',title:'From question to thesis',steps:[['Task','Find every part you must answer.'],['Position','Decide what you think.'],['Reasons','Pick two you can develop.'],['Thesis','Join position and reasons.']]},
  {type:'practice',prompt:'Some people think university should be free. To what extent do you agree or disagree? Write your thesis.',answer:'I partly agree: tuition should be free for subjects with serious staff shortages, but other students can fairly share the cost.'},
  {type:'assess',items:['My thesis answers every part of the question.','My position is clear.','My body paragraphs can deliver what it promises.']}]};

export const LESSONS=Object.entries(TITLES).flatMap(([task,list])=>list.map((title,i)=>{const id=`${task}-${i+1}`;return{id,task,n:i+1,title,blocks:CONTENT[id]||[]}}));
export const statusLabel=l=>l.blocks.length?'Curriculum Ready':'In Development';
const badge=l=>`<span class="st ${l.blocks.length?'ok':'av'}">${statusLabel(l)}</span>`;
const fold=(title,body,open)=>`<details${open?' open':''}><summary>${title}</summary>${body}</details>`;

const BLOCKS={
 explain:(b,i)=>fold(b.title,`<p>${b.text}</p>`,!i),
 compare:b=>fold('Weak and strong examples',`<p class="lw-weak"><b>Weak:</b> ${b.weak}</p><p class="lw-strong"><b>Strong:</b> ${b.strong}</p><p>${b.why}</p>`),
 annotate:b=>fold('Annotated sentence',`<p>Select a part to see what it does.</p><p>${b.parts.map(([t,n])=>`<button type="button" class="lw-part" aria-pressed="false" data-note="${n}">${t}</button>`).join(' ')}</p><p class="lw-out" aria-live="polite"></p>`),
 diagram:b=>fold(b.title,`<div class="lw-flow">${b.steps.map(([t,n])=>`<button type="button" class="lw-part" aria-pressed="false" data-note="${n}">${t}</button>`).join('<span aria-hidden="true">›</span>')}</div><p class="lw-out" aria-live="polite">Select a step.</p>`),
 practice:b=>fold('Practice',`<p>${b.prompt}</p><textarea rows="3" aria-label="Your answer"></textarea>${fold('Show a sample answer',`<p>${b.answer}</p>`)}`),
 assess:b=>fold('Self-assessment',b.items.map(t=>`<label class="lw-check"><input type="checkbox"> ${t}</label>`).join('')+'<p class="mute">For your own reflection. Answers and ticks are not saved.</p>')};

export const lessonHtml=l=>`<button type="button" class="clr" data-l="">Back to all lessons</button><h2 tabindex="-1">${l.title}</h2><p class="lw-meta"><span>Task ${l.task[1]}</span><span>Lesson ${l.n}</span>${badge(l)}</p>${l.blocks.length?l.blocks.map((b,i)=>BLOCKS[b.type](b,i)).join(''):'<div class="lw-soon" role="note"><span class="lw-ic" aria-hidden="true">✍️</span><div><strong>This lesson is still being written.</strong><p>The existing Writing lessons cover <mark>related material</mark>.</p><a class="btn lw-go" href="#masterclass-writing">Open Writing lessons</a></div></div>'}`;

export const listHtml=()=>`<h2>Learn to Write</h2>${['t1','t2'].map(t=>`<h3>Task ${t[1]}</h3><ol class="lw-list">${LESSONS.filter(l=>l.task===t).map(l=>`<li><button type="button" data-l="${l.id}"><span>${l.title}</span>${badge(l)}</button></li>`).join('')}</ol>`).join('')}<p class="wacts"><a class="btn sec" href="#masterclass-writing">Writing lessons</a><a class="btn sec" href="#tips-writing">Writing tips</a></p>`;

export function mountLearn(panel,ui){
  const box=document.createElement('section');box.className='wbox';
  const draw=()=>{const l=LESSONS.find(x=>x.id===ui.lesson);box.innerHTML=l?lessonHtml(l):listHtml()};
  box.addEventListener('click',e=>{
    const go=e.target.closest('[data-l]'),part=e.target.closest('[data-note]');
    if(go){const from=ui.lesson;ui.lesson=go.dataset.l;history.replaceState({...history.state,lesson:ui.lesson},'');draw();(box.querySelector(ui.lesson?'h2':`[data-l="${from}"]`))?.focus()}
    else if(part){const d=part.closest('details');d.querySelectorAll('[data-note]').forEach(b=>b.setAttribute('aria-pressed',b===part));d.querySelector('.lw-out').textContent=part.dataset.note}
  });
  draw();panel.replaceChildren(box);
}
