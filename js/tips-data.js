// Tips & Tricks content. Plain advice written for this app; no statistics. Tip ids are saved in progress: never rename or reuse one.
// tip: {id, t (title), steps[], trap (common mistake)}
export const TIPS={
listening:{name:'Listening',intro:'You hear each recording once, so preparation before the audio matters as much as listening.',bn:'অডিও একবারই বাজে, তাই শোনার আগে প্রশ্ন পড়ে প্রস্তুতি নেওয়াই আসল কৌশল।',tips:[
{id:'l1',t:'Use the pause before each section',steps:['Underline keywords in every question and predict the answer type: a number, a name, a place or a noun.','Notice the word limit and any words already printed around the gap.','Read the next set while the current one is still playing, if the audio allows it.'],trap:'Starting to listen without having read the questions, then trying to read and listen together.'},
{id:'l2',t:'Listen for the final answer, not the first one',steps:['Speakers often correct themselves with phrases such as “actually”, “sorry, I meant” or “no, it’s…”.','Write a first answer in pencil-style (short), then confirm it only when the speaker settles.','Expect distractors: two dates, two prices or two names may be mentioned.'],trap:'Writing down the first number you hear.'},
{id:'l3',t:'Follow the order and never get stuck',steps:['Questions follow the order of the recording, so keep your finger on the current question.','If you miss one, leave a guess and move on immediately; dwelling on it loses the next two.','Listen for signpost words (“first”, “however”, “moving on”) that mark a new question.'],trap:'Staying on a missed question and losing the following ones.'},
{id:'l4',t:'Protect easy marks: spelling, plurals, limits',steps:['Check singular or plural, capital letters for names, and numbers written as digits.','Obey the word limit exactly: “no more than two words” means two words maximum.','Use the review time at the end to check spelling of common words and the grammar around each gap.'],trap:'Right idea, wrong spelling or too many words, so no mark.'},
{id:'l5',t:'Maps and plans: orient yourself first',steps:['Find the starting point, the compass or the entrance before the audio begins.','Listen for direction language: opposite, next to, behind, to the left of, at the end of.','Follow the speaker’s route step by step instead of matching places at random.'],trap:'Labelling from a single clue without tracking where the speaker is walking.'}]},
reading:{name:'Reading',intro:'Sixty minutes for three passages. Strategy is mostly about where you spend your time.',bn:'সময়ই মূল বিষয়: প্রতিটি প্যাসেজে প্রায় ২০ মিনিট, আর প্রশ্নের শব্দের প্রতিশব্দ খুঁজুন।',tips:[
{id:'r1',t:'Skim first, then answer',steps:['Read the title, any headings and the first sentence of each paragraph to see how the passage is organised.','Spend only a couple of minutes on this; you are not trying to understand every word.','Then go to the questions and read the passage again only where a question sends you.'],trap:'Reading every sentence slowly before looking at a single question.'},
{id:'r2',t:'Scan for paraphrases, not exact words',steps:['Questions rarely copy the passage; look for synonyms and restated ideas.','Anchor on words that do not change: names, dates, numbers, capitalised terms.','Mark the location of each answer so you can return quickly when checking.'],trap:'Searching only for the exact word in the question.'},
{id:'r3',t:'True / False / Not Given: decide by the text only',steps:['True means the passage agrees; False means it says the opposite.','Not Given means the passage does not say it, even if it seems likely.','Ignore what you know from outside; ask “Does the text actually say this?”.'],trap:'Choosing False when the passage is simply silent.'},
{id:'r4',t:'Manage time and never leave a blank',steps:['Aim for roughly twenty minutes per passage; the last passage is usually the densest.','If a question takes more than about a minute and a half, make a guess, flag it and move on.','There is no penalty for a wrong answer, so answer every question.'],trap:'Spending too long on one hard question and rushing the last passage.'},
{id:'r5',t:'Matching headings: find the main idea',steps:['Read each paragraph for its central point, not for details.','Cross out headings as you use them, and watch for headings that match only a detail.','Do heading questions early if they help you map the whole passage.'],trap:'Picking a heading because one word matches a detail in the paragraph.'}]},
writing:{name:'Writing',intro:'Four criteria are marked: task response, coherence, vocabulary and grammar. Task 2 counts for more than Task 1.',bn:'টাস্ক ২-এ বেশি নম্বর, তাই প্রায় ২০ মিনিট টাস্ক ১ এবং ৪০ মিনিট টাস্ক ২-এর জন্য রাখুন।',tips:[
{id:'w1',t:'Task 1: write a clear overview',steps:['Spend a minute finding the main trends or biggest differences.','State them in an overview paragraph, without detailed numbers.','Then support with selected data; do not describe every figure, and give no opinion.'],trap:'Listing numbers with no overview of the overall picture.'},
{id:'w2',t:'Task 2: plan for five minutes',steps:['Underline every part of the question, so that you answer all of it.','Decide your position and two or three main ideas before writing.','Give each body paragraph one main point, an explanation and a specific example.'],trap:'Starting at once and discovering a new opinion halfway through.'},
{id:'w3',t:'Split your sixty minutes',steps:['About twenty minutes for Task 1 (at least 150 words) and about forty for Task 2 (at least 250 words).','Keep three to five minutes at the end of each task to check.','Stop Task 1 on time; extra polish there costs marks in Task 2.'],trap:'Spending half the test on Task 1.'},
{id:'w4',t:'Make the paragraphs flow',steps:['One idea per paragraph, with a clear topic sentence.','Use a range of linking words naturally, and use reference words such as this, these, such.','Do not start every sentence with a linker.'],trap:'Overusing “Firstly, Secondly, Moreover” in every paragraph.'},
{id:'w5',t:'Show range with control',steps:['Paraphrase the question in your introduction instead of copying it.','Mix simple and complex sentences, but only use structures you can write accurately.','Proofread for articles, subject–verb agreement, plurals and punctuation.'],trap:'Memorised templates and rare words used wrongly.'}]},
speaking:{name:'Speaking',intro:'Eleven to fourteen minutes with an examiner. The aim is natural, extended answers, not perfect ones.',bn:'ছোট উত্তর নয়: উত্তর, কারণ ও উদাহরণ দিয়ে কথা বাড়ান, আর মুখস্থ উত্তর এড়িয়ে চলুন।',tips:[
{id:'s1',t:'Part 1: answer, reason, example',steps:['Answer the question directly in your first sentence.','Add a reason and a short real example from your own life.','Aim for two or three sentences; one-word answers show little language.'],trap:'Very short answers, or long speeches that ignore the question.'},
{id:'s2',t:'Part 2: use the minute to note keywords',steps:['Write single words for each bullet on the cue card, not whole sentences.','Cover every bullet and keep going for the full time; expect to be stopped.','If you run short, add how you felt or why it mattered.'],trap:'Writing a script and then reading it, or stopping too early.'},
{id:'s3',t:'Part 3: extend and compare',steps:['Give an opinion, a reason, then an example or a contrast.','Talk about people and society in general, not only about yourself.','Buy a moment with “That’s an interesting question” and then answer properly.'],trap:'Repeating personal answers from Part 1.'},
{id:'s4',t:'Fluency before perfection',steps:['If you make a mistake, correct it briefly and keep going.','Use a variety of fillers and linking phrases, not one repeated phrase.','Do not memorise full answers; examiners notice rehearsed speech.'],trap:'Long silences while searching for a perfect word.'},
{id:'s5',t:'Pronunciation: stress and rhythm',steps:['Stress key words and group words into natural phrases.','Vary your pitch so you do not sound flat.','Record yourself on any answer and compare it with how you want to sound.'],trap:'Worrying about accent instead of clarity and rhythm.'},
    {"id": "s6", "t": "Part 2 prep: plan your minute", "steps": ["Pick the first real, easy memory that fits; do not hunt for the most impressive one.", "Jot keywords for each bullet, never full sentences.", "Add one backup line: Before → During → After, or Future / Comparison."], "ex": "Notes: cousin · Sylhet tea garden · rain, smell · before: nervous · after: go again?", "trap": "Spending half the minute choosing a topic.", "bn": "সহজ একটি সত্যি স্মৃতি বেছে নিন, শুধু কিওয়ার্ড লিখুন, আর একটি বাড়তি পয়েন্ট রেখে দিন।"},
    {"id": "s7", "t": "Part 2: stretch a short topic naturally", "steps": ["Move along a timeline: how it began, what it is like now, what may happen next.", "Zoom in on one moment: what you saw, heard or felt.", "Contrast it with how things usually are, or used to be.", "Finish with your feeling and what you took from it."], "ex": "Finishing early? “Another thing I should mention is…” or “Looking back now…”", "trap": "Listing vague facts (“It was nice, it was good”) or saying “That’s all.”", "bn": "অতীত, বর্তমান, ভবিষ্যৎ, ছোট ছোট বিবরণ আর নিজের অনুভূতি দিয়ে কথা বাড়ান।"},
    {"id": "s8", "t": "Part 3: Answer → Reason → Example → Contrast", "steps": ["Answer: state your view first.", "Reason: say why.", "Example: use people or society, not only yourself.", "Close with a contrast or a consequence."], "ex": "“I’d say yes, mainly because… For instance… whereas… As a result…”", "trap": "Reciting a memorised frame that does not fit the question.", "bn": "আগে মত, তারপর কারণ ও উদাহরণ, শেষে তুলনা বা ফলাফল বলুন।"},
    {"id": "s9", "t": "Abstract question: make it concrete", "steps": ["Narrow it to a group, place or time you know.", "Answer for that case first.", "Then widen back to the general point."], "ex": "“That’s quite broad, so if I think about students in my country…”", "trap": "Freezing while looking for a perfect, universal answer.", "bn": "কঠিন প্রশ্নকে পরিচিত কোনো উদাহরণে নামিয়ে আনুন।"},
    {"id": "s10", "t": "Did not understand? Ask", "steps": ["Ask politely to hear the question again.", "In Part 3, you can also check what a word or idea means.", "Then answer straight away."], "ex": "“Sorry, could you say that again?” · “Do you mean… ?”", "trap": "Guessing and answering a different question, or asking after almost every one.", "bn": "প্রশ্ন না বুঝলে ভদ্রভাবে আবার বলতে অনুরোধ করুন।"},
    {"id": "s11", "t": "No idea or no experience? Stay honest and speculate", "steps": ["Say briefly that you have not thought about it much.", "Offer a likely view with might, could or probably.", "Support it with one reason."], "ex": "“I’m no expert, but I’d imagine it could be because…”", "trap": "Stopping at “I don’t know.”", "bn": "জানা না থাকলেও সম্ভাব্য মত ও একটি কারণ বলুন।"},
    {"id": "s12", "t": "Two-sided question: “It depends”", "steps": ["Name what it depends on, such as age, place or money.", "Give one case for each side.", "Say which you lean towards."], "ex": "“It really depends on age. For children… but for adults… On balance…”", "trap": "Saying “it depends” and never explaining on what.", "bn": "“এটা নির্ভর করে” বললে কিসের উপর, তা স্পষ্ট করুন।"}]}};
