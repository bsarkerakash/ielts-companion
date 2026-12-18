// Pronunciation Academy part 3B: word-stress and sentence-stress/intonation data (pure; no DOM, no storage).
// Word stress: {id, syl:[syllables], s:index of the stressed syllable, say?:sentence played instead of the bare word, tag?:label}.
// Sentence markup: "*word" = stressed word, "^word" = nucleus (the last important word, where the pitch moves), plain word = unstressed.
// Audio: the shared helper js/pron-audio.js (kind 'word' or 'sentence'). Computer voices may not follow stress perfectly, so the UI says so.

export const STRESS_GROUPS = [
  { id: 'fam', title: 'One word family, stress moves',
    tip: 'Add a suffix and the stress can jump. Say the stressed syllable longer, louder and clearer; keep the others short.',
    bn: 'একই শব্দ-পরিবারে জোর (stress) সরে যায়। জোরের অংশটি লম্বা, জোরে ও স্পষ্ট বলুন; বাকি অংশ হালকা।',
    sets: [
      { id: 'photo', items: [{ id: 'photograph', syl: ['pho', 'to', 'graph'], s: 0 }, { id: 'photography', syl: ['pho', 'tog', 'ra', 'phy'], s: 1 }, { id: 'photographic', syl: ['pho', 'to', 'graph', 'ic'], s: 2 }] },
      { id: 'econ', items: [{ id: 'economy', syl: ['e', 'con', 'o', 'my'], s: 1 }, { id: 'economic', syl: ['ec', 'o', 'nom', 'ic'], s: 2 }, { id: 'economist', syl: ['e', 'con', 'o', 'mist'], s: 1 }] },
      { id: 'polit', items: [{ id: 'politics', syl: ['pol', 'i', 'tics'], s: 0 }, { id: 'political', syl: ['po', 'lit', 'i', 'cal'], s: 1 }, { id: 'politician', syl: ['pol', 'i', 'ti', 'cian'], s: 2 }] },
    ] },
  { id: 'nv', title: 'Noun or verb?',
    tip: 'In many two-syllable words, the noun is stressed on the first syllable and the verb on the second. The sentence shows which one you hear.',
    bn: 'অনেক দুই অক্ষরের শব্দে বিশেষ্য (noun) হলে জোর প্রথম অংশে, ক্রিয়া (verb) হলে দ্বিতীয় অংশে।',
    sets: [
      { id: 'present', items: [{ id: 'present-n', syl: ['pre', 'sent'], s: 0, tag: 'noun', say: 'This is a present for you.' }, { id: 'present-v', syl: ['pre', 'sent'], s: 1, tag: 'verb', say: 'I will present my results.' }] },
      { id: 'record', items: [{ id: 'record-n', syl: ['re', 'cord'], s: 0, tag: 'noun', say: 'Keep a record of your scores.' }, { id: 'record-v', syl: ['re', 'cord'], s: 1, tag: 'verb', say: 'Please record your answer.' }] },
      { id: 'increase', items: [{ id: 'increase-n', syl: ['in', 'crease'], s: 0, tag: 'noun', say: 'There was an increase in sales.' }, { id: 'increase-v', syl: ['in', 'crease'], s: 1, tag: 'verb', say: 'Prices increase every year.' }] },
      { id: 'import', items: [{ id: 'import-n', syl: ['im', 'port'], s: 0, tag: 'noun', say: 'Rice is a major import.' }, { id: 'import-v', syl: ['im', 'port'], s: 1, tag: 'verb', say: 'We import rice from India.' }] },
      { id: 'produce', items: [{ id: 'produce-n', syl: ['pro', 'duce'], s: 0, tag: 'noun', say: 'We sell fresh produce.' }, { id: 'produce-v', syl: ['pro', 'duce'], s: 1, tag: 'verb', say: 'Farms produce more food now.' }] },
    ] },
  { id: 'ielts', title: 'Common IELTS words',
    tip: 'Words you will use in Speaking. Put the stress in the right place and the examiner understands you more easily.',
    bn: 'IELTS Speaking-এর পরিচিত শব্দ। বড় হাতের অংশে জোর দিন; বাকি অংশ ছোট ও হালকা রাখুন।',
    sets: [{ id: 'common', items: [
      { id: 'environment', syl: ['en', 'vi', 'ron', 'ment'], s: 1 }, { id: 'education', syl: ['ed', 'u', 'ca', 'tion'], s: 2 }, { id: 'information', syl: ['in', 'for', 'ma', 'tion'], s: 2 },
      { id: 'development', syl: ['de', 'vel', 'op', 'ment'], s: 1 }, { id: 'important', syl: ['im', 'por', 'tant'], s: 1 }, { id: 'technology', syl: ['tech', 'nol', 'o', 'gy'], s: 1 },
      { id: 'university', syl: ['u', 'ni', 'ver', 'si', 'ty'], s: 2 }, { id: 'opportunity', syl: ['op', 'por', 'tu', 'ni', 'ty'], s: 2 }, { id: 'advantage', syl: ['ad', 'van', 'tage'], s: 1 }, { id: 'hotel', syl: ['ho', 'tel'], s: 1 },
    ] }] },
];

