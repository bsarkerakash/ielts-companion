// Task 1 visuals: local SVG or an attached image, always with a text fallback so a broken image is never shown.
export const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function visualHtml(v){
  if(!v)return '';
  const d=v.data,table=d?`<details class="wv-data"><summary>Show the data as a table</summary><div class="wv-scroll"><table><thead><tr>${d.columns.map(c=>`<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${d.rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`:'';
  return `<figure class="wv"><img src="${esc(v.dataUrl||v.src)}" alt="${esc(v.alt)}"><p class="wv-miss" hidden>The picture could not be loaded. ${esc(v.alt)}</p>${table}</figure>`;
}
export function bindVisualFallback(root){
  root.querySelectorAll('.wv img').forEach(img=>img.addEventListener('error',()=>{const f=img.closest('.wv');img.remove();f.querySelector('.wv-miss').hidden=false;const d=f.querySelector('details');if(d){d.open=true;f.classList.add('failed')}},{once:true}));
}
