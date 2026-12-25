// Levelled drills generated from each lesson's core notes, plus takeaway summaries. Saved answers: s.drills[classId][key].
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const plain=h=>String(h).replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').trim();
const norm=v=>plain(v).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const mask=(d,t)=>esc(String(d).split(new RegExp(plain(t).replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i')).join('…'));
const LEVEL={1:'Level 2 · Right or wrong?',2:'Level 3 · Name the idea',3:'Level 4 · Recall it'};

export function drills(L){
  const n=L.notes||[],out=[],N=n.length;if(N<3)return out;
  [0,1].forEach(i=>{const right=(N+i)%2===0,d=n[right?i:(i+1)%N][1];
    out.push({k:'tf'+i,level:1,q:`<b>${n[i][0]}</b>: ${mask(d,n[i][0])}<br>Does the description match the heading?`,opts:['Yes','No'],a:right?0:1,why:`${n[i][0]}: ${esc(n[i][1])}`})});
  [2,3].forEach((x,r)=>{const i=x%N,set=[i,(i+1)%N,(i+2)%N],a=(i+r+1)%3,order=set.map((_,j)=>set[(j-a+3)%3]);
    out.push({k:'id'+r,level:2,q:`Which idea is this? “${mask(n[i][1],n[i][0])}”`,opts:order.map(j=>n[j][0]),a,why:`This describes ${n[i][0]}.`})});
  const t=[...n.keys()].reverse().find(i=>norm(n[i][0]).split(' ').length<=3);
  if(t!==undefined)out.push({k:'type',level:3,type:true,term:n[t][0],q:`Type the heading for: “${mask(n[t][1],n[t][0])}”<br><small>Starts with “${esc(plain(n[t][0])[0])}”.</small>`,why:`The heading is ${n[t][0]}.`});
  return out;
}
export const isRight=(d,v)=>d.type?norm(v)===norm(d.term):v===d.a;

export function drillZone(L,got){
  const list=drills(L);let level=0;
  return list.map(d=>{const v=got[d.k],has=v!==undefined,ok=has&&isRight(d,v);
    const head=d.level!==level?`<h3>${LEVEL[level=d.level]}</h3>`:'';
    const answer=d.type?`<input data-type="${d.k}" aria-label="Your answer" autocomplete="off" maxlength="60" value="${has?esc(v):''}"${has?' disabled':''}> ${has?'':`<button type="button" data-check="${d.k}">Check</button>`}`
      :d.opts.map((o,j)=>`<button type="button" data-dk="${d.k}" data-a="${j}" class="${has&&j===d.a?'ok':has&&j===v?'no':''}"${has?' disabled':''}>${o}</button>`).join('');
    return `${head}<fieldset data-item="${d.k}" tabindex="-1"><legend>${d.q}</legend>${answer}${has?`<p role="status"><b>${ok?'Correct.':'Not quite.'}</b> ${d.why}</p><button type="button" data-dretry="${d.k}">Retry</button>${ok?'':` <button type="button" data-drev="${d.k}">Add to Revision</button>`}`:''}</fieldset>`}).join('');
}

export const takeaways=L=>[['Remember',L.takeaway],['Do this',L.booster],['Avoid this',L.trap]].filter(x=>x[1]).map(([h,t])=>`<li><b>${h}:</b> ${esc(t)}</li>`).join('');

// Revision-mode summary for one lesson: takeaways, scores and what to revisit.
export function summary(L,got,dgot){
  const list=drills(L),checks=L.practice||[];
  const done=checks.filter((x,i)=>got[i]!==undefined),ok=checks.filter((x,i)=>got[i]===x[2]).length;
  const dd=list.filter(d=>dgot[d.k]!==undefined),dok=dd.filter(d=>isRight(d,dgot[d.k])).length;
  const miss=[...checks.filter((x,i)=>got[i]!==undefined&&got[i]!==x[2]).map(x=>`${x[0]} <b>${x[1][x[2]]}.</b> ${x[3]}`),...dd.filter(d=>!isRight(d,dgot[d.k])).map(d=>d.why)];
  return `<div class="mc-sec mc-sum" data-sec="Key takeaways" tabindex="-1"><h3>Key takeaways</h3><ul>${takeaways(L)}</ul><p>Lesson checks: ${ok} of ${done.length} answered correctly (${checks.length} in total).${list.length?` Drills: ${dok} of ${dd.length} correct (${list.length} in total).`:''}</p>${miss.length?`<h4>Look at these again</h4><ul>${miss.map(m=>`<li>${m}</li>`).join('')}</ul>`:''}</div>`;
}
