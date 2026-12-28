// Original site plan for Q13–17. Theme-aware inline SVG; north is at the top.
const txt=(x,y,s)=>`<text x="${x}" y="${y}">${s}</text>`;
const mark=(l,x,y)=>`<g><circle cx="${x}" cy="${y}" r="15" style="fill:var(--panel)" stroke="currentColor" stroke-width="2"/><text x="${x}" y="${y+5}" font-weight="700">${l}</text></g>`;
const box=(x,y,w,label)=>`<rect x="${x}" y="${y}" width="${w}" height="36" rx="5" fill="none" stroke="currentColor"/>${txt(x+w/2,y+23,label)}`;
export default `<svg viewBox="0 0 600 430" style="width:100%;max-width:640px;height:auto" role="img" aria-label="Plan of Alder Marsh. The entrance is at the south. A main path runs north past a crossing path and round a pond to a footbridge over the river. Lettered places A to H.">
<path d="M0 45Q150 20 300 45T600 40" fill="none" stroke="#3b82c4" stroke-width="18" opacity=".55"/>
<path d="M300 395V225M70 270H530M300 225C190 225 190 105 300 105S410 225 300 225M300 105V25" fill="none" stroke="currentColor" stroke-width="7" opacity=".25"/>
<ellipse cx="300" cy="165" rx="68" ry="40" fill="#3b82c4" opacity=".35"/>
<g fill="currentColor" font-size="14" text-anchor="middle">${txt(300,170,'Pond')}${txt(150,27,'River')}${txt(355,25,'Footbridge')}${txt(75,160,'Woodland')}${txt(525,160,'Meadow')}${txt(300,416,'ENTRANCE')}${box(70,365,120,'Car park')}${box(390,365,140,'Visitor Centre')}${txt(565,400,'N ↑')}
${mark('A',70,270)}${mark('B',255,325)}${mark('C',345,325)}${mark('D',530,270)}${mark('E',205,165)}${mark('F',395,165)}${mark('G',260,80)}${mark('H',500,80)}</g></svg>`;