export const wordOf = it => it.syl.join('');
export const allWords = () => STRESS_GROUPS.flatMap(g => g.sets.flatMap(s => s.items));

// Sentence patterns. Levels used for the pitch line: 0 low, 1 mid, 2 high. The nucleus word glides.
export const CONTOURS = {
  fall:     { label: 'Falling', arrow: '↘', glide: [2, 0], pre: { un: 1, st: 2 }, tail: 0 },
  rise:     { label: 'Rising', arrow: '↗', glide: [0, 2], pre: { un: 0, st: 1 }, tail: 2 },
  fallrise: { label: 'Fall-rise', arrow: '↘↗', glide: [2, 0, 1], pre: { un: 1, st: 2 }, tail: 1 },
};
export const PATTERNS = [
  { id: 'fall', use: 'Statements and Wh-questions: most Part 1 and Part 3 answers. The voice drops on the last important word and sounds sure and finished.',
    bn: 'বিবৃতি ও Wh-প্রশ্নে শেষ জোরের শব্দে স্বর নামে (↘)। এতে কথায় নিশ্চয়তা ও সমাপ্তি বোঝায়।',
    items: ['I *live in a *small ^town.', 'What do you *do in your *free ^time?', 'I *really *enjoy *reading ^novels.'] },
  { id: 'rise', use: 'Yes/No questions. The voice goes up on the last important word and invites an answer.',
    bn: 'হ্যাঁ/না প্রশ্নে শেষ জোরের শব্দে স্বর ওঠে (↗)। এতে উত্তরের আমন্ত্রণ বোঝায়।',
    items: ['Do you *enjoy ^cooking?', 'Is it a *big ^city?', 'Do you *live *near the ^sea?'] },
  { id: 'fallrise', use: 'Hesitation, partial agreement or “yes, but…”. Useful when you hedge or give a balanced view in Part 3.',
    bn: 'আগে নামে, তারপর সামান্য ওঠে (↘↗)। দ্বিধা, আংশিক সম্মতি বা “হ্যাঁ, কিন্তু…” বোঝায়।',
    items: ['Well, it ^depends.', 'I’m *not ^sure.', 'That’s *partly ^true.'] },
];
export const SENTENCE_BN = 'অর্থবহ শব্দে (বিশেষ্য, ক্রিয়া, বিশেষণ) জোর দিন। in, a, the-এর মতো শব্দ দ্রুত ও হালকা বলুন। স্বরের ওঠানামা (intonation) পড়ে শেষ জোরের শব্দে।';

// "I *live in a *small ^town." -> [{w:'I', st:false, nuc:false}, ...]
export function parseSentence(src) {
  return String(src).trim().split(/\s+/).map(t => {
    const nuc = t[0] === '^', st = t[0] === '*' || nuc, w = st ? t.slice(1) : t;
    return { w, st, nuc };
  });
}
export const plainText = src => parseSentence(src).map(t => t.w).join(' ');

// Pitch levels per word: array of 1..3 levels (the nucleus gets the glide of the pattern).
export function pitchLevels(toks, type) {
  const c = CONTOURS[type] || CONTOURS.fall, ni = toks.findIndex(t => t.nuc);
  return toks.map((t, i) => t.nuc ? c.glide.slice() : ni >= 0 && i > ni ? [c.tail] : [t.st ? c.pre.st : c.pre.un]);
}
const Y = l => 8 + (2 - l) * 12; // viewBox height 40; high=8, mid=20, low=32
// One SVG path per word column (viewBox 100x40, width-stretched). Neighbouring columns share their joint, so the line is continuous.
export function columnPath(levels, i) {
  const first = l => Y(l[0]), last = l => Y(l[l.length - 1]);
  const mine = levels[i], ys = mine.map(Y);
  const y0 = i === 0 ? first(mine) : (last(levels[i - 1]) + first(mine)) / 2;
  const y1 = i === levels.length - 1 ? last(mine) : (last(mine) + first(levels[i + 1])) / 2;
  const xs = ys.length === 1 ? [50] : ys.length === 2 ? [30, 70] : [20, 50, 80];
  return `M0 ${y0} ` + ys.map((y, k) => `L${xs[k]} ${y}`).join(' ') + ` L100 ${y1}`;
}
