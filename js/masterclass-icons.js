// Masterclass track hub icons: one registry, one renderer. Inline SVG on a 24x24 grid; class "a" takes the row's shade.
const P=d=>`<path d="${d}"/>`;
const A=d=>`<path class="a" d="${d}"/>`;
const R=(x,y,w,h,a,r=1)=>`<rect${a?' class="a"':''} x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
const C=(x,y,r,a)=>`<circle${a?' class="a"':''} cx="${x}" cy="${y}" r="${r}"/>`;
export const ICONS={
// Listening
'headset-scoring':P('M4 14v-2a8 8 0 0 1 16 0v2')+R(3,13,4,7,1)+R(17,13,4,7,1)+P('M9.5 16.5l2 2 3-4'),
'prediction-waveform':P('M3 10v4M6 7v10M9 9v6M12 5v14')+P('M15 9.5a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1 .9-1 1.7M17.5 17h.01'),
'form-grid':R(4,3,16,18,0,2)+R(7,7,4,3,1)+P('M13 8.5h4')+R(7,13,4,3)+P('M13 14.5h4M7 18.5h10'),
'calendar-numbers':R(3,5,18,16,0,2)+A('M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3H3z')+P('M8 3v4M16 3v4M7 14l2-1v5M13 14c.5-1.5 3.5-1.5 3.5 0 0 1-2 2.500-3.500 4H17'),
'map-pin':P('M3 17l5-2 8 3 5-2v4l-5 2-8-3-5 2z')+A('M12 3a5 5 0 0 1 5 5c0 3-5 8-5 8s-5-5-5-8a5 5 0 0 1 5-5z')+C(12,8,1.5),
'arrows-fork':P('M12 21v-8M12 13L5 6M12 13l7-7M5 11V6h5M14 6h5v5')+C(12,19,2,1),
'dialogue-bubbles':A('M3 4h12v8H8l-4 3v-3H3z')+P('M18 9h3v8h-1v3l-4-3h-6v-2'),
'note-sheet':P('M5 3h10l4 4v14H5z')+A('M15 3v4h4z')+P('M8 10h8M8 14h3M13 14h3M8 18h8'),
'diagram-layers':A('M12 3l9 5-9 5-9-5z')+P('M3 12l9 5 9-5M3 16l9 5 9-5'),
'speaker-quote':A('M3 10h4l5-4v12l-5-4H3z')+P('M16 8v3h2c0 1-.5 2-2 2.500M20 8v3h2c0 1-.5 2-2 2.500'),
'timeline-check':P('M5 3v18M10 6h10M10 12h7M10 18h3')+C(5,6,2,1)+C(5,12,2,1)+P('M15 18l2 2 4-4'),
'audio-focus':P('M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 11v2M12 8v8M16 10v4')+C(12,12,6.500,1),
// Reading
'rubric-badge':C(12,9,6,1)+P('M8.500 14L7 21l5-3 5 3-1.500-7M9.500 9l2 2 3-4'),
'scan-lens':P('M3 5h12M3 9h5M3 13h4M3 17h6')+C(14.500,13.500,5,1)+P('M18 17l3.500 3.500'),
'synonym-bridge':R(2,4,8,6,1)+R(14,14,8,6,1)+P('M10 7h5a2 2 0 0 1 2 2v5M14 11.500l3 3 3-3M14 17H9a2 2 0 0 1-2-2v-5M4 12.500l3-3 3 3'),
'verdict-toggle':R(3,3,18,8,1,4)+C(17,7,2.500)+R(3,13,18,8,0,4)+C(7,17,2.500),
'heading-stack':R(3,3,13,4,1)+P('M3 10h18M3 13h15')+R(3,16,9,4,1)+P('M15 18h6'),
'match-pair':C(5,6,2.500,1)+C(5,18,2.500)+R(16.500,3.500,5,5)+R(16.500,15.500,5,5,1)+P('M7.500 7l9 10M7.500 17l9-10'),
'flow-steps':R(3,3,8,5,1)+R(13,16,8,5,1)+R(8,9.500,8,5)+P('M11 5.500h2a2 2 0 0 1 2 2v2M9 14.500v2a2 2 0 0 0 2 2h2'),
'chart-read':P('M3 3v18h18')+R(6,12,3,6,1)+R(11,7,3,11)+R(16,10,3,8,1),
'summary-blocks':R(3,3,18,5,1)+P('M3 12h5M16 12h5M3 16h11M3 20h15')+R(10,10.500,4,3,1),
'quote-evidence':P('M5 4h14v16H5z')+A('M8 8h3v3c0 1.500-1 2.500-2.500 3v-3H8zM13 8h3v3c0 1.500-1 2.500-2.500 3v-3H13z')+P('M8 17h8'),
'time-limit':C(12,13,8,0)+A('M12 13V5a8 8 0 0 1 8 8z')+P('M12 13V9M9 2h6M19 5l1.500 1.500'),
'accuracy-shield':A('M12 3l8 3v5c0 5-3.500 8.500-8 10-4.500-1.500-8-5-8-10V6z')+P('M8.500 12l2.500 2.500 4.500-5'),
// Writing
'criteria-grid':R(3,3,8,8,1)+R(13,3,8,8)+R(3,13,8,8)+R(13,13,8,8,1)+P('M5 7l1.500 1.500L9 5.500M15 17l1.500 1.500 2.500-3'),
'bar-chart':P('M3 20h18')+R(4,11,4,9,1)+R(10,5,4,15,1)+R(16,14,4,6,1),
'line-trend':P('M3 3v18h18M6 16l4-5 4 2 6-7M16 6h4v4')+C(10,11,1.500,1),
'pie-split':C(11,13,8)+A('M11 13V5a8 8 0 0 1 8 8z')+P('M11 13l-5.500 5.500M15 3a7 7 0 0 1 6 6'),
'table-cells':R(3,4,18,16,0,2)+A('M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3H3z')+P('M3 14.500h18M9 9v11M15 9v11'),
'process-flow':C(6,6,3,1)+C(18,6,3)+C(12,18,3,1)+P('M9.500 6h5M13 4l2 2-2 2M17 9.500l-3 5.500M7 9.500l3 5.500'),
'map-shift':P('M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14')+R(4.500,8,3,3,1)+R(16.500,12,3,3,1)+P('M10.500 11h3M12 9.500l1.500 1.500-1.500 1.500'),
'combo-chart':P('M3 3v18h18')+R(6,13,3,5,1)+R(11,11,3,7,1)+R(16,14,3,4,1)+P('M7.500 8l5-3 5 4'),
'essay-pillars':A('M3 8l9-5 9 5z')+P('M6 11v7M12 11v7M18 11v7M3 21h18'),
'thesis-spark':A('M12 3a6 6 0 0 1 3.500 11c-.8.6-1 1.200-1 2h-5c0-.8-.2-1.400-1-2A6 6 0 0 1 12 3z')+P('M10 19h4M11 21.500h2M2.500 9H4M20 9h1.500M4 3l1.500 1.500M20 3l-1.500 1.500'),
'contrast-scale':C(12,12,9)+A('M12 3a9 9 0 0 1 0 18z')+P('M12 3v18M6 12h3M15 12h3M16.500 10.500v3'),
'paragraph-blocks':P('M3 4h18M3 7h13')+R(3,10,8,11,1)+R(13,10,8,11)+P('M5 14h4M5 17h4M15 14h4M15 17h4'),
'evidence-link':A('M3 3h9v7H3z')+A('M12 14h9v7h-9z')+P('M10 14l4-4M9 11.500l-2 2a2.800 2.800 0 0 0 4 4l1-1M15 12.500l2-2a2.800 2.800 0 0 0-4-4l-1 1'),
'vocab-lens':C(10.500,10.500,7.500,1)+P('M16 16l5 5M7.500 14l3-7 3 7M8.700 11.500h3.600'),
'grammar-check':P('M3 6h12M3 11h8M3 16h6')+C(16,16,5.500,1)+P('M13.500 16l2 2 3-4'),
'polish-tick':A('M4 4h11v17H4z')+P('M7 12l2 2 4-4M19 3v6M16 6h6M19 14v4M17 16h4'),
// Speaking
'band-meter':A('M3 17a9 9 0 0 1 18 0z')+P('M12 17l4-6M6 17h.01M7.500 12.500h.01M12 11h.01M3 21h18'),
'greeting-wave':A('M7 13V6.500a1.500 1.500 0 0 1 3 0V11V5a1.500 1.500 0 0 1 3 0v6V6.500a1.500 1.500 0 0 1 3 0V13v-2.500a1.500 1.500 0 0 1 3 0V15a6 6 0 0 1-6 6h-1c-2 0-3.500-1-4.500-2.500L4 14a1.500 1.500 0 0 1 2.500-1.500z')+P('M3 6l1.500 1M4 2.500L6 5'),
'reason-chain':R(2,9,9,6,1,3)+R(13,9,9,6,1,3)+P('M8 12h8M17.500 4v3M16 5.500h3'),
'cue-card':R(3,6,15,14,0,2)+A('M3 8a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v2H3z')+P('M7 14h7M7 17h4M7 3h12a2 2 0 0 1 2 2v11'),
'story-arc':P('M3 20C6 20 8 6 13 6s5 9 8 9')+C(3,20,1.800,1)+C(13,6,2.500,1)+C(21,15,1.800,1),
'tense-shift':C(12,12,4,1)+P('M12 10v2l1.500 1M4 10a8.500 8.500 0 0 1 14-4M19 2.500V7h-4.500M20 14a8.500 8.500 0 0 1-14 4M5 21.500V17h4.500'),
'idiom-spark':A('M3 5h13v11H9l-4 4v-4H3z')+P('M9.500 7.500l1 2.500 2.500 1-2.500 1-1 2.500-1-2.500L6 11l2.500-1zM20 2v5M17.500 4.500h5'),
'opinion-fork':A('M7 14h10v7H7z')+P('M12 14v-3L6 6M12 11l6-5M5 10V5h5M14 5h5v5'),
'compare-scales':P('M12 3v18M7 21h10M4 7l8-2 8 2')+A('M1.500 13L4 7l2.500 6a2.500 2.500 0 0 1-5 0z')+A('M17.500 13L20 7l2.500 6a2.500 2.500 0 0 1-5 0z'),
'debate-bridge':P('M2 9h20M2 17c3-10 17-10 20 0M7 9v3M12 9v1M17 9v3M2 6v14M22 6v14')+C(12,4,2,1),
'filler-pause':C(12,12,9,1)+P('M9.500 8.500v7M14.500 8.500v7'),
'clarity-wave':P('M2 12h3l2-6 3 13 3-15 3 11 2-3h4')+C(20,5,2,1),
'pace-meter':C(12,13,8,1)+P('M12 13l3.500-3.500M10 2h4M12 2v3M5 6L3.500 4.500M7 16h.01M17 16h.01'),
'recap-check':R(5,4,14,17,0,2)+R(9,2.500,6,3.500,1)+P('M8 11l1.500 1.500L12 10M14 11.500h2M8 17l1.500 1.500L12 16M14 17.500h2')
};
// Matched to each class topic, not to list position.
const map=(track,names)=>names.split(' ').map((n,i)=>[`${track}-${i+1}`,n]);
export const CLASS_ICON=Object.fromEntries([
...map('listening','headset-scoring prediction-waveform form-grid calendar-numbers arrows-fork diagram-layers map-pin note-sheet speaker-quote timeline-check dialogue-bubbles audio-focus'),
...map('reading','rubric-badge scan-lens synonym-bridge verdict-toggle accuracy-shield heading-stack match-pair chart-read summary-blocks flow-steps quote-evidence time-limit'),
...map('writing','criteria-grid bar-chart line-trend pie-split table-cells map-shift process-flow combo-chart vocab-lens thesis-spark essay-pillars contrast-scale evidence-link paragraph-blocks grammar-check polish-tick'),
...map('speaking','band-meter greeting-wave reason-chain cue-card story-arc tense-shift opinion-fork compare-scales pace-meter idiom-spark debate-bridge clarity-wave filler-pause recap-check')
]);
const FALLBACK=R(5,4,14,16,1,2)+P('M8 9h8M8 13h8M8 17h5');
export const classIcon=id=>{const n=CLASS_ICON[id],ok=n&&ICONS[n];return `<span class="mc-tile" data-icon="${ok?n:'fallback'}" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">${ok||FALLBACK}</svg></span>`};
