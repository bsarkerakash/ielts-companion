// Pronunciation Academy, part 2B-1: Articulation Guide content (pure data + one HTML string builder; no DOM, no storage).
// Short text only. Part 2B-2 adds six inline-SVG contrast diagrams (schematic side views; no images, no libraries). Every IPA symbol here must exist in pron-data.js (tests/pron-guide.mjs checks it).
// Symbols are plain strings separated by spaces; 'bn' is a brief Bengali hint (Hind Siliguri in the UI).
export const PLACES = [
  ['Bilabial', 'Both lips touch or come close together.', 'p b m w', 'দুই ঠোঁট দিয়ে তৈরি।'],
  ['Labiodental', 'The lower lip touches the upper teeth.', 'f v', 'নিচের ঠোঁট ওপরের দাঁত ছোঁয়।'],
  ['Dental', 'The tongue tip is between or just behind the teeth.', 'θ ð', 'জিভের ডগা দাঁতের মাঝে বা ঠিক পিছনে।'],
  ['Alveolar', 'The tongue tip or blade touches the ridge behind the upper teeth.', 't d s z n l', 'ওপরের দাঁতের পিছনের উঁচু অংশে জিভ।'],
  ['Post-alveolar', 'The tongue is just behind that ridge.', 'ʃ ʒ tʃ dʒ r', 'ওই উঁচু অংশের একটু পিছনে জিভ।'],
  ['Palatal', 'The middle of the tongue rises towards the hard palate.', 'j', 'তালুর দিকে জিভের মাঝখান ওঠে।'],
  ['Velar', 'The back of the tongue touches the soft palate.', 'k g ŋ', 'জিভের পিছন নরম তালুতে লাগে।'],
  ['Glottal', 'The sound is made in the throat, at the vocal folds.', 'h', 'গলার ভিতরে, স্বরতন্ত্রীর কাছে।'],
];
export const PLACE_NOTE = '/w/ also rounds the lips while the back of the tongue rises, so it is a lip-and-velar sound; it is listed under bilabial here.';
export const MANNERS = [
  ['Plosive', 'Air is fully blocked, then released with a small burst.', 'p b t d k g', 'বাতাস পুরো আটকে হঠাৎ ছাড়া হয়।'],
  ['Fricative', 'Air squeezes through a narrow gap and makes friction.', 'f v θ ð s z ʃ ʒ h', 'সরু ফাঁক দিয়ে ঘর্ষণসহ বাতাস।'],
  ['Affricate', 'A plosive that is released slowly into a fricative.', 'tʃ dʒ', 'আটকে, তারপর ঘর্ষণে ছাড়া।'],
  ['Nasal', 'The mouth is blocked and the air goes out through the nose.', 'm n ŋ', 'মুখ বন্ধ, বাতাস নাক দিয়ে।'],
  ['Liquid', 'The tongue shapes the air, but there is no friction.', 'l r', 'জিভের আকারে বাতাস, ঘর্ষণ নেই।'],
  ['Glide', 'A quick movement into the next vowel.', 'j w', 'দ্রুত পরের স্বরে গড়িয়ে যায়।'],
];
export const PAIRS = [['p', 'b'], ['t', 'd'], ['k', 'g'], ['f', 'v'], ['θ', 'ð'], ['s', 'z'], ['ʃ', 'ʒ'], ['tʃ', 'dʒ']];
export const VOICING = {
  tip: 'Touch your throat: voiced sounds buzz, voiceless sounds do not. In each pair the mouth position is the same; only the voice changes.',
  tipBn: 'গলায় আঙুল রাখুন: স্বরযুক্ত ধ্বনিতে কাঁপুনি হয়, স্বরহীনে হয় না। জোড়ার মুখের অবস্থান একই, শুধু স্বর আলাদা।',
  other: 'No partner: m n ŋ l r j w are always voiced, and h is voiceless. All vowels are voiced.',
};
// Monophthongs: height (tongue), backness (tongue), lip rounding.
export const VOWEL_HEIGHT = [['Close (high)', 'iː ɪ ʊ uː'], ['Mid', 'e ə ɜː ɔː ʌ'], ['Open (low)', 'æ ɑː ɒ']];
export const VOWEL_BACK = [['Front', 'iː ɪ e æ'], ['Central', 'ə ɜː ʌ'], ['Back', 'ɑː ɒ ɔː ʊ uː']];
export const VOWEL_ROUND = [['Spread or neutral lips', 'iː ɪ e æ ɑː ʌ ɜː ə'], ['Rounded lips', 'ɒ ɔː ʊ uː']];
export const VOWEL_NOTE = 'Diphthongs glide from the first vowel towards a second one (ɪ, ʊ or ə) within one syllable.';
export const VOWEL_BN = 'জিভ কতটা উঁচু, কতটা সামনে বা পিছনে, আর ঠোঁট গোল কি না, এই তিনটি দিয়ে স্বর আলাদা হয়।';
export const AIRFLOW = [
  ['Oral', 'Air leaves through the mouth: all vowels and most consonants.'],
  ['Nasal', 'The soft palate lowers and air leaves through the nose: m n ŋ.'],
  ['Burst', 'Air is stopped, then released: plosives, and the start of affricates.'],
  ['Friction', 'Air is squeezed through a gap: fricatives and the end of affricates.'],
  ['Free flow', 'Air passes smoothly with no friction: vowels, l r j w.'],
];
export const AIRFLOW_BN = 'বাতাস মুখ দিয়ে যায়, শুধু m n ŋ-এর সময় নাক দিয়ে; আটকে ছাড়লে বিস্ফোরণ, সরু ফাঁকে ঘর্ষণ, আর স্বরে অবাধ প্রবাহ।';

