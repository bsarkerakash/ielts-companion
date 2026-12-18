// Pronunciation Academy part 3A: minimal-pair data (pure; no DOM, no storage).
// Pair: {id, a, b (IPA, no slashes), tip (English), bn (short Bengali hint, Hind Siliguri in the UI), items:[[wordWithA, wordWithB], ...]}
// Every item is a real minimal pair: the two words differ only in the sound a vs b. Words are played with the shared audio helper (js/pron-audio.js).
export const PAIRS = [
  { id: 'mp-i-ii', a: 'ɪ', b: 'iː',
    tip: '/iː/ is longer and tenser with spread lips; /ɪ/ is short and relaxed. Do not turn “ship” into “sheep”.',
    bn: '/ɪ/ ছোট ও ঢিলে; /iː/ লম্বা ও টানটান। ship আর sheep এক নয়।',
    items: [['ship', 'sheep'], ['bit', 'beat'], ['live', 'leave'], ['sit', 'seat'], ['fill', 'feel'], ['still', 'steal'], ['hit', 'heat'], ['chip', 'cheap']] },
  { id: 'mp-v-w', a: 'v', b: 'w',
    tip: 'For /v/ the top teeth touch the lower lip and the voice buzzes; for /w/ the lips round and no teeth touch.',
    bn: '/v/-তে উপরের দাঁত নিচের ঠোঁট ছোঁয়; /w/-তে ঠোঁট গোল, দাঁত ছোঁয় না।',
    items: [['vine', 'wine'], ['vest', 'west'], ['veil', 'wail'], ['vet', 'wet'], ['verse', 'worse'], ['vow', 'wow'], ['vary', 'wary'], ['vent', 'went']] },
  { id: 'mp-th-s', a: 'θ', b: 's',
    tip: 'For /θ/ the tongue tip rests lightly between the teeth; for /s/ it stays behind the teeth and makes a thin hiss.',
    bn: '/θ/-তে জিভের ডগা দাঁতের মাঝে; /s/-এ দাঁতের পেছনে, জিভ বাইরে আসে না।',
    items: [['think', 'sink'], ['thick', 'sick'], ['thumb', 'sum'], ['thank', 'sank'], ['path', 'pass'], ['mouth', 'mouse'], ['theme', 'seem'], ['thin', 'sin']] },
  { id: 'mp-sh-s', a: 'ʃ', b: 's',
    tip: '/ʃ/ pulls the tongue back with slightly rounded lips; /s/ is further forward with spread lips and a higher hiss.',
    bn: '/ʃ/-তে জিভ পেছনে, ঠোঁট সামান্য গোল (শ); /s/-এ জিভ সামনে (স)।',
    items: [['ship', 'sip'], ['shy', 'sigh'], ['shore', 'sore'], ['shell', 'sell'], ['shine', 'sign'], ['sheet', 'seat'], ['shave', 'save'], ['shock', 'sock']] },
  { id: 'mp-ae-e', a: 'æ', b: 'e',
    tip: '/æ/ needs a wide open mouth and a low jaw; /e/ is mid and smaller. “Bad” opens wider than “bed”.',
    bn: '/æ/-তে মুখ বেশি খোলা, চোয়াল নিচে; /e/-তে মুখ কম খোলা।',
    items: [['bad', 'bed'], ['man', 'men'], ['pan', 'pen'], ['bat', 'bet'], ['sat', 'set'], ['pat', 'pet'], ['land', 'lend'], ['had', 'head']] },
  { id: 'mp-r-l', a: 'r', b: 'l',
    tip: 'For /l/ the tongue tip touches the ridge behind the top teeth; for /r/ the tongue curls back and touches nothing.',
    bn: '/l/-এ জিভের ডগা দাঁতের পেছনের মাড়ি ছোঁয়; /r/-এ জিভ গুটানো, কিছু ছোঁয় না।',
    items: [['right', 'light'], ['rock', 'lock'], ['road', 'load'], ['red', 'led'], ['rice', 'lice'], ['rake', 'lake'], ['grass', 'glass'], ['fry', 'fly']] },
];
export const getPair = id => PAIRS.find(p => p.id === id) || null;
export const hasPair = id => !!getPair(id);
