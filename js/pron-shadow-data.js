// Pronunciation Academy part 4A-1: Shadowing Studio prompts (pure data; no DOM, no storage).
// Sentence markup (same as pron-stress-data.js): "*word" = stressed word, "^word" = nucleus (last important word, where the pitch falls).
// Every model sentence is a statement, so the nucleus is shown with a falling arrow.
// bn: one short Bengali cue (Hind Siliguri). Audio: the shared helper js/pron-audio.js, id "sh-<id>".

export const SPEEDS = [0.75, 1];
export const DEFAULT_SPEED = 1;
export const speedLabel = r => `${r}x`;

export const SHADOW_BN = 'আগে মডেলটি শুনুন, তারপর একই ছন্দে জোরে বলুন। বড় হাতের শব্দে জোর দিন, বাকি শব্দ হালকা রাখুন।';

export const SHADOW_PROMPTS = [
  { id: 'p1-free', part: 1, q: 'What do you do in your free time?',
    model: ['In my *free time, I *like to *read ^novels.', 'I also *enjoy *cooking with my ^family.'],
    bn: '‘read’ ও ‘novels’ লম্বা করে বলুন; ‘in my’ হালকা।' },
  { id: 'p1-city', part: 1, q: 'Do you prefer living in a city or in the countryside?',
    model: ['I *prefer *living in a ^city.', 'There are *more *jobs and *better ^transport.'],
    bn: '‘city’ ও ‘transport’-এ স্বর নামবে (↘)।' },
  { id: 'p2-park', part: 2, q: 'Describe a place you like to visit.',
    model: ['I’d like to *talk about a *park near my ^home.', 'I *go there *every ^weekend.', 'It is *quiet and *full of ^trees.'],
    bn: 'তিনটি ছোট বাক্য: প্রতিটির শেষ জোরের শব্দে স্বর নামান।' },
  { id: 'p2-sister', part: 2, q: 'Describe a person who has helped you.',
    model: ['I’d like to *talk about my *older ^sister.', 'She *helped me *prepare for my ^exams.', 'I am *really ^grateful.'],
    bn: '‘really’ ও ‘grateful’ আবেগ নিয়ে স্পষ্ট বলুন।' },
  { id: 'p3-lang', part: 3, q: 'Why do people learn foreign languages?',
    model: ['*Many people learn *languages for ^work.', 'It can *also *open up *new ^opportunities.'],
    bn: '‘work’ ও ‘opportunities’ শব্দে জোর, মাঝের ছোট শব্দ দ্রুত।' },
  { id: 'p3-tech', part: 3, q: 'How has technology changed education?',
    model: ['*Technology has made *learning more ^flexible.', '*Students can *study from ^anywhere.'],
    bn: '‘has made’ ও ‘can’ হালকা; ‘flexible’-এ স্বর নামান।' },
];
export const PART_LABEL = { 1: 'Part 1', 2: 'Part 2', 3: 'Part 3' };