// Every IPA symbol used above (for tests).
export const symbolsIn = s => String(s).split(/\s+/).filter(Boolean);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sym = (x, cls = '') => `<button type="button" class="pn-gs${cls}" data-ipa="${esc(x)}" aria-label="Hear the sound ${esc(x)}" title="Hear /${esc(x)}/">${esc(x)}</button>`;
const chips = s => `<span class="pn-gc">${symbolsIn(s).map(x => sym(x)).join('')}</span>`;
const rows = (l, withText = true) => `<ul class="pn-gl">${l.map(([n, t, sym, bn]) => `<li><strong>${esc(n)}</strong>${withText ? `<span>${esc(t)}</span>` : ''}${chips(sym)}${bn ? `<span class="bn" lang="bn">${esc(bn)}</span>` : ''}</li>`).join('')}</ul>`;
const simple = l => `<ul class="pn-gl">${l.map(([n, sym]) => `<li><strong>${esc(n)}</strong>${chips(sym)}</li>`).join('')}</ul>`;

// Part 2B-2: six tricky contrasts. Each side is a schematic side view (face to the right): tongue path, airflow path, lip shape, voiced flag.
// Lip shapes: n neutral, v lower lip to upper teeth, r rounded and pushed out, p slightly rounded. 'stop' marks a full closure.
export const CONTRASTS = [
  { id: 'th-dh', tip: 'Same mouth shape: the tongue tip rests lightly between the teeth and air slips out over it. /θ/ is only breath; /ð/ adds a voice buzz.', bn: 'দুটিতেই জিভের ডগা দাঁতের মাঝে। θ-তে শুধু বাতাস, ð-তে গলায় কাঁপুনি।',
    a: { ipa: 'θ', voiced: false, lips: 'n', cap: 'tip between teeth, no buzz', tongue: 'M20 68C30 54 50 54 66 52C78 50 86 49 93 50Q96 52 92 55C86 58 84 62 82 68Z', flow: 'M52 46C70 44 90 45 110 47' },
    b: { ipa: 'ð', voiced: true, lips: 'n', cap: 'same shape, with buzz', tongue: 'M20 68C30 54 50 54 66 52C78 50 86 49 93 50Q96 52 92 55C86 58 84 62 82 68Z', flow: 'M52 46C70 44 90 45 110 47' } },
  { id: 'v-w', tip: 'For /v/ the lower lip touches the upper teeth and air squeezes through. For /w/ the teeth stay apart, the lips round and the back of the tongue rises.', bn: 'v-তে নিচের ঠোঁট ওপরের দাঁত ছোঁয়। w-তে দাঁত লাগে না, ঠোঁট গোল হয়।',
    a: { ipa: 'v', voiced: true, lips: 'v', cap: 'lip touches upper teeth', tongue: 'M20 68C34 62 54 62 72 62C80 62 86 64 88 68Z', flow: 'M50 52C70 52 86 46 94 44L110 40' },
    b: { ipa: 'w', voiced: true, lips: 'r', cap: 'rounded lips, back of tongue up', tongue: 'M20 68C22 44 38 40 50 48C62 56 72 62 86 68Z', flow: 'M46 46C70 46 92 46 114 46' } },
  { id: 'sh-s', tip: '/s/ is made with the tongue tip near the ridge behind the top teeth: a thin, high hiss. For /ʃ/ the tongue pulls back a little and the lips round: a softer, wider hush.', bn: 's-এ জিভের ডগা দাঁতের কাছে, সরু শিসের মতো। ʃ-তে জিভ একটু পিছনে, ঠোঁট সামান্য গোল।',
    a: { ipa: 'ʃ', voiced: false, lips: 'p', cap: 'tongue further back, lips rounded', tongue: 'M20 68C32 58 52 58 66 52C74 46 76 38 78 36Q83 38 80 46C78 54 80 62 84 68Z', flow: 'M82 44C92 46 100 47 112 48', wide: true },
    b: { ipa: 's', voiced: false, lips: 'n', cap: 'tongue tip near the teeth', tongue: 'M20 68C32 60 54 60 70 54C78 50 82 42 84 38Q88 40 85 48C84 56 84 62 86 68Z', flow: 'M86 46L112 48' } },
  { id: 'zh-j', tip: '/ʒ/ is a smooth buzzing stream with no stop, as in "vision". /dʒ/ starts with a full stop (tongue touches the ridge), then releases into the buzz, as in "judge".', bn: 'ʒ-তে বাতাস থামে না, মসৃণ কাঁপুনি। dʒ-তে আগে জিভ ঠেকে বাতাস আটকায়, তারপর ছাড়ে।',
    a: { ipa: 'ʒ', voiced: true, lips: 'p', cap: 'continuous friction, no stop', tongue: 'M20 68C32 58 52 58 66 52C74 46 76 38 78 36Q83 38 80 46C78 54 80 62 84 68Z', flow: 'M82 44C92 46 100 47 112 48', wide: true },
    b: { ipa: 'dʒ', voiced: true, lips: 'p', cap: 'full stop first, then release', tongue: 'M20 68C32 58 52 58 66 50C74 42 80 34 83 29Q88 32 84 42C82 52 82 60 86 68Z', flow: 'M56 46C64 44 72 40 79 36', stop: [80, 28, 86, 38], after: 'M88 46L112 48' } },
  { id: 'r-l', tip: 'For /r/ the tongue tip curls or bunches back and touches nothing. For /l/ the tongue tip presses the ridge behind the top teeth and air flows round the sides.', bn: 'r-এ জিভ পিছনে গুটানো, কোথাও ছোঁয় না। l-এ জিভের ডগা ওপরের দাঁতের পিছনে ঠেকে, দু-পাশ দিয়ে বাতাস।',
    a: { ipa: 'r', voiced: true, lips: 'p', cap: 'tongue curled back, no contact', tongue: 'M20 68C34 58 50 60 60 54C66 48 64 42 72 40Q77 42 73 49C70 56 78 62 84 68Z', flow: 'M44 34C66 32 82 42 92 47L112 48' },
    b: { ipa: 'l', voiced: true, lips: 'n', cap: 'tip touches the ridge', tongue: 'M20 68C34 58 52 58 64 54C74 50 82 40 85 32Q89 34 86 44C84 54 82 62 86 68Z', flow: 'M50 60C66 58 84 56 92 52L112 49', dot: [86, 30], faint: true } },
  { id: 'i-ii', tip: '/iː/ is long: the tongue is high and tense, lips spread. /ɪ/ is short and relaxed: the tongue sits a little lower and further back. "sheep" vs "ship".', bn: 'iː দীর্ঘ, জিভ উঁচু ও টানটান। ɪ হ্রস্ব, জিভ একটু নিচে ও শিথিল। sheep বনাম ship।',
    a: { ipa: 'ɪ', voiced: true, lips: 'n', cap: 'short, tongue a little lower', tongue: 'M20 68C30 60 46 56 58 50C68 44 76 41 82 43C86 46 86 54 88 60L88 68Z', flow: 'M44 44C60 38 74 36 82 37C88 38 90 46 100 47L112 48' },
    b: { ipa: 'iː', voiced: true, lips: 'n', cap: 'long, tongue high and tense', tongue: 'M20 68C30 58 46 54 58 46C68 38 76 34 82 36C86 40 86 52 88 60L88 68Z', flow: 'M44 38C60 32 74 30 82 31C88 32 90 46 100 47L112 48' } },
];
const LIPS = { n: [[94, 26, 9, 14], [94, 58, 9, 12]], v: [[94, 26, 9, 14], [91, 42, 9, 14]], r: [[94, 31, 16, 9], [94, 51, 16, 9]], p: [[94, 28, 12, 12], [94, 54, 12, 12]] };
const rect = ([x, y, w, h]) => `<rect class="lip" x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/>`;
// One side view. viewBox 124x80; classes (.a anatomy, .t tongue, .f airflow, .vb voice buzz) are styled in styles.css.
export function diagramSvg(d) {
  const l = LIPS[d.lips] || LIPS.n;
  return `<svg class="pn-dg" viewBox="0 0 124 80" role="img" aria-label="${esc(`/${d.ipa}/: ${d.cap}`)}" focusable="false">`
    + `<path class="a" d="M18 28H86L90 32M18 28V70H90M18 28Q26 30 26 40"/><path class="a tooth" d="M90 30V42H95V30ZM90 58V68H95V58Z"/>${l.map(rect).join('')}`
    + `<path class="t" d="${d.tongue}"/>`
    + `<path class="f${d.wide ? ' fw' : ''}${d.faint ? ' ff' : ''}" d="${d.flow}" marker-end="url(#pn-arr)"/>`
    + (d.stop ? `<path class="x" d="M${d.stop[0]} ${d.stop[1]}L${d.stop[2]} ${d.stop[3]}"/>` : '')
    + (d.after ? `<path class="f ff" d="${d.after}" marker-end="url(#pn-arr)"/>` : '')
    + (d.dot ? `<circle class="dot" cx="${d.dot[0]}" cy="${d.dot[1]}" r="2.4"/>` : '')
    + (d.voiced ? `<path class="vb" d="M9 42l4 4-4 4 4 4-4 4"/>` : '')
    + `</svg>`;
}
const side = d => `<figure>${sym(d.ipa, d.voiced ? ' pn-gv' : '')}${diagramSvg(d)}<figcaption>${esc(d.cap)}<small>${d.voiced ? 'voiced' : 'voiceless'}</small></figcaption></figure>`;
export const contrastsHtml = () => `<svg class="pn-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs><marker id="pn-arr" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path class="pn-arrp" d="M0 0L8 4L0 8Z"/></marker></defs></svg>`
  + `<ul class="pn-ct">${CONTRASTS.map(c => `<li id="pn-ct-${c.id}"><h4>${sym(c.a.ipa)} vs ${sym(c.b.ipa)}</h4><div class="pn-dr">${side(c.a)}${side(c.b)}</div><p class="pn-gn">${esc(c.tip)}</p><p class="bn" lang="bn">${esc(c.bn)}</p></li>`).join('')}</ul><p class="pn-gn">Schematic side views, face to the right: purple is the tongue, the dashed arrow is the air, the zigzag at the throat is the voice buzz.</p>`;

