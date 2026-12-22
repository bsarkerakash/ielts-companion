// Registry of question packs. To add content: create a file in data/ and add one line here.
// Packs are loaded on demand (by module) with dynamic import, so the app only reads what it needs.
// Every file listed here must also be listed in FILES in sw.js, so it works offline.
export const PACKS = [
  { id: 'c10-r1', module: 'reading', load: () => import('./data/c10-r1.js') },
  { id: 'c10-r2', module: 'reading', load: () => import('./data/c10-r2.js') },
  { id: 'c10-r3', module: 'reading', load: () => import('./data/c10-r3.js') },
  { id: 'c10-r4', module: 'reading', load: () => import('./data/c10-r4.js') },
  { id: 'reading-01', module: 'reading', load: () => import('./data/reading-01.js') },
  { id: 'reading-02', module: 'reading', load: () => import('./data/reading-02.js') },
  { id: 'speaking-cp1', module: 'speaking', load: () => import('./data/speaking-cp1.js') },
  { id: 'speaking-cp2', module: 'speaking', load: () => import('./data/speaking-cp2.js') },
];
