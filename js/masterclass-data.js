import {branch} from './masterclass-disclosure.js';
// 54-class registry and lesson content. All examples are original practice material.
import {LISTENING} from './masterclass-listening.js';
import {READING} from './masterclass-reading.js';
import {WRITING} from './masterclass-writing.js';
import {SPEAKING} from './masterclass-speaking.js';
import {WRITING_T2} from './masterclass-writing-t2.js';
const T=(key,name,level,hrs,blurb,titles)=>({key,name,level,hrs,blurb,classes:titles.split('|').map((title,i)=>({id:`${key}-${i+1}`,track:key,no:i+1,title}))});
export const TRACKS=[
T('listening','Listening','Beginner to Advanced','2–3','Understand recordings, recognise answers and master every question type.','Test Format and Band Scoring|Prediction Before Listening|Form, Note and Table Completion|Spelling, Numbers and Dates|Multiple Choice|Matching|Map, Plan and Diagram Labelling|Sentence, Summary and Short Answers|Recognising Distractors and Paraphrasing|Signposting in Lectures|Accents and Connected Speech|Test-Day Strategy'),
T('reading','Reading','Beginner to Advanced','2–3','Develop reading speed, accuracy and advanced comprehension.','Test Format and Band Scoring|Skimming and Scanning|Keywords and Paraphrasing|True, False, Not Given|Yes, No, Not Given|Matching Headings|Matching Information and Features|Multiple Choice|Completion Questions|Diagram and Flow-chart Labels|Writer’s Views and Inference|Time Management'),
T('writing','Writing','Beginner to Advanced','3–4','Learn essay structure, task analysis and Band 8–9 writing techniques.','Assessment Criteria|Task 1: Understanding Charts|Task 1: Line Graphs|Task 1: Bar and Pie Charts|Task 1: Tables and Mixed Charts|Task 1: Maps|Task 1: Processes|Task 1: Overviews and Complete Reports|Task 2: Analysing the Question|Task 2: Opinion Essays|Task 2: Discussion Essays|Task 2: Advantages and Disadvantages|Task 2: Problems and Solutions|Task 2: Two-part and Direct Questions|Task 2: Vocabulary, Grammar and Cohesion|Task 2: Band 8–9 Annotated Essay'),
T('speaking','Speaking','Beginner to Advanced','2–3','Build fluency, develop ideas and speak with confidence.','Test Format and Band Scoring|Part 1: Familiar Topics|Part 1: Extending Answers|Part 2: One-minute Planning|Part 2: Describing People and Places|Part 2: Events and Experiences|Part 3: Giving Opinions|Part 3: Comparing and Speculating|Fluency and Coherence|Lexical Resource|Grammatical Range|Pronunciation and Intonation|Handling Difficult Questions|Full Mock Interview')];
export const CLASSES=TRACKS.flatMap(t=>t.classes);
// Estimated study minutes per class, in class order.
const MINS={listening:[10,10,15,10,15,15,15,15,15,10,10,10],reading:[10,15,15,15,15,15,15,15,10,10,15,10],writing:[10,15,10,15,15,15,15,10,10,15,10,15,15,15,10,15],speaking:[10,10,10,10,10,10,10,10,10,10,10,10,15,20]};
CLASSES.forEach(c=>c.mins=MINS[c.track][c.no-1]);
// Academic Reading syllabus: three focus points per class. Metadata only, not lesson content.
[['Three passages, 40 questions, 60 minutes','One mark per answer, no penalty for guessing','How raw scores convert to bands'],
['Get the gist from headings and topic sentences','Scan for names, numbers and dates','Know when to read closely'],
['Pick search words that are hard to paraphrase','Spot synonyms and changed word forms','Check meaning, not matching words'],
['Test each statement against the facts given','Separate a contradiction from missing information','Watch words such as all, only and always'],
['Test each statement against the writer’s views','Separate opinion from reported claims','Answer No only when the view is contradicted'],
['Find the main idea of each paragraph','Reject headings that cover one detail','Solve the clearest paragraphs first'],
['Locate details that appear out of order','Match people or findings to statements','Check whether an option can be reused'],
['Underline the focus of each question','Find the evidence before reading options','Eliminate partly true distractors'],
['Keep within the word limit','Copy words exactly from the passage','Check that the grammar fits the gap'],
['Read the labels before the passage section','Follow the order of stages','Use exact words from the text'],
['Identify attitude and hedging','Draw only conclusions the text supports','Distinguish purpose from detail'],
['Aim for about 20 minutes per passage','Leave a hard question and return to it','Enter answers as you go']].forEach((f,i)=>CLASSES.find(c=>c.id==='reading-'+(i+1)).focus=f);
const bx=(x,y,w,t,c='#4F46E5')=>`<rect${c==='#4F46E5'?' class="mc-node"':''} x="${x}" y="${y}" width="${w}" height="30" rx="8" fill="${c==='#D97706'?'#B45309':c==='#16A34A'?'#047857':c}"/><text x="${x+w/2}" y="${y+19}" text-anchor="middle" fill="#fff" font-weight="600">${t}</text>`;
const art=(h,label,body)=>`<svg class="mc-fig" viewBox="0 0 320 ${h}" role="img" aria-label="${label}" font-size="12">${body}</svg>`;
const ln=d=>`<path class="mc-link" d="${d}" fill="none" stroke="#94A3B8" stroke-width="2"/>`;
const node=(title,detail)=>({title,detail});
const PARA=[['no cost','free of charge'],['limited spaces','not many places'],['scarce','hard to come by']];
const FIG9='<h3>Keep it or replace it?</h3>'+branch([[node('Hear a possible answer','Note it, then check for a change signal.')],[node('Change signal?','With a signal, take the new information. Without one, keep the first.')],[node('Yes: take the new one','A change signal replaces the first answer.'),node('No: keep the first','No signal, so the first answer stands.')]],'Keep it or replace it')+'<h3>Paraphrase map</h3>'+branch(PARA.map(([a,b])=>{const d=`Question wording <b>${a}</b> may be heard as <b>${b}</b>.`;return [node(a,d),node(b,d)]}),'Paraphrase map',{arrow:true});
export const LESSONS={
'listening-9':{intro:'Speakers often mention a wrong answer first, then change it. The question also rarely uses the same words as the recording. This class trains you to wait for the final decision and to match meaning, not words.',
notes:[['Correction','“Tuesday… sorry, that’s Thursday.” Take the replacement.'],['Rejection','“We thought about the library, but it’s being painted.” The first option is ruled out.'],['Change of plan','Listen for actually, instead, in the end, we’ve had to move it.'],['Paraphrase','“Free of charge” becomes “no cost”; “not many places” becomes “limited spaces”.'],['Contradiction later in talk','A second speaker or a later sentence cancels what sounded settled: “Not any more, it isn’t.”'],['First versus final information','Note the first value lightly in pencil, then keep or cross it out when the idea ends.']],
figure:FIG9,
examples:[['What time does the tour start?','“It used to leave at ten, but from this month it’s half past ten.”','10.30','Ten is the old time. “From this month” gives the current one.'],['Why was the workshop moved?','“Numbers were fine. The trouble was that the heating in Room 4 had packed up.”','heating failure','“Packed up” paraphrases stopped working. Attendance is the distractor.'],
['Which day is the interview?','A: “So, Monday for the interview?” B: “Monday was the plan, but the manager’s away until Wednesday, so it’s Thursday.”','Thursday','Monday is contradicted. Wednesday is when the manager returns, not the interview day.'],
{steps:[['Question','What do the students decide to research?'],['Script','“Water pollution?” “Too broad. Traffic noise?” “Done last year. Let’s stick with water, but just the local river.”'],['Track','Water → rejected as broad. Noise → rejected. Water returns, narrowed.']],reveal:[['Answer','<strong>pollution in the local river</strong>'],['Why it works','A rejected idea can come back. Wait until the speakers agree.']]}],
booster:'Before the audio, note one paraphrase for each option. While listening, do not commit until the speaker finishes the idea.',
trap:'Writing the first number, day or name you hear. Words such as but, although and actually often signal that it will change.',
insight:'Distractors are usually true words from the recording. What makes them wrong is who said it, when it applied, or whether it was later changed.',
tip:'Underline the time or person the question asks about, such as now, originally, the woman or both.',
takeaway:'Wait for the speaker to finish the idea, then match the meaning rather than the words.',
practice:[['“I’d pencilled you in for the 14th, but the hall’s booked, so let’s say the 16th.” Which date?',['14th','16th','Neither'],1,'The 14th is rejected because the hall is booked.'],['“The course isn’t cheap, although students pay half.” What is true for students?',['It is free','They get a 50% reduction','They pay the full fee'],1,'“Pay half” means a 50% reduction.'],['“Bring a laptop. Well, there are some here, so just a notebook will do.” What must you bring?',['A laptop','A notebook','Nothing'],1,'Laptops are provided, so only a notebook is needed.'],['The question says “accommodation is scarce”. Which line matches?',['“Rooms are hard to come by.”','“Rooms are rather small.”','“Rooms cost a lot.”'],0,'Scarce means hard to find, not small or expensive.'],
['“The fee was £40. Sorry, that’s last year’s leaflet. It’s £45 now.” What is the current fee?',['£40','£45','£85'],1,'£40 is out of date; “now” marks the final figure.'],
['Which phrase signals that earlier information still stands?',['“Actually, scrap that.”','“Or rather…”','“That hasn’t changed.”'],2,'The other two introduce a correction.'],
['“I thought the report was due Friday.” “It was. We’ve been given until Monday.” When is it due?',['Monday','Friday','It is not stated'],0,'“It was” rejects Friday without using the word no.'],
['“We wanted the garden, then the café, but in the end the only space free was the library.” Where will they meet?',['The garden','The café','The library'],2,'“In the end” introduces the final choice after two rejected places.']]},
'writing-2':{preview:true,intro:'Learn to analyse different chart types and identify key features.',booster:'Focus on key trends and comparisons.',takeaway:'Use a clear overview and specific details.',trap:'Avoid describing every small detail.'}};
Object.assign(LESSONS,LISTENING,READING,WRITING,WRITING_T2,SPEAKING);