export const ORDER=['listening','reading','writing','speaking'];

// Speaking tab extras: the four marking criteria and a pronunciation block. Advice only; no statistics.
// Rendered below the strategy cards by tips.js. Separate from TIPS so tip ids and saved progress are unaffected.
export const SPEAKING_EXTRA={
criteria:[
{id:'fc',t:'Fluency and Coherence',need:['Speak at length without obvious effort; any pause is to find an idea, not a word.','Self-correct rarely, and keep the answer moving when you do.','Link ideas clearly with a range of connectives and discourse markers, and develop each topic fully.'],habit:'Answer one Part 3 question a day for a minute: opinion, reason, example, contrast. Record it and note every long silence.',bn:'শব্দ খুঁজতে থেমে না গিয়ে ভাবনা গুছিয়ে বলুন; সংযোজক শব্দ দিয়ে উত্তর ধাপে ধাপে বাড়ান।'},
{id:'lr',t:'Lexical Resource',need:['Use a wide vocabulary flexibly and precisely, across familiar and unfamiliar topics.','Use less common and idiomatic words naturally, with correct collocations and style.','Paraphrase smoothly when you cannot recall a word.'],habit:'Pick three topic words a day with their collocations and say each in a sentence aloud. Practise explaining a forgotten word in other words.',bn:'কঠিন শব্দ মুখস্থ নয়, স্বাভাবিক কোলোকেশনসহ ব্যবহার করুন; শব্দ মনে না এলে অন্য কথায় বুঝিয়ে বলুন।'},
{id:'gra',t:'Grammatical Range and Accuracy',need:['Use a wide range of structures flexibly, not just simple sentences.','Keep most sentences error-free, with only occasional slips.','Control tenses, articles and subject–verb agreement while speaking at natural speed.'],habit:'After each recording, choose one simple sentence and upgrade it with a relative clause, conditional or passive. Then check tense, articles and agreement.',bn:'সরল বাক্যের পাশাপাশি জটিল বাক্যও ব্যবহার করুন; যে কাঠামো ঠিকভাবে বলতে পারেন সেটিই কাজে লাগান।'},
{id:'pr',t:'Pronunciation',need:['Be easy to understand throughout the test, with little strain for the listener.','Use a range of features: word and sentence stress, rhythm, chunking and intonation.','Keep your accent if you like; it should not reduce clarity.'],habit:'Shadow one minute of a clear speaker each day, copying stress and phrasing. Then record the same text in your own voice and compare.',bn:'অ্যাকসেন্ট বদলানো নয়, স্পষ্টতাই মূল লক্ষ্য; জোর, ছন্দ ও সুরের ওঠানামা অনুশীলন করুন।'}
],
pron:{
tips:[
{t:'Aim for clarity, not an accent',d:'Examiners reward speech that is easy to follow. You do not need to sound British or American.'},
{t:'Stress the key meaning words',d:'Give weight to nouns, main verbs, adjectives and negatives. Say small words such as “a”, “of” and “to” lightly.'},
{t:'Speak in thought chunks',d:'Group three to five related words, then pause briefly. Pauses between chunks sound natural and help the listener.'},
{t:'Vary your intonation',d:'In longer answers, change pitch and pace for a new idea, a contrast or an important point.'}
],
bn:'স্পষ্ট উচ্চারণই আসল: অর্থবহ শব্দে জোর দিন, ভাবনার টুকরো ধরে থামুন এবং সুরে ওঠানামা রাখুন।',
mistakes:[
{id:'rush',t:'Rushing and losing clarity',fix:'Slow down a little and pause at the end of each thought group. Clear and steady beats fast.',bn:'তাড়াহুড়ো করলে শব্দ জড়িয়ে যায়; একটু ধীরে বলুন।'},
{id:'flat',t:'Flat, monotone delivery',fix:'Lift your pitch on key words and let it fall at the end of a statement. Over-do it in practice.',bn:'একই সুরে বললে একঘেয়ে শোনায়; গুরুত্বপূর্ণ শব্দে সুর বাড়ান।'},
{id:'ends',t:'Dropping or blurring word endings',fix:'Finish final sounds such as -s, -ed, -t and -d. Practise “walked”, “plans”, “first” slowly, then at speed.',bn:'শব্দের শেষ ধ্বনি স্পষ্ট করুন, বিশেষ করে -s ও -ed।'},
{id:'stress',t:'Misplacing word stress',fix:'Check new words in a dictionary and mark the stressed syllable: PHOtograph, but phoTOGraphy.',bn:'নতুন শব্দের কোন অংশে জোর পড়বে তা অভিধানে দেখে নিন।'},
{id:'overfix',t:'Over-correcting minor slips mid-sentence',fix:'Let tiny slips go. Correct only when the meaning is unclear, then carry on.',bn:'ছোট ভুলে থেমে না গিয়ে কথা চালিয়ে যান।'}
]},
// Common Topics and Examples sub-views. Topic lists are typical areas, not predictions of any exam. Answers are examples of how to extend, not scripts to memorise.
topics:{
part1:{title:'Part 1 · Familiar topics',intro:'The examiner asks short questions about your life. Expect a few questions on each of two or three topics like these.',
 groups:[
 {t:'Work',items:['The job you do or would like to do','What you like or dislike about your work','Your workplace and colleagues','Why you chose that kind of work']},
 {t:'Study',items:['Your subject and why you chose it','Your school or university','A subject you enjoy or find difficult','How you prefer to study']},
 {t:'Hometown',items:['Where it is and what it is known for','What you like most about it','How it has changed in recent years','Whether you would live there in the future']},
 {t:'Home',items:['The kind of home you live in','Your favourite room and why','Who you live with','What you would like to change about it']},
 {t:'Daily routines',items:['A typical weekday','Whether you are a morning or an evening person','How weekends differ from weekdays','Whether you plan your day or go with the flow']},
 {t:'Free time',items:['How you relax after a busy day','Hobbies you enjoy','Time with friends and family','Something new you would like to try']},
 {t:'Books and apps',items:['Whether you enjoy reading','The kinds of books you like','Apps you use every day','Paper books or screens']},
 {t:'Food',items:['Your favourite dishes','Cooking at home or eating out','Traditional food in your country','Whether your eating habits have changed']}
 ],
 bn:'পার্ট ১-এ চেনা বিষয় থেকেই প্রশ্ন আসে; প্রতিটি বিষয়ে নিজের জীবনের সত্যি কথা ভেবে রাখুন, উত্তর মুখস্থ করবেন না।'},
part2:{title:'Part 2 · Cue-card themes',intro:'You speak alone for one to two minutes about a topic card. Most cards fall into four families, and each family has a usual set of bullet points.',
 groups:[
 {t:'People',items:['A person who has influenced you','A teacher you remember well','A friend you enjoy spending time with','A family member you admire'],pat:'Who they are, how you know them, what they are like or did, and why they matter to you.'},
 {t:'Places',items:['A place you visited on holiday','A place in nature or near water','A building you find interesting','A place where you go to relax'],pat:'Where it is, when you went, what you saw or did there, and how it made you feel.'},
 {t:'Events and experiences',items:['A celebration or festival you enjoyed','A time you helped someone','A journey you remember','A time you learned something new'],pat:'What happened, when and where, who was involved, and why it was memorable.'},
 {t:'Objects and activities',items:['A gift you gave or received','A piece of technology you use often','A hobby or sport you enjoy','Something you own that matters to you'],pat:'What it is, how you got it or started, how you use it, and why it is important.'}
 ],
 bn:'পার্ট ২-এ একটি বিষয়কার্ড দেওয়া হয়; মানুষ, স্থান, ঘটনা ও জিনিস—এই চার ধরনের অভিজ্ঞতা আগে থেকে ভেবে রাখলে অনেক কার্ডেই কাজে লাগতে পারে।'},
part3:{title:'Part 3 · Discussion areas',intro:'The examiner asks deeper, more abstract questions linked to your Part 2 topic. Talk about people and society in general, not only about yourself.',
 groups:[
 {t:'Education',items:['How teaching methods have changed','Online learning compared with classroom learning','Whether schools should focus on exams or on skills','The roles of parents and teachers']},
 {t:'Technology',items:['How technology has changed communication','Social media and young people','Whether people depend on technology too much','Artificial intelligence and the future of work']},
 {t:'Work and society',items:['A satisfying job or a high salary','Working from home or in an office','Changing careers during a lifetime','How much work should define a person']},
 {t:'Environment and change',items:['Individual or government responsibility for the environment','How cities have changed and may change','Traditions fading as life modernises','Whether people are more aware of environmental problems']}
 ],
 bn:'পার্ট ৩-এ নিজের নয়, সমাজ ও সাধারণ মানুষের কথা বলুন; মত, কারণ ও উদাহরণ দিন এবং প্রয়োজনে দুই দিকই তুলে ধরুন।'}
},
examples:[
{id:'p1-hometown',part:1,type:'Hometown',
 q:'What do you like most about your hometown?',
 thin:'I like the people. They are friendly.',
 answer:['Honestly, I’d say it’s the atmosphere. It’s a fairly small city, so life feels relaxed and people actually know their neighbours. For example, when my family moved house last year, half the street turned up to help us carry boxes. In bigger cities I’ve visited, that kind of thing seems much rarer, so I really appreciate it.'],
 notes:[['Answer','Name your main point in the first sentence: the atmosphere.'],['Reason','Explain it in your own words: small city, relaxed, people know each other.'],['Example','One small, real moment makes the answer believable: neighbours helping.'],['Link','Finish with a comparison or a feeling, then stop. Do not trail off.']],
 own:'Keep the shape, change the content. Use your own place and your own small story. If you have no story, a true “usually…” example works too.',
 bn:'প্রথম বাক্যে সরাসরি উত্তর, তারপর কারণ ও একটি ছোট সত্যি উদাহরণ—এই কাঠামো মুখস্থ না করেও যেকোনো প্রশ্নে কাজে লাগে।'},
{id:'p1-books',part:1,type:'Books and apps',
 q:'Do you prefer reading on paper or on a screen?',
 thin:'I prefer paper books. They are better.',
 answer:['I’m actually a bit split. For studying I prefer my phone, because I can look up a word straight away and carry hundreds of books around. But when I’m reading a novel before bed, I’d rather hold a paperback. Screens make my eyes tired, and I end up checking messages instead of reading. So it really depends on what I’m reading and when.'],
 notes:[['Answer','If your view is mixed, say so. “I’m a bit split” is honest and natural.'],['Reason','Give one reason for each side with a contrast: “for… but when…”.'],['Example','Use specific situations (studying, before bed), not general claims.'],['Wrap-up','Close with a short summary sentence that ties both sides together.']],
 own:'You do not need to be balanced. If you really prefer one, say so and give two reasons. Honest answers are easier to extend than invented ones.',
 bn:'সত্যিই দুই দিক থাকলে সেটাই বলুন; “এক দিকে… আবার…” ধরনের কাঠামোতে উত্তর স্বাভাবিকভাবেই বড় হয়।'},
{id:'p2-person',part:2,type:'People',
 cue:{topic:'Describe a person who has influenced you.',points:['who this person is','how you know them','what they did or said','and explain why they influenced you']},
 answer:['I’d like to talk about my old English teacher, Mr Rahman, who taught me when I was about fifteen.','I first met him in a class I was dreading, to be honest, because English was my weakest subject and I was shy about speaking. He was a tall, calm man who always wore the same grey cardigan, and what made him different was that he never made fun of a mistake. If someone got something wrong, he’d just say, “Good try, now let’s hear it again,” and somehow nobody felt embarrassed.','One thing he did that I still remember is that every Friday he asked each of us to speak for one minute about anything we liked. I chose football the first time, and my hands were shaking, but I got through it. After a few weeks, I realised I wasn’t afraid any more.','He influenced me because he showed me that confidence isn’t something you’re born with; you build it with small, regular practice. That idea has helped me far beyond English. When I’m nervous about a presentation now, I think of those Friday minutes and remind myself that I’ll improve if I keep trying. So, even though I haven’t seen him for years, I still think about him quite often.'],
 notes:[['Who','Name the person and say when they appeared in your life, in one or two sentences.'],['How you know them','Add a detail or two: a first impression, an appearance, a habit.'],['What they did','Tell one specific moment as a mini-story, not a list of qualities.'],['Why','Say what changed in you, then link it to the present.']],
 own:'Follow the order of the bullets, but use any person and any story that is true for you. If you run out of things to say, go back to how you felt at the time.',
 bn:'কার্ডের চারটি পয়েন্ট ধরে এগোন, একটি নির্দিষ্ট ঘটনা গল্পের মতো বলুন এবং শেষে বর্তমানের সঙ্গে যোগ করুন।'},
{id:'p2-journey',part:2,type:'Events and experiences',
 cue:{topic:'Describe a memorable journey you took.',points:['where you went','who you went with','what happened during the journey','and explain why it was memorable']},
 answer:['I’d like to describe a train journey I took with my cousin two summers ago, from our city to a small town in the hills.','We went together, just the two of us, which was unusual because we normally travel with the whole family. We’d planned to leave early in the morning, but we ended up running to the station because my bus got stuck in traffic. We jumped on the train just as the doors were closing.','The journey was supposed to take five hours, but halfway through, the train stopped for almost two hours because of a problem on the track. At first we were annoyed, but then a group of local passengers started sharing snacks and telling stories, and we ended up laughing with complete strangers. By the time we arrived, it was dark, and we had to find our guesthouse by asking people for directions.','It was memorable because almost nothing went to plan, and yet it became one of the best trips of my life. It was the first time I’d really relied on myself rather than on my parents, and it taught me that unexpected situations can be more enjoyable than perfect ones. I still laugh about it whenever my cousin and I talk.'],
 notes:[['Where and who','Set the scene quickly, with one detail that makes it yours.'],['What happened','Use the past simple for the story. Use “had planned” or “was supposed to” for background.'],['Complication','A small problem gives you natural things to describe and a reason to keep talking.'],['Why','Close in the present: how you see the journey now and what it taught you.']],
 own:'Notice that no sentence is fancy. The length comes from detail: what went wrong, who said what, how you felt. Build from true details instead of learning a story.',
 bn:'অতীতের গল্প বলতে সরল অতীত কাল ব্যবহার করুন; ছোট একটি সমস্যা বা মজার ঘটনা থাকলে বলার মতো কথা নিজে থেকেই আসে।'},
{id:'p3-phones',part:3,type:'Technology',
 q:'Do you think people spend too much time on their phones?',
 thin:'Yes. Everyone uses phones too much.',
 answer:['I think in many cases, yes, particularly among younger people. A lot of people seem to check their phones almost automatically, even in the middle of a conversation, which probably makes it harder to concentrate on anything for long. For instance, you often see a whole family at a restaurant with everyone looking at a screen. Having said that, phones aren’t all bad. They let people stay in touch with relatives abroad, and many people use them to learn new things, so I’d say the problem isn’t the phone itself but how people use it.'],
 notes:[['Opinion','Add a softener such as “in many cases” so you do not sound absolute.'],['Reason','Explain the effect: less concentration, interrupted conversations.'],['Example','Use people in general (“you often see…”), not only your own life.'],['Contrast','“Having said that…” shows you can see the other side.'],['Conclusion','End with one clear sentence that sums up your view.']],
 own:'You may hold the opposite opinion. Any view is fine in Part 3, as long as you give a reason and an example.',
 bn:'পার্ট ৩-এ মত, কারণ, সাধারণ উদাহরণ ও বিপরীত দিক দিন; “আমি”-র বদলে “মানুষ” বা “সমাজ” নিয়ে বলুন।'},
{id:'p3-education',part:3,type:'Education',
 q:'How do you think education might change in the future?',
 thin:'It will be more online.',
 answer:['I’d imagine it will become far more flexible. With online platforms, students can already follow courses from teachers in other countries, so I suspect classrooms will increasingly be mixed with digital learning rather than replaced by it. For example, someone working in marketing can now take a short data course in the evening and use it at work the following week. That said, I don’t think teachers will disappear, because young children in particular need guidance and encouragement, which a screen can’t really provide. Perhaps the biggest change will be that people keep studying throughout their lives, because jobs are changing so quickly.'],
 notes:[['Prediction','Speculate with “I’d imagine”, “I suspect” or “probably”. Nobody expects certainty.'],['Reason','Say what is already happening that makes your prediction likely.'],['Example','A specific, realistic situation makes an abstract idea concrete.'],['Concession','“That said…” limits your claim and adds a second point.'],['Bigger idea','Finish with a wider point about society, not a repeat of the first sentence.']],
 own:'Questions about the future or about change are common in Part 3. Practise the same pattern on other topics: transport, cities, work, shopping.',
 bn:'ভবিষ্যৎ নিয়ে প্রশ্নে “আমার মনে হয়”, “সম্ভবত” ধরনের নরম শব্দ ব্যবহার করুন; কেউ নিশ্চিত উত্তর আশা করে না।'}
]
};

