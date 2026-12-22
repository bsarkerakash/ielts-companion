// Progress & Analytics, Step 2B: deterministic "Focus Next" priorities and the plain-text summary. Pure: no DOM, no storage, no network, no AI.
// Inputs are the results the page already computed (A = buildAnalytics, T = buildTrends, M = buildModules); nothing here reads or writes any record.
//
// Focus Next picks up to MAX_ITEMS priorities in this fixed order (the first ones that apply win; an item whose data is unreadable is skipped, never guessed):
//   1. overdue Vocabulary Bank reviews   (studied words whose saved review date has arrived; same rule as the Study Planner)
//   2. incomplete Study Planner tasks for today
//   3. Error & Revision Notebook entries marked needs-review
//   4. the weakest recorded question type (else weakest skill) in the selected period, only with enough questions to compare
// Two items never point at the same page, so the list never repeats itself.
export const MAX_ITEMS=3;
const plural=(n,w,p)=>`${n} ${n===1?w:(p||w+'s')}`;
const cap=x=>String(x||'').charAt(0).toUpperCase()+String(x||'').slice(1);
const field=(M,id,label)=>{const c=M.snapshots.find(x=>x.id===id),f=c&&c.fields.find(x=>x.label===label);return {ok:!!c&&c.status==='ok'&&!!f&&f.state==='ok',value:f?f.value:null}};

export function buildFocus(A,T,M){
  const cands=[],due=field(M,'vocabulary','Due reviews'),nb=field(M,'notebook','Needs review'),td=M.study.tasksToday,B=T.breakdown;
  if(due.ok&&due.value>0)cands.push({id:'vocab-due',title:`Review ${plural(due.value,'overdue vocabulary word')}`,detail:'Studied words whose saved review date has arrived.',route:'#vocabulary',cta:'Open Vocabulary Bank'});
  if(td.available&&td.pending>0)cands.push({id:'tasks',title:`Finish ${plural(td.pending,'planner task')} for today`,detail:`${td.completed} of ${td.total} done today.`,route:'#planner',cta:'Open Study Planner'});
  if(nb.ok&&nb.value>0)cands.push({id:'notebook',title:`Revise ${plural(nb.value,'notebook mistake')} marked needs review`,detail:'Mistakes you saved and have not yet mastered.',route:'#notebook',cta:'Open Notebook'});
  if(B.available){
    const wt=B.typeExtremes&&B.typeExtremes.weakest,ws=B.skillExtremes&&B.skillExtremes.weakest;
    if(wt)cands.push({id:'weak-type',title:`Practise ${wt.areas.join(', ')}`,detail:`Weakest question type${wt.areas.length>1?'s':''}: ${wt.accuracy}% accurate (${T.period.label}).`,route:'#reading',cta:'Open Reading Practice'});
    else if(ws)cands.push({id:'weak-skill',title:`Practise ${ws.areas.map(cap).join(', ')}`,detail:`Weakest skill: ${ws.accuracy}% accurate (${T.period.label}).`,route:'#'+ws.areas[0],cta:`Open ${cap(ws.areas[0])} Practice`});
  }
  const seen=new Set(),items=[];
  for(const c of cands){if(seen.has(c.route)||items.length>=MAX_ITEMS)continue;seen.add(c.route);items.push({...c,rank:items.length+1})}
  // evaluable = at least one of the four inputs could be read
  const evaluable=due.ok||td.available||nb.ok||B.available;
  return {status:items.length?'items':evaluable?'empty':'unavailable',items,candidates:cands.length};
}

