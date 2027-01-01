// Draws the chosen Tongue Twister watch into PNG frames for the home-screen widget.
import {mountWatch} from '../pronunciation/twister-watches.js';
export const FPS=5;
const CSS='<style>text{font-family:ui-rounded,system-ui,sans-serif;font-weight:700;text-anchor:middle;dominant-baseline:central;font-variant-numeric:tabular-nums}</style>';
export async function syncWatch(plugin){
  const id=localStorage.getItem('ttWatch')||'classic',seconds=Math.min(60,+localStorage.getItem('ttSeconds')||30),key=id+':'+seconds;
  if(localStorage.getItem('wg:watch2')===key)return;
  const box=document.createElement('div'),draw=mountWatch(box,id),frames=[];
  if(draw){
    const svg=box.querySelector('svg'),canvas=document.createElement('canvas'),g=canvas.getContext('2d'),img=new Image();
    canvas.width=canvas.height=144;svg.setAttribute('width',144);svg.setAttribute('height',144);
    svg.insertAdjacentHTML('afterbegin',CSS);
    for(let i=0;i<=seconds*FPS;i++){
      draw(seconds-i/FPS,seconds);
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
      await img.decode();
      g.clearRect(0,0,144,144);g.drawImage(img,0,0,144,144);
      frames.push(canvas.toDataURL('image/png').split(',')[1]);
    }
  }
  await plugin.watch({frames,seconds});
  localStorage.setItem('wg:watch2',key);
}
