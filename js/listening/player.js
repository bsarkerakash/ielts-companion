// Local MP3 player. Recordings only: there is deliberately no speech-synthesis fallback.
let live=null;
export function stopListening(){live?.();live=null}
export function mountPlayer(box,{src,mode='practice',pending=false}){
  stopListening();
  const practice=mode==='practice';
  box.innerHTML=`<div class="lplay"><p class="lpst" role="status"></p><div class="lpc"><button type="button" class="btn" data-a="play" disabled>Play</button>${practice?`<button type="button" class="btn sec" data-a="back" disabled>−10 s</button><button type="button" class="btn sec" data-a="replay" disabled>Replay</button><select aria-label="Speed" disabled>${[0.75,1,1.25,1.5].map(v=>`<option value="${v}"${v===1?' selected':''}>${v}×</option>`).join('')}</select><input type="range" min="0" max="0" step="1" value="0" aria-label="Seek" disabled>`:''}<span class="lpt">0:00</span><button type="button" class="btn sec" data-a="retry" hidden>Retry</button></div></div>`;
  const $=s=>box.querySelector(s),status=$('.lpst'),play=$('[data-a=play]'),seek=$('input'),time=$('.lpt');
  if(pending){status.textContent='Audio Pending Production. No recording to play yet.';return}
  const a=new Audio(),say=x=>status.textContent=x,fmt=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
  const enable=on=>box.querySelectorAll('[data-a=play],[data-a=back],[data-a=replay],select,input').forEach(e=>e.disabled=!on);
  const load=()=>{say('Loading audio…');enable(false);$('[data-a=retry]').hidden=true;a.src=src;a.load()};
  a.preload='auto';
  a.oncanplay=()=>{enable(true);if(a.paused)say('Ready')};
  a.onloadedmetadata=()=>{if(seek)seek.max=Math.floor(a.duration)||0};
  a.onwaiting=()=>say('Buffering…');
  a.onplaying=()=>{play.textContent=practice?'Pause':'Playing';play.disabled=!practice;say('Playing')};
  a.onpause=()=>{play.textContent='Play';play.disabled=false;if(!a.ended)say('Paused')};
  a.onended=()=>{play.textContent='Play';say('Finished');if(!practice)play.disabled=true};
  a.ontimeupdate=()=>{time.textContent=fmt(a.currentTime);if(seek)seek.value=a.currentTime};
  a.onerror=()=>{enable(false);say('The recording could not be loaded. If you are offline, it has not been saved on this device yet.');$('[data-a=retry]').hidden=false};
  const start=()=>a.play().catch(()=>say('Playback did not start. Press Play again.'));
  box.onclick=e=>{const k=e.target.closest('[data-a]')?.dataset.a;
    if(k==='play'){if(a.paused)start();else if(practice)a.pause()} // exam: no pausing
    if(k==='back')a.currentTime=Math.max(0,a.currentTime-10);
    if(k==='replay'){a.currentTime=0;start()}
    if(k==='retry')load()};
  box.onchange=e=>{if(e.target.matches('select'))a.playbackRate=+e.target.value};
  if(seek)seek.oninput=()=>{a.currentTime=+seek.value};
  const hidden=()=>{if(document.hidden)a.pause()};
  document.addEventListener('visibilitychange',hidden);
  // Backgrounding: page hidden, or the Android activity pausing (event sent by MainActivity).
  const bg=()=>a.pause(),BG=['pagehide','ielts:pause'];
  BG.forEach(n=>globalThis.addEventListener?.(n,bg));
  live=()=>{document.removeEventListener('visibilitychange',hidden);BG.forEach(n=>globalThis.removeEventListener?.(n,bg));a.onerror=a.onpause=null;a.pause();a.removeAttribute('src');a.load();box.onclick=box.onchange=null};
  load();
}