/* ---------- plain-text summary (Copy Summary) ---------- */
const stamp=iso=>new Date(iso).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'});
const dlabel=k=>k?new Date(k+'T00:00:00').toLocaleDateString('en-GB',{dateStyle:'medium'}):'';
const NA='Unavailable';
export function summaryText(A,T,M,F){
  const K=A.kpis,P=A.period,L=[];
  L.push('IELTS Companion: Progress & Analytics summary',`Generated ${stamp(A.generatedAt)} · ${P.start?`${P.label} (${dlabel(P.start)} to ${dlabel(P.end)})`:'All Time'}`,'Read from your saved data only. Nothing is estimated or filled in.','');
  L.push('KEY FIGURES');
  L.push('Estimated overall band: '+(K.band.status==='ok'?`${K.band.value.toFixed(1)} (${K.band.source==='tests'?'latest test band in each skill':'Band Score Engine estimate'})`:K.band.status==='unavailable'?NA:'Not enough data (needs a band for all four skills)'));
  L.push('Target band: '+(K.target.status==='ok'?K.target.value.toFixed(1)+(K.target.source==='app-default'?' (app default, not chosen by you)':''):K.target.status==='unavailable'?NA:'Not set'));
  L.push(`Completed tests (${P.label}): `+(K.completed.status==='unavailable'?NA:`${K.completed.value}${K.completed.status==='ok'?` (${K.completed.full} full, ${K.completed.practice} practice)`:''}`));
  L.push(`Overall accuracy (${P.label}): `+(K.accuracy.status==='ok'?`${K.accuracy.value}% (${K.accuracy.correct} of ${K.accuracy.total} marks, ${plural(K.accuracy.attempts,'scored attempt')})`:K.accuracy.status==='unavailable'?NA:'No scored attempts'));
  L.push(`Recorded study hours (${P.label}): `+(K.hours.status==='unavailable'?NA:`${K.hours.value} h${K.hours.status==='ok'?` (${plural(K.hours.sessions,'session')} on ${plural(K.hours.days,'day')})`:''}`));
  L.push('Study streak: '+(K.streak.status==='unavailable'?NA:`${plural(K.streak.value,'day')}${K.streak.status==='ok'?`, longest ${plural(K.streak.longest,'day')}`:''}`),'');
  const S=M.study;L.push('STUDY TIME (logged sessions only)');
  if(S.totals.status==='unavailable')L.push(NA);
  else{
    L.push(S.totals.status==='ok'?`${P.label}: ${S.totals.minutes} min over ${plural(S.totals.sessions,'session')} on ${plural(S.totals.studyDays,'day')} (Focus Timer ${S.totals.timerMinutes} min, by hand ${S.totals.manualMinutes} min)`:`${P.label}: no study time logged`);
    L.push('Daily goal: '+(S.goal.value?`${S.goal.value} min`+(S.strip.goalDays?`, reached on ${S.strip.goalDays.reached} of ${S.strip.goalDays.of} active days in the last 7`:''):'not set'));
    L.push('Last 7 days (min): '+S.strip.days.map(d=>`${d.label} ${d.minutes}`).join(', '));
    L.push('Today\'s tasks: '+(S.tasksToday.available?(S.tasksToday.total?`${S.tasksToday.completed} completed, ${S.tasksToday.pending} pending`:'none planned'):NA));
    L.push(...(S.weekly.hasTargets?S.weekly.items.map(i=>`Weekly target, ${i.label}: ${i.done} of ${i.target} ${i.unit}${i.reached?' (reached)':''}`):['Weekly targets: none set']));
  }
  L.push('','BAND HISTORY');const H=T.history;
  if(!H.available)L.push(NA);
  else{
    L.push('Official scores: not tracked');
    L.push(`Full mock bands: ${H.mocks.count?`${H.mocks.count}, latest ${H.mocks.latest.band.toFixed(1)} on ${dlabel(H.mocks.latest.day)}`:'none yet'}`);
    L.push(`Band Score Engine estimates: ${H.engine.available?(H.engine.count?`${H.engine.count}, latest ${H.engine.latest.band.toFixed(1)}`:'none yet'):NA}`);
    L.push(`Single-skill practice: ${plural(H.practice.count,'scored attempt')}${H.skillBands.count?`, ${plural(H.skillBands.count,'skill band')}`:''}`);
  }
  L.push('','ACCURACY BY SKILL');const B=T.breakdown;
  if(!B.available)L.push(NA);
  else{
    const rows=B.skills.filter(s=>s.hasData);
    L.push(...(rows.length?rows.map(s=>`${cap(s.skill)}: ${s.correct}/${s.questions} correct (${s.accuracy}%)${s.unanswered!==null&&s.unanswered!==undefined?`, ${s.unanswered} unanswered`:''}`):['No scored tests yet']));
    if(B.typeExtremes.strongest)L.push(`Strongest question type: ${B.typeExtremes.strongest.areas.join(', ')} (${B.typeExtremes.strongest.accuracy}%)`,`Weakest question type: ${B.typeExtremes.weakest.areas.join(', ')} (${B.typeExtremes.weakest.accuracy}%)`);
  }
  const N=T.notebook;L.push('Notebook ('+P.label+'): '+(N.available?`${N.added} added, ${N.needsReview} needs review, ${N.mastered} mastered, ${N.reviewed} reviewed`:NA),'');
  L.push('MODULE SNAPSHOT (all time)');
  for(const c of M.snapshots)L.push(`${c.label}: `+c.fields.map(f=>`${f.label} ${f.state==='ok'?f.value+(f.of!==undefined?' of '+f.of:''):f.state==='untracked'?'not tracked':NA}`).join(', '));
  const X=M.transparency.counts;L.push('',`DATA SOURCES: ${X.connected} connected, ${X.awaiting} awaiting activity, ${X.soon} soon, ${X.unrecognised} unrecognised`,'','FOCUS NEXT');
  L.push(...(F.status==='items'?F.items.map(i=>`${i.rank}. ${i.title} (${i.detail})`):[F.status==='empty'?'Nothing urgent right now.':'Not available: the needed data could not be read.']));
  return L.join('\n');
}
