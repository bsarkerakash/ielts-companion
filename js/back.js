// Android Back button (@capacitor/app). Without a listener the Android shell closes the app on every Back press.
// Order: exit question (Back again = exit) -> open pop-up -> open menu -> previous screen (nav.js history) -> ask to exit.
import {go} from './nav.js';

let ask=null;

function confirmExit(exit){
  ask=document.createElement('dialog');ask.className='exit-dlg';
  ask.setAttribute('aria-labelledby','exit-t');
  ask.innerHTML='<h2 id="exit-t">Are you sure you want to exit?</h2><div><button type="button" data-x="no">No</button><button type="button" data-x="yes">Yes</button></div>';
  const d=ask;
  d.onclick=e=>{const x=e.target.closest('button')?.dataset.x;if(x==='yes')exit();else if(x==='no')d.close()};
  d.onclose=()=>{d.remove();if(ask===d)ask=null};
  document.body.append(d);d.showModal();d.querySelector('[data-x=no]').focus();
}

export function goBack(exit){
  if(ask?.open){exit();return}
  // A pop-up closes first. "cancel" is what Escape sends, so each pop-up keeps its own closing rules.
  const open=[...document.querySelectorAll('dialog[open]')].pop();
  if(open){if(open.dispatchEvent(new Event('cancel',{cancelable:true})))open.close();return}
  const nav=document.getElementById('nav');
  if(nav?.classList.contains('open')){nav.classList.remove('open');document.getElementById('menu').setAttribute('aria-expanded','false');return}
  if(history.state?.d>0){history.back();return}
  if((location.hash.slice(1)||'dashboard')!=='dashboard'){go('dashboard');return}
  confirmExit(exit);
}

export function initBack(){
  const App=globalThis.Capacitor?.Plugins?.App;
  if(App)App.addListener('backButton',()=>goBack(()=>App.exitApp()));
}
