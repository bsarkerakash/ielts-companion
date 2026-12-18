// [phrase, kind, register, meaning, bengali, usage, example, exampleBn, band]
const S='Speaking',N='Neutral',A='Academic Writing',I='idiom',P='phrase';
const G={'Speaking Idioms':[
['a blessing in disguise',I,S,'something bad that turns out well','শাপে বর','Avoid in essays.','Losing that job was a blessing in disguise, as it pushed me to retrain.','সেই চাকরি হারানো শাপে বর হয়েছিল, কারণ এতে আমি নতুন প্রশিক্ষণ নিতে বাধ্য হই।','7.5'],
['burn the midnight oil',I,S,'work or study late into the night','রাত জেগে কাজ বা পড়াশোনা করা','Informal; not for Writing.','I had to burn the midnight oil for weeks before my finals.','ফাইনাল পরীক্ষার আগে আমাকে কয়েক সপ্তাহ রাত জেগে পড়তে হয়েছিল।','7.5'],
['once in a blue moon',I,S,'very rarely','কালেভদ্রে','Informal; write "very rarely".','I only eat fast food once in a blue moon these days.','আজকাল আমি কালেভদ্রে ফাস্ট ফুড খাই।','7.5'],
['cut corners',I,S,'save time or money by lowering quality','দায়সারাভাবে কাজ সারা','Negative meaning.','Builders who cut corners put residents in real danger.','যে নির্মাতারা দায়সারা কাজ করে, তারা বাসিন্দাদের বড় বিপদে ফেলে।','8.0'],
['hit the nail on the head',I,S,'say exactly the right thing','একদম ঠিক কথা বলা','Good for agreeing with the examiner.','I think you have hit the nail on the head there.','আমার মনে হয় আপনি একদম ঠিক কথাটাই বলেছেন।','7.5'],
['get to grips with',P,N,'begin to understand or deal with','আয়ত্তে আনা','In formal essays, "address" is safer.','It took me months to get to grips with the new software.','নতুন সফটওয়্যারটি আয়ত্তে আনতে আমার কয়েক মাস লেগেছিল।','8.0'],
['the tip of the iceberg',I,S,'a small visible part of a bigger problem','বড় সমস্যার সামান্য অংশ','Use sparingly in Writing.','The litter we see is just the tip of the iceberg.','আমরা যে আবর্জনা দেখি তা সমস্যার সামান্য অংশ মাত্র।','7.5'],
['take something with a pinch of salt',I,S,'not believe something completely','পুরোপুরি বিশ্বাস না করা','Informal.','I take most online reviews with a pinch of salt.','অনলাইনের বেশিরভাগ রিভিউ আমি পুরোপুরি বিশ্বাস করি না।','8.0']],
'Discourse Markers & Hedging':[
['by and large',P,N,'generally speaking','মোটের ওপর','Speaking Part 3; "broadly" suits essays.','By and large, people in my city rely on buses.','মোটের ওপর আমার শহরের মানুষ বাসের ওপর নির্ভর করে।','8.0'],
['on the whole',P,N,'considering everything','সামগ্রিকভাবে','Fine in both Speaking and Writing.','On the whole, the benefits outweigh the drawbacks.','সামগ্রিকভাবে অসুবিধার চেয়ে সুবিধাই বেশি।','7.5'],
['having said that',P,N,'despite what was just said','তা সত্ত্বেও','In essays, "nevertheless" is more formal.','Cities are noisy. Having said that, they offer more opportunities.','শহর কোলাহলপূর্ণ। তা সত্ত্বেও সেখানে সুযোগ বেশি।','8.0'],
['it is conceivable that',P,A,'it is possible to imagine that','এমনটা হওয়া সম্ভব যে','Formal hedging.','It is conceivable that robots will perform most routine jobs.','এমনটা হওয়া সম্ভব যে রোবটই বেশিরভাগ গতানুগতিক কাজ করবে।','8.5'],
['to some extent',P,N,'partly','কিছুটা হলেও','Useful for a balanced opinion.','I agree to some extent that exams cause stress.','পরীক্ষা মানসিক চাপ তৈরি করে, এ কথার সাথে আমি কিছুটা একমত।','7.5'],
['a double-edged sword',I,N,'something with both benefits and harms','দুধারী তলোয়ার','Acceptable in essays if used once.','Social media is a double-edged sword for teenagers.','কিশোর-কিশোরীদের জন্য সামাজিক মাধ্যম এক দুধারী তলোয়ার।','7.5'],
['in the long run',P,N,'over a long period','দীর্ঘমেয়াদে','Fine everywhere.','Investing in education pays off in the long run.','শিক্ষায় বিনিয়োগ দীর্ঘমেয়াদে সুফল দেয়।','7.5'],
['all things considered',P,N,'after thinking about every factor','সব দিক বিবেচনা করে','Good for conclusions.','All things considered, remote work suits most parents.','সব দিক বিবেচনা করে, ঘরে বসে কাজ বেশিরভাগ অভিভাবকের জন্য উপযোগী।','7.5']],
'Academic Collocations':[
['play a pivotal role in',P,A,'be extremely important to','গুরুত্বপূর্ণ ভূমিকা পালন করা','Follow with a noun or -ing form.','Teachers play a pivotal role in shaping attitudes.','দৃষ্টিভঙ্গি গঠনে শিক্ষকরা গুরুত্বপূর্ণ ভূমিকা পালন করেন।','8.0'],
['pose a serious threat to',P,A,'be a major danger to','গুরুতর হুমকি সৃষ্টি করা','Not "make a threat to".','Rising sea levels pose a serious threat to coastal towns.','সমুদ্রপৃষ্ঠের উচ্চতা বৃদ্ধি উপকূলীয় শহরের জন্য গুরুতর হুমকি।','8.0'],
['shed light on',P,A,'help explain','আলোকপাত করা','Used of research and evidence.','Recent studies shed light on how children acquire language.','সাম্প্রতিক গবেষণা শিশুদের ভাষা শেখার প্রক্রিয়ায় আলোকপাত করে।','8.0'],
['exert a profound influence on',P,A,'affect very deeply','গভীর প্রভাব ফেলা','Very formal.','Advertising exerts a profound influence on consumer habits.','বিজ্ঞাপন ভোক্তার অভ্যাসে গভীর প্রভাব ফেলে।','8.5'],
['bridge the gap between',P,A,'reduce the difference between','ব্যবধান কমানো','Name both sides after "between".','Scholarships help bridge the gap between rich and poor students.','বৃত্তি ধনী ও দরিদ্র শিক্ষার্থীদের ব্যবধান কমাতে সাহায্য করে।','7.5'],
['give rise to',P,A,'cause','জন্ম দেওয়া','Subject is the cause.','Rapid urbanisation can give rise to housing shortages.','দ্রুত নগরায়ণ আবাসন সংকটের জন্ম দিতে পারে।','8.0'],
['bear in mind that',P,N,'remember to consider that','মনে রাখা যে','Common in Speaking and essays.','We should bear in mind that not everyone has internet access.','আমাদের মনে রাখা উচিত যে সবার ইন্টারনেট সুবিধা নেই।','7.5'],
['stem from',P,A,'be caused by','থেকে উদ্ভূত হওয়া','Subject is the result; never passive.','Many health problems stem from a sedentary lifestyle.','অনেক স্বাস্থ্য সমস্যা নিষ্ক্রিয় জীবনযাপন থেকে উদ্ভূত হয়।','8.0']]};
G['Speaking Idioms'].push(
['weigh up the pros and cons',P,N,'consider advantages and disadvantages','ভালো-মন্দ বিচার করা','Natural in Speaking and Writing.','I weighed up the pros and cons before moving abroad.','বিদেশে যাওয়ার আগে আমি ভালো-মন্দ বিচার করেছিলাম।','8.0'],
['on the same page',I,S,'agreeing or sharing the same understanding','একমত হওয়া','Avoid in essays.','My parents and I are finally on the same page about my career.','আমার ক্যারিয়ার নিয়ে বাবা-মা আর আমি অবশেষে একমত।','7.5'],
['a steep learning curve',I,N,'a lot to learn in a short time','অল্প সময়ে অনেক কিছু শেখার চাপ','Good for work or study topics.','My first teaching job was a steep learning curve.','আমার প্রথম শিক্ষকতার চাকরিতে অল্প সময়ে অনেক কিছু শিখতে হয়েছিল।','8.0'],
['think outside the box',I,S,'think in a new, creative way','গতানুগতিকতার বাইরে চিন্তা করা','Overused; say it only once.','Good designers have to think outside the box.','ভালো ডিজাইনারদের গতানুগতিকতার বাইরে চিন্তা করতে হয়।','7.5'],
['keep my head above water',I,S,'barely manage a difficult situation','কোনোমতে টিকে থাকা','Informal.','With two jobs, I could barely keep my head above water.','দুটি চাকরি নিয়ে আমি কোনোমতে টিকে ছিলাম।','8.0'],
['call it a day',I,S,'stop working for now','সেদিনের মতো কাজ শেষ করা','Informal.','After ten hours of revision, I decided to call it a day.','দশ ঘণ্টা পড়ার পর আমি সেদিনের মতো শেষ করলাম।','7.5'],
['be over the moon',I,S,'be extremely happy','আনন্দে আত্মহারা হওয়া','Speaking only.','I was over the moon when I got the scholarship.','বৃত্তি পেয়ে আমি আনন্দে আত্মহারা হয়েছিলাম।','7.5'],
['broaden my horizons',P,N,'increase knowledge and experience','দৃষ্টিভঙ্গি প্রসারিত করা','Use "one\'s" or "people\'s" as needed.','Travelling alone really broadened my horizons.','একা ভ্রমণ সত্যিই আমার দৃষ্টিভঙ্গি প্রসারিত করেছে।','7.5']);
G['Discourse Markers & Hedging'].push(
['that is to say',P,N,'in other words','অর্থাৎ','Use to clarify a point.','The policy is regressive; that is to say, it hurts the poor most.','নীতিটি বৈষম্যমূলক; অর্থাৎ এতে দরিদ্ররাই বেশি ক্ষতিগ্রস্ত হয়।','8.0'],
['be that as it may',P,N,'even if that is true','তা হলেও','Formal; use once at most.','Tourism creates jobs. Be that as it may, it can damage nature.','পর্যটন কর্মসংস্থান তৈরি করে। তা হলেও এটি প্রকৃতির ক্ষতি করতে পারে।','8.5'],
['as far as I am concerned',P,S,'in my opinion','আমার মতে','In essays write "in my view".','As far as I am concerned, public libraries are essential.','আমার মতে গণগ্রন্থাগার অপরিহার্য।','7.5'],
['there is little doubt that',P,A,'it is almost certain that','এতে তেমন সন্দেহ নেই যে','Strong but measured claim.','There is little doubt that technology has reshaped education.','প্রযুক্তি যে শিক্ষাকে বদলে দিয়েছে, তাতে তেমন সন্দেহ নেই।','8.0'],
['it could be argued that',P,A,'one possible view is that','যুক্তি দেওয়া যেতে পারে যে','Introduces a view cautiously.','It could be argued that zoos help protect rare species.','যুক্তি দেওয়া যেতে পারে যে চিড়িয়াখানা বিরল প্রজাতি রক্ষায় সাহায্য করে।','8.0'],
['for the most part',P,N,'mostly','অধিকাংশ ক্ষেত্রে','Fine everywhere.','For the most part, my experience of school was positive.','অধিকাংশ ক্ষেত্রে আমার স্কুলের অভিজ্ঞতা ভালো ছিল।','7.5'],
['by the same token',P,N,'for the same reason','একই যুক্তিতে','Links two parallel points.','Parents should be role models; by the same token, so should teachers.','বাবা-মায়ের আদর্শ হওয়া উচিত; একই যুক্তিতে শিক্ষকদেরও।','8.5'],
['more often than not',P,N,'usually','প্রায়শই','Natural in Speaking.','More often than not, I walk to work.','প্রায়শই আমি হেঁটে কাজে যাই।','8.0']);
G['Academic Collocations'].push(
['take measures to',P,A,'act in order to','পদক্ষেপ নেওয়া','Not "make measures".','Governments must take measures to curb pollution.','দূষণ কমাতে সরকারকে অবশ্যই পদক্ষেপ নিতে হবে।','7.5'],
['place a strain on',P,A,'put pressure on','চাপ সৃষ্টি করা','Often with services or budgets.','An ageing population places a strain on healthcare.','বয়স্ক জনগোষ্ঠী স্বাস্থ্যসেবার ওপর চাপ সৃষ্টি করে।','8.0'],
['be attributed to',P,A,'be considered caused by','এর কারণ হিসেবে ধরা','Result comes first.','The fall in crime can be attributed to better street lighting.','অপরাধ হ্রাসের কারণ হিসেবে উন্নত সড়কবাতিকে ধরা যায়।','8.0'],
['pave the way for',P,A,'make something possible later','পথ সুগম করা','Positive or neutral.','Vaccines paved the way for longer life expectancy.','টিকা দীর্ঘতর আয়ুর পথ সুগম করেছে।','8.0'],
['widen the gap between',P,A,'increase the difference between','ব্যবধান বাড়ানো','Opposite of "bridge the gap".','Private tutoring may widen the gap between pupils.','প্রাইভেট পড়া শিক্ষার্থীদের মধ্যে ব্যবধান বাড়াতে পারে।','7.5'],
['strike a balance between',P,N,'give two things suitable importance','ভারসাম্য রক্ষা করা','Ideal for conclusions.','Cities must strike a balance between growth and green space.','শহরকে উন্নয়ন ও সবুজ জায়গার ভারসাম্য রক্ষা করতে হবে।','8.0'],
['have far-reaching consequences',P,A,'have wide and lasting effects','সুদূরপ্রসারী প্রভাব ফেলা','Formal.','Deforestation has far-reaching consequences for wildlife.','বন উজাড় বন্যপ্রাণীর ওপর সুদূরপ্রসারী প্রভাব ফেলে।','8.0'],
['lend support to',P,A,'provide evidence for','সমর্থন জোগানো','Used of findings and data.','These figures lend support to the theory.','এই পরিসংখ্যান তত্ত্বটিকে সমর্থন জোগায়।','8.5']);
export const CATEGORIES=Object.keys(G);
const K=['phrase','kind','register','meaning','bengali','usage','example','exampleBn','band'];
export default CATEGORIES.flatMap(category=>G[category].map(r=>({...Object.fromEntries(K.map((k,i)=>[k,r[i]])),category,status:'new'})));
