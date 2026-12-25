// Tutoring detail added on top of the expansion data (Listening). e=example r=rule w=watch out a=try it.
// Keys are the diagram node titles (n) and mechanic card titles (m). Examples are illustrations, not exam items.
const x=(e,r)=>({e,r}), w=(e,w)=>({e,w}), a=a=>({a});
export const DEPTH={
'listening-2':{n:{
'Read the instructions and word limit':{r:'Check every new instruction; the limit can change between question sets.'},
'Mark the words around each gap':x('In “Parking costs £___ per day”, mark “parking” and “per day”.','Mark words that locate the answer, not every word.'),
'Predict the type of answer':{r:'Decide word, number, name or date before the audio starts.'},
'Guess how it might be paraphrased':{w:'Your guess is only a clue. Write what you actually hear.'}},
m:{Grammar:a('Read the line with your answer in it: does it make sense?'),'Meaning type':a('Note “number”, “place” or “person” beside each gap.'),Synonyms:a('For “children”, be ready for “kids” or “youngsters”.')}},
'listening-3':{n:{
'Heading':x('“Gym membership form” prepares you for names, fees and times.','Read it first to picture who is speaking and why.'),
'Field label':x('“Contact number:” tells you digits are coming.','Read one label ahead so a quick answer does not pass you.'),
'Speaker’s wording':w('Label “Occupation”; speaker: “I work as a nurse.”','Do not wait to hear the label word itself.'),
'Your answer':w('Write “nurse”, not “I work as a nurse”.','Count the words and check spelling.')},
m:{Limit:a('“a red folder” under a two-word limit: drop “a”.'),Tables:a('Under a “Price” column, listen for an amount.'),'Exact words':a('Heard “packed meals”? Keep the final s.')}},
'listening-4':{m:{Spelling:a('Practise: write “H, A, double R, I, S” as you hear it (Harris).'),Numbers:a('Say “fifteen, fifty” aloud and notice the stress.'),Dates:a('Pick one short format, such as “3 May”, and use it.')}},
'listening-5':{m:{Stem:a('“Why did she change course?” Listen for a reason.'),Options:a('“I thought about the bus, but I cycle now.” → cycling, not bus.'),'Two answers':a('Tick a letter only when the speaker confirms it.')}},
'listening-6':{n:{
'Read the options and paraphrase them':{r:'Note a few keywords of your own beside long options.'},
'Follow the numbered items in order':x('Items: library, café, gym. Hearing “the café” means the library answer has passed.','Know the next item’s name in advance.'),
'Wait for the speaker’s final view':{r:'Choose after the opinion is complete, especially after “but”.'},
'Check whether a letter can repeat':w('“You may use any letter more than once.”','Do not cross out a used option if repeats are allowed.')},
m:{Order:a('Keep a finger on the current item.'),Choices:a('“It closes early” can match an option about opening hours.'),Reuse:a('Look for “more than once” before you start.')}},
'listening-7':{n:{
'Find the starting point':{r:'Put your pencil on the start before the description begins.'},
'Note north, or left and right':x('Facing south on a map, your right is west.','Turn the page in your mind to face the way the walker faces.'),
'Track each turn and landmark':{e:'“Go past the pond, then take the second left.”'},
'Stop when the speaker names the place':{r:'Match the final position to a letter, then move to the next question.'}},
m:{Maps:a('Scan the landmarks and unused letters before listening.'),Plans:a('At each turn, redraw your facing direction with an arrow.'),Diagrams:a('Follow the parts in the order described, for example top to bottom.')}},
'listening-8':{n:{
'Read the word limit':{e:'“NO MORE THAN TWO WORDS”: one or two words are both acceptable.'},
'Copy the words you hear':{r:'Take the answer words straight from the recording.'},
'Test the grammar of the sentence':{a:'Check singular or plural, article and verb form.'},
'Cut extra words, check spelling':{w:'Cutting must not remove a word that changes the meaning.'}},
m:{Sentence:a('Read the whole sentence, including words after the gap.'),Summary:a('Use the sentence before a gap to know when it is coming.'),'Short answer':a('Turn “What” or “Where” into the kind of word you need.')}},
'listening-9':{m:{Correction:a('“Monday… sorry, Tuesday.” → Tuesday.'),Rejection:a('“The hall is booked, so use the lab.” → lab.'),'Change of plan':a('Listen for “instead”, “now” and “moved”.'),Paraphrase:a('“No charge” matches “free”.'),'Contradiction later in talk':a('Pencil in an early answer, ready to change it.'),'First versus final information':a('Cross out the first value when a new one is confirmed.')}},
'listening-10':{m:{Start:a('Jot 1, 2, 3 and fill each as the points arrive.'),Move:a('On a signpost, check which question you should be on.'),Stress:a('After “the key point”, listen closely to the next clause.')}},
'listening-11':{m:{Linking:a('Say “pick it up” smoothly, then listen for that joined shape.'),'Weak forms':a('Use grammar to recover “a”, “of” or “to”.'),Variation:a('Hear the same word in two accents and compare.')}},
'listening-12':{n:{
'Preview':x('Underline “date” and “cost” before the part starts.','Preview the next questions, not the finished ones.'),
'Listen':x('Missed question 14? Go straight to 15.','One lost mark should not become three.'),
'Part break':{a:'Make a quick guess for any blank, then read ahead.'},
'End':x('“two ticket” → “two tickets”.','Leave no answer blank.')},
m:{Before:a('Guess the answer type for each gap.'),During:a('Put a dot beside doubtful answers and keep going.'),Checking:a('Compare each answer with its question number.')}}
};

// Adds detail without replacing anything already written.
export function deepen(LESSONS){
  for(const [id,{n={},m={}}] of Object.entries(DEPTH)){
    const X=LESSONS[id]?.expansion;if(!X)continue;
    for(const [k,v] of Object.entries(n)){const old=X.nodes[k];X.nodes={...X.nodes,[k]:{...(typeof old==='string'?{i:old}:old),...v}}}
    X.mechanics=X.mechanics.map(([t,b,f])=>[t,b,m[t]?{...(typeof f==='string'?{i:f}:f),...m[t]}:f]);
  }
}