// Writing tab extras: the four marking criteria and mock tasks with model answers (Band 8-9 style). Advice only; the questions are invented for practice.
// Rendered by tips.js under the Writing sub-switcher. Separate from TIPS so tip ids and saved progress are unaffected.
export const WRITING_EXTRA={
criteria:[
{id:'tar',t:'Task Achievement / Response',need:['Task 1: report every key feature accurately and include a clear overview. Task 2: answer every part of the question.','Task 2: state a clear position in the introduction and keep it consistent to the conclusion.','Develop each main idea with an explanation or a specific example, and stay on topic.'],habit:'Before writing, underline the task words. Then write one sentence: the overview (Task 1) or your position (Task 2).',bn:'প্রশ্নের সব অংশের উত্তর দিন; টাস্ক ১-এ স্পষ্ট ওভারভিউ এবং টাস্ক ২-এ পরিষ্কার মতামত থাকা চাই।'},
{id:'cc',t:'Coherence and Cohesion',need:['Organise ideas logically in clear paragraphs, each with one central idea.','Use a range of linking words naturally, not mechanically at the start of every sentence.','Refer back with this, these or such so that you do not repeat the same words.'],habit:'After writing, circle every linker. Replace any you used twice, and check that each paragraph’s first sentence states its main point.',bn:'প্রতিটি অনুচ্ছেদে একটি মূল ভাবনা রাখুন এবং সংযোজক শব্দ স্বাভাবিকভাবে ব্যবহার করুন, জোর করে নয়।'},
{id:'lr',t:'Lexical Resource',need:['Use a wide range of precise vocabulary, including less common words, with natural collocations.','Paraphrase the question instead of copying it, and avoid repeating the same word.','Keep spelling and word-formation errors rare, so that they never block meaning.'],habit:'Learn three collocations for each topic you study (for example, “tackle congestion”, “soaring prices”) instead of single words.',bn:'একক শব্দের বদলে শব্দজোট (collocation) শিখুন এবং প্রশ্নের শব্দ নিজের ভাষায় ঘুরিয়ে লিখুন।'},
{id:'gra',t:'Grammatical Range and Accuracy',need:['Use a mix of simple and complex structures: relative clauses, conditionals, passives and subordinate clauses.','Write many error-free sentences, with only rare slips.','Punctuate accurately, with commas for clauses and full stops that mark complete ideas.'],habit:'Proofread once for articles, tenses and subject–verb agreement. Then upgrade one simple sentence into a complex one.',bn:'সরল ও জটিল বাক্যের মিশ্রণ ব্যবহার করুন, আর লেখা শেষে আর্টিকেল, কাল ও সংখ্যার মিল যাচাই করুন।'}
],
examples:[
{id:'t1-table',task:1,type:'Table',
 q:'The table below shows the percentage of households with broadband internet in four towns in 2005, 2015 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.',
 data:{kind:'table',caption:'Households with broadband internet (%)',cols:['Town','2005','2015','2025'],rows:[['Ashford','12','48','91'],['Brenton','30','62','88'],['Clayfield','5','25','70'],['Dunmore','45','70','82']]},
 answer:[
 'The table compares the proportion of households with broadband internet in four towns in 2005, 2015 and 2025.',
 'Overall, broadband access rose steadily in every town over the 20-year period, and the gap between the best- and worst-connected towns narrowed considerably. Ashford, which began near the bottom, ended with the highest figure.',
 'In 2005, Dunmore was the clear leader, with 45% of households connected, followed by Brenton on 30%. Ashford and Clayfield lagged far behind, at 12% and just 5% respectively.',
 'By 2015, every town had made progress. Ashford saw the most dramatic growth, quadrupling to 48%, while Dunmore and Brenton reached 70% and 62%. Clayfield remained the least connected, at 25%.',
 'Over the final decade, Ashford overtook all its rivals and reached 91% by 2025, with Brenton close behind at 88%. Dunmore’s growth slowed to 82%, whereas Clayfield, although still the lowest, nearly tripled to 70%. As a result, the difference between the highest and lowest figures fell from 40 percentage points in 2005 to just 21 in 2025.'],
 notes:[['Introduction','Paraphrase the task in one sentence: what, where and when.'],['Overview','Give two main trends, with no figures: all towns rose and the gap narrowed.'],['Body 1','Describe the starting point, grouping the towns by level.'],['Body 2','Follow the changes over time, comparing the towns and using figures selectively.']],
 bn:'ওভারভিউ দিন, তারপর সংখ্যা তুলনা করুন; নিজের মতামত নয়, শুধু তথ্য লিখুন।'},
{id:'t1-process',task:1,type:'Process',
 q:'The diagram below shows the stages in recycling waste paper into new paper. Summarise the information by selecting and reporting the main features.',
 data:{kind:'steps',caption:'Stages in the process',items:['Used paper is collected from homes and offices and transported to a recycling mill.','At the mill, the paper is sorted by quality.','The paper is mixed with water and chemicals in a pulper to make wet pulp.','The pulp is screened to remove staples and plastic.','The screened pulp is washed to remove ink (de-inking).','The clean pulp is pressed between rollers and dried with hot air.','The dried paper is wound onto large reels.']},
 answer:[
 'The diagram illustrates how waste paper is recycled into new paper in a seven-stage process.',
 'Overall, the process is entirely linear, beginning with the collection of used paper and ending with the production of large reels of finished paper. Apart from the initial collection, every stage takes place at the mill, where the paper is cleaned, softened and reformed.',
 'To begin with, used paper is collected from homes and offices and transported to a recycling mill, where it is sorted by quality. It is then mixed with water and chemicals in a pulper, which breaks the fibres down into a thick, wet pulp. Next, the pulp is screened so that contaminants such as staples and pieces of plastic are removed.',
 'In the later stages, the screened pulp is washed to take out the ink, a step known as de-inking. Once it is clean, the pulp is pressed between heavy rollers, which squeeze out most of the water, and it is then dried with hot air. Finally, the dried paper is wound onto large reels, which completes the process.'],
 notes:[['Introduction','Paraphrase the title and say how many stages there are.'],['Overview','State the start, the end and the shape of the process (linear, no cycle).'],['Body 1','Cover the first stages: collection, sorting, pulping and screening.'],['Body 2','Cover the final stages, using passives and sequencers such as “once”, “then” and “finally”.']],
 bn:'ধাপগুলো ক্রমানুসারে লিখুন, ধাপ জুড়তে সংযোজক ব্যবহার করুন এবং কর্মবাচ্য (passive) কাজে লাগান।'},
{id:'t2-opinion',task:2,type:'Opinion',
 q:'Some people believe that universities should focus on teaching practical skills for employment rather than academic knowledge. To what extent do you agree or disagree? Give reasons for your answer and include any relevant examples from your own knowledge or experience.',
 answer:[
 'It is often argued that universities should prioritise job-related skills over academic study. While practical training clearly matters, I largely disagree with this view, because a degree that neglects theory would serve both graduates and society poorly.',
 'Those who favour vocational teaching have a fair point. Graduates who leave with hands-on experience, such as laboratory techniques, coding or client presentations, usually find it easier to secure their first job, and employers are spared the cost of lengthy retraining. A degree is also a major financial investment, so students understandably expect it to lead to a good career. In a competitive labour market, universities that ignore this reality risk disappointing their students.',
 'Nevertheless, academic knowledge provides something that short-term skills cannot. Specific workplace skills quickly become outdated as technology changes, whereas the ability to analyse evidence, construct an argument and learn independently remains valuable throughout a career. Employers also tend to value problem-solving and critical thinking, which academic study develops, and a graduate with only narrow technical training may struggle when an industry changes direction. An engineering graduate who understands the underlying principles, for instance, can adapt to new software far more readily than one who has only memorised a single programme. Moreover, universities are responsible for advancing research, which depends on rigorous theoretical foundations.',
 'In conclusion, although practical experience should be built into degree courses through internships and project work, it should complement rather than replace academic learning. A balanced curriculum prepares students better for both their first job and their long-term future, and it produces adaptable graduates rather than narrowly trained ones.'],
 notes:[['Introduction','Paraphrase the statement and give a clear position (largely disagree).'],['Body 1','Concede the strongest point for the other side, briefly and fairly.'],['Body 2','Develop your main argument with an explanation and one specific example.'],['Conclusion','Restate your position and summarise the reasoning, with no new ideas.']],
 bn:'ভূমিকায় নিজের অবস্থান জানান, প্রতিটি অনুচ্ছেদে একটি যুক্তি ও উদাহরণ দিন এবং উপসংহারে অবস্থান পুনরায় বলুন।'},
{id:'t2-discuss',task:2,type:'Discussion + opinion',
 q:'Some people think that governments should spend money on improving public transport, while others believe that building more roads is the better solution to traffic problems. Discuss both views and give your own opinion. Give reasons for your answer and include any relevant examples from your own knowledge or experience.',
 answer:[
 'People disagree about whether governments should invest in public transport or in new roads to ease urban congestion. Although road building has some short-term appeal, I believe that improving public transport is the more sustainable choice.',
 'Supporters of road construction argue that wider roads and new motorways allow vehicles to move more freely, which benefits commuters, delivery firms and emergency services alike. In areas that are poorly served by buses or trains, such as remote suburbs, private cars may also be the only realistic option, so better roads can improve access to jobs and healthcare. For these residents, the case for roads is therefore as much about fairness as convenience. Freight transport, which cannot easily use trains in every region, also relies heavily on well-maintained roads.',
 'However, new roads tend to attract additional traffic, so congestion often returns within a few years. By contrast, a reliable network of trains, trams and buses can carry far more people using the same amount of space; a single tram line, for instance, can replace hundreds of car journeys every hour. It also reduces air pollution and noise, and it offers an affordable alternative for residents who cannot afford a car. When services are frequent and fairly priced, many drivers are willing to leave their vehicles at home, which eases pressure on the roads that already exist.',
 'In summary, although roads still have a role in less connected areas, governments should give priority to public transport, as it tackles congestion, pollution and inequality at the same time, while targeted road improvements can fill the gaps that remain.'],
 notes:[['Introduction','Paraphrase both views and signal your opinion.'],['Body 1','Present the first view fairly, with a reason and a short example.'],['Body 2','Present the second view, then explain why you prefer it.'],['Conclusion','Summarise both views briefly and restate your opinion.']],
 bn:'দুই দিকই ন্যায্যভাবে আলোচনা করুন, তারপর নিজের মত স্পষ্ট করুন।'}
]};