// Collapsible guide, closed by default. Native <details>, so it needs no script.
export function guideHtml() {
  return `<details class="card pn-gd" id="pn-guide"><summary>Articulation Guide <span class="tag">Fundamentals</span></summary>
    <div class="pn-gb">
    <section aria-labelledby="pn-g1"><h3 id="pn-g1">Place of articulation: where the sound is made</h3>${rows(PLACES)}<p class="pn-gn">${esc(PLACE_NOTE)}</p></section>
    <section aria-labelledby="pn-g2"><h3 id="pn-g2">Manner of articulation: how the air is shaped</h3>${rows(MANNERS)}</section>
    <section aria-labelledby="pn-g3"><h3 id="pn-g3">Voiced and voiceless pairs</h3>
      <ul class="pn-gp">${PAIRS.map(([a, b]) => `<li>${sym(a)}<small>voiceless</small>${sym(b, ' pn-gv')}<small>voiced</small></li>`).join('')}</ul>
      <p class="pn-gn">${esc(VOICING.tip)}</p><p class="pn-gn">${esc(VOICING.other)}</p><p class="bn" lang="bn">${esc(VOICING.tipBn)}</p></section>
    <section aria-labelledby="pn-g4"><h3 id="pn-g4">Vowels: tongue height, backness and lip rounding</h3>
      <h4>Tongue height</h4>${simple(VOWEL_HEIGHT)}<h4>Tongue backness</h4>${simple(VOWEL_BACK)}<h4>Lips</h4>${simple(VOWEL_ROUND)}
      <p class="pn-gn">${esc(VOWEL_NOTE)}</p><p class="bn" lang="bn">${esc(VOWEL_BN)}</p></section>
    <section aria-labelledby="pn-g5"><h3 id="pn-g5">Airflow</h3><ul class="pn-gl">${AIRFLOW.map(([n, t]) => `<li><strong>${esc(n)}</strong><span>${esc(t)}</span></li>`).join('')}</ul><p class="bn" lang="bn">${esc(AIRFLOW_BN)}</p></section>
    <section aria-labelledby="pn-g6"><h3 id="pn-g6">Tricky contrasts: see the difference</h3>${contrastsHtml()}</section>
    </div></details>`;
}