// Reading tab extras: concise question-type tactics and two short excerpts with sample questions. Advice only; the passages are invented for practice.
// Rendered by tips.js under the Reading sub-switcher. Separate from TIPS so tip ids and saved progress are unaffected.
export const READING_EXTRA={
qtypes:[
{id:'tfng',t:'True / False / Not Given',tag:'Compare a statement with the text',
 tactics:['Find the part of the passage about the statement’s topic, then compare the claim with it closely.','Watch qualifiers such as all, always, never, only, most and may; they often change the meaning.','Decide in this order: same meaning is True, opposite meaning is False, no clear information is Not Given.'],
 trap:'Using outside knowledge to call a statement True or False when the passage says nothing about it.',
 bn:'প্যাসেজে যা আছে শুধু তা-ই দেখুন: মিল থাকলে True, উল্টো হলে False, কিছু না বললে Not Given।'},
{id:'mh',t:'Matching Headings',tag:'Match each paragraph to its main idea',
 tactics:['Read the first and last sentences of the paragraph, then pick the heading that covers the whole paragraph.','There are more headings than paragraphs, so expect some to be unused; cross out each heading you use.','Reject a heading that fits only one detail or one example.'],
 trap:'Choosing a heading because it repeats one word from the paragraph.',
 bn:'প্রতিটি অনুচ্ছেদের মূল ভাব খুঁজুন; একটি শব্দ মিলে গেলেই হেডিং বেছে নেবেন না।'},
{id:'sc',t:'Summary / Note Completion',tag:'Fill gaps with words from the passage',
 tactics:['Check the word limit first, and decide what kind of word the gap needs: a noun, a verb or a number.','Find the matching part of the passage; the gaps usually follow the order of the text.','Copy the words exactly as written, spell them correctly and read the finished sentence to check it makes sense.'],
 trap:'Writing more words than the limit allows, or changing the form of the word.',
 bn:'শব্দসীমা মানুন, ফাঁকে কোন ধরনের শব্দ বসবে তা ভাবুন এবং শব্দটি প্যাসেজ থেকেই নিন।'},
{id:'mi',t:'Matching Information',tag:'Find which paragraph holds a detail',
 tactics:['The questions are not in passage order, so look for each detail separately.','Search for the idea (an example, a reason, a comparison or a definition) rather than the exact words.','A paragraph may be used more than once or not at all, unless the instructions say otherwise.'],
 trap:'Matching on a shared keyword when the paragraph mentions the topic only in passing.',
 bn:'তথ্যটি কোন অনুচ্ছেদে আছে তা খুঁজুন; একই অনুচ্ছেদ একাধিকবার আসতে পারে।'}
],
examples:[
{id:'rx-roofs',title:'Green roofs and the city',topic:'Environment',
 paras:[
 ['A','Cities trap heat. Dark roads and rooftops absorb sunlight during the day and release it slowly at night, so urban centres are often several degrees warmer than the surrounding countryside. One practical response that has attracted growing attention is the green roof: a waterproof layer on top of a building, covered with soil and vegetation.'],
 ['B','Researchers in several European cities have compared green roofs with conventional ones. In summer trials, surface temperatures on the planted roofs stayed well below those of bare roofs, and the buildings beneath needed less air conditioning. Green roofs also absorb a large share of rainfall, which reduces the volume of water entering drains during storms.'],
 ['C','Despite these benefits, installation remains expensive, and a planted roof is considerably heavier than a conventional one, so many older buildings cannot support it without structural reinforcement. Some city councils have therefore offered grants to property owners, although it is too early to say whether such schemes will lead to widespread adoption.']],
 sets:[
 {type:'True / False / Not Given',instr:'Do the following statements agree with the information in the passage? Write TRUE, FALSE or NOT GIVEN.',
  qs:[
  {q:'In summer trials, planted roofs were cooler than bare roofs.',a:'TRUE',why:'Paragraph B says surface temperatures on planted roofs “stayed well below” bare roofs. Same meaning, so True.'},
  {q:'Older buildings can easily carry the weight of a green roof.',a:'FALSE',why:'Paragraph C says many older buildings cannot support one without reinforcement. This is the opposite, so False.'},
  {q:'Green roofs improve the air quality around a building.',a:'NOT GIVEN',why:'The passage discusses heat, air conditioning and rainwater, but never mentions air quality. Silence means Not Given.'}]},
 {type:'Note completion',instr:'Complete the notes. Write NO MORE THAN TWO WORDS from the passage for each answer.',
  qs:[
  {q:'Dark surfaces absorb sunlight by day and release heat at ______.',a:'night',why:'Paragraph A: dark roads and rooftops release the heat “slowly at night”.'},
  {q:'Some councils have offered ______ to property owners.',a:'grants',why:'Paragraph C: councils “have therefore offered grants”. The gap needs a plural noun, which fits.'}]}],
 bn:'প্যাসেজ যা বলে শুধু তা-ই বিচার করুন: কথা উল্টো হলে False, প্যাসেজ চুপ থাকলে Not Given।'},
{id:'rx-seeds',title:'Seed banks',topic:'Agriculture',
 paras:[
 ['A','For most of agricultural history, farmers saved seed from their best plants and sowed it again the following year. Over centuries this selection produced thousands of regional varieties, each adapted to its own soil and climate. In the twentieth century, however, high-yielding commercial varieties spread rapidly, and many of the older varieties were abandoned.'],
 ['B','Seed banks were created to prevent that knowledge from disappearing. Seeds are dried, sealed in airtight containers and kept at low temperatures, where many species remain viable for decades. Periodically, samples are planted so that fresh seed can be collected to replace the old stock.'],
 ['C','Their value is not only historical. Plant breeders regularly return to stored varieties in search of traits such as drought tolerance or resistance to disease, which modern crops may have lost. A variety that seemed unremarkable fifty years ago may carry the gene a breeder needs today.'],
 ['D','Seed banks are not without risks, however. A single facility can be damaged by flooding, power failure or conflict, and some species, including many tropical trees, produce seeds that cannot be dried and frozen at all. For this reason, conservationists argue that stored collections should be supported by the protection of plants in their natural habitats.']],
 sets:[
 {type:'Matching Headings',instr:'Choose the correct heading for paragraphs A, B and C from the list below. There are more headings than paragraphs.',
  list:['The limits of storage','A loss of local varieties','Seeds as a source of useful traits','How seeds are kept alive in storage','A new threat from climate change'],
  qs:[
  {q:'Paragraph A',a:'ii',why:'The whole paragraph moves from many local varieties to their abandonment. Heading ii covers that main idea.'},
  {q:'Paragraph B',a:'iv',why:'It explains drying, sealing, cold storage and regular replanting, which is how seed stays alive. Heading i is a trap: risks only appear in paragraph D.'},
  {q:'Paragraph C',a:'iii',why:'Breeders look to stored varieties for traits such as drought tolerance. Heading iii matches the main point.'}]},
 {type:'Matching Information',instr:'Which paragraph contains the following information? Write the correct letter, A–D.',
  qs:[
  {q:'a description of how stored seed is renewed',a:'B',why:'Paragraph B: samples are planted periodically so that “fresh seed” can replace the old stock.'},
  {q:'a mention of plants whose seeds cannot be frozen',a:'D',why:'Paragraph D: many tropical trees produce seeds that “cannot be dried and frozen”. Cannot be stored this way means the same thing.'}]}],
 bn:'অনুচ্ছেদের মূল ভাব ধরে হেডিং মেলান, আর তথ্য মেলানোর সময় প্রশ্নের শব্দের প্রতিশব্দ খুঁজুন।'}
]};
