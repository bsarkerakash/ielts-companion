// Part 2. Abstract: word|Bengali|flags|partitives|wrong>right|example|related|nuance
const C=`happiness|সুখ|*||a happiness>happiness|Economic growth does not automatically increase happiness.|well-being|
sadness|দুঃখ|||a sadness is a common feeling>sadness is a common feeling|Prolonged sadness may affect academic performance.|sorrow|
anger|রাগ||a fit of|angers>anger|Public anger can force governments to act.|rage|
courage|সাহস||an act of|a courage>courage|Speaking out against injustice requires courage.|bravery|
patience|ধৈর্য|*||a patience>patience|Teaching young children demands considerable patience.|tolerance|
honesty|সততা|||an honesty>honesty|Honesty is essential to public trust.|integrity|
music|সংগীত|*|a piece of|a music>a piece of music|Music can strengthen cultural identity.|melody|
art|শিল্পকলা|C|a work of; a piece of|an art work are>a work of art is|Public art enriches urban life.|craft|“The arts” means creative fields; “an art” means a skill.
education|শিক্ষা|C||educations>education|Education is a powerful driver of social mobility.|schooling|“A good education” takes a.
health|স্বাস্থ্য|*||a good health>good health|Regular exercise promotes physical and mental health.|fitness|
wealth|সম্পদ|||wealths>wealth|The unequal distribution of wealth fuels resentment.|riches (plural)|“A wealth of” means plenty of.
poverty|দারিদ্র্য|||a poverty>poverty|Education helps families escape poverty.|deprivation|
freedom|স্বাধীনতা|C||a freedom of speech>freedom of speech|Freedom of expression underpins democracy.|liberty|Freedoms = specific rights.
justice|ন্যায়বিচার|C||a justice>justice|Victims deserve swift access to justice.|fairness|A Justice can be a judge.
safety|নিরাপত্তা|||safeties>safety|Road safety should be taught in schools.|protection|
security|নিরাপত্তা, সুরক্ষা|C||a national security>national security|Food security is threatened by climate change.|defence|Securities are financial assets.
privacy|গোপনীয়তা|||a privacy>privacy|Surveillance technology raises concerns about privacy.|confidentiality|
confidence|আত্মবিশ্বাস|C||a confidence in speaking>confidence in speaking|Practice builds confidence in public speaking.|assurance|
creativity|সৃজনশীলতা|||creativities>creativity|Rote learning may stifle creativity.|originality|
intelligence|বুদ্ধিমত্তা|*||an intelligence is needed>intelligence is needed|Artificial intelligence is reshaping many professions.|intellect|
wisdom|প্রজ্ঞা||a piece of; words of|a wisdom>wisdom|Older generations can pass on practical wisdom.|insight|
energy|শক্তি|C||an energy saving>energy saving|Renewable energy reduces reliance on fossil fuels.|power|
electricity|বিদ্যুৎ|*|a unit of|an electricity>electricity|Millions still lack reliable electricity.|power|
heat|তাপ|C||a heat from the sun>heat from the sun|Cities retain heat long after sunset.|warmth|A heat is a race round.
warmth|উষ্ণতা|||warmths>warmth|The warmth of a community helps newcomers settle.|heat|
darkness|অন্ধকার|||a darkness fell>darkness fell|Street lighting reduces crimes committed in darkness.|gloom|
silence|নীরবতা|C||a silence is golden>silence is golden|Some students need silence to concentrate.|quiet|“An awkward silence” is correct.
noise|শব্দ, কোলাহল|C||too many noise>too much noise|Traffic noise disrupts sleep.|sound|“A strange noise” is countable.
chaos|বিশৃঙ্খলা|*||a chaos>chaos|Poor planning can lead to chaos.|disorder|
stress|মানসিক চাপ|C||many stress>a lot of stress|Work-related stress is increasingly widespread.|pressure|
anxiety|উদ্বেগ|C||much anxieties>much anxiety|Examination anxiety can lower performance.|worry|Anxieties = particular worries.
leisure|অবসর|||a leisure>leisure|Longer working hours leave little leisure.|recreation|
tourism|পর্যটন|*||a tourism>tourism|Sustainable tourism benefits local communities.|travel|
hospitality|আতিথেয়তা|||a hospitality>hospitality|The region is renowned for its hospitality.|welcome|
generosity|উদারতা||an act of|generosities>generosity|Charities depend on public generosity.|kindness|
love|ভালোবাসা|C||a love for reading books are>a love of reading is|Parental love shapes emotional development.|affection|“A love of” is correct.
peace|শান্তি|C||a world peace>world peace|Lasting peace is a precondition for development.|harmony|
kindness|দয়া|C|an act of|a kindness to animals>kindness to animals|Schools should actively encourage kindness.|compassion|“A kindness” is one kind act.
motivation|প্রেরণা|C||a high motivation>high motivation|Clear goals strengthen motivation.|drive|A motivation = a reason.
equality|সমতা|*||an equality>equality|Gender equality benefits the whole economy.|fairness|`;
// Contrasts: word|Bengali|partitives|wrong>right|uncountable meaning|example|countable meaning|example|related
const D=`time|সময়|a period of|many time>much time|duration|Parents often have little time.|an occasion|I have visited three times.|period
work|কাজ|a piece of|a work>a job|labour or tasks|Remote work is common.|an artistic creation|The museum holds his early works.|job
business|ব্যবসা|a piece of|a business is booming online>business is booming online|trade|Business is booming online.|a company|She runs a small business.|commerce
life|জীবন||the life is precious>life is precious|existence generally|Life has become faster.|an individual’s life|The vaccine saved many lives.|existence
room|ঘর; জায়গা||a room for improvement>room for improvement|space|There is room for improvement.|part of a building|The house has four rooms.|space
light|আলো|a ray of|a natural light>natural light|brightness|Plants need light.|a lamp|Turn off the lights.|lamp
chicken|মুরগি; মুরগির মাংস|a piece of|I ate a chicken (meaning some meat)>I ate some chicken|meat|Chicken is affordable protein.|a bird|They keep six chickens.|poultry
fruit|ফল|a piece of|eat more fruits daily>eat more fruit daily|fruit generally|Fruit is rich in fibre.|kinds (restricted)|Tropical fruits are exported.|produce
hair|চুল|a strand of|her hairs are long>her hair is long|all the hair on a head|Her hair is black.|a single strand|There is a hair in my soup.|fur
experience|অভিজ্ঞতা||a work experience>work experience|skill gained over time|Employers value experience.|an event|Studying abroad was an unforgettable experience.|expertise
fire|আগুন||a fire burns (the element)>fire burns|the element|Fire needs oxygen.|one blaze|A fire destroyed the market.|blaze
stone|পাথর|a block of|a house made of a stone>a house made of stone|material|The wall is built of stone.|a small rock|Children threw stones.|rock
iron|লোহা; ইস্ত্রি|a bar of|an iron is a strong metal>iron is a strong metal|metal|Iron is essential for blood.|a pressing appliance|I bought a new iron.|steel
cake|কেক|a slice of|I would like a cake (meaning a portion)>I would like some cake|food substance|Too much cake is unhealthy.|a whole cake|She baked two cakes.|pastry
chocolate|চকলেট|a bar of|a chocolate is made from cocoa>chocolate is made from cocoa|substance|Chocolate contains sugar.|one sweet|He offered me a chocolate.|cocoa
lamb|ভেড়ার বাচ্চা; তার মাংস|a leg of|we ate a lamb (meaning some meat)>we ate some lamb|meat|Lamb is popular at festivals.|a young sheep|The ewe had two lambs.|mutton
turkey|টার্কি; টার্কির মাংস|a slice of|a slice of a turkey meat>a slice of turkey|meat|Turkey is low in fat.|a bird|The farm raises turkeys.|poultry
memory|স্মৃতি; স্মরণশক্তি||he has a good memories>he has a good memory|ability (usually with a/the); storage|Computers need more memory.|a recollection|I have fond memories of school.|recollection
success|সাফল্য||a success requires effort>success requires effort|achievement generally|Success depends on persistence.|a successful thing|The campaign was a great success.|achievement
failure|ব্যর্থতা||a fear of a failure>fear of failure|lack of success|Failure can teach resilience.|an instance or person|The policy was a failure.|setback
difficulty|অসুবিধা||have a difficulty in reading>have difficulty in reading|trouble|Some pupils have difficulty reading.|a problem|The firm faces financial difficulties.|hardship
interest|আগ্রহ; সুদ||the bank pays an interest>the bank pays interest|money on a loan; curiosity|Interest on loans has risen.|a hobby or stake|My interests include chess.|curiosity
beauty|সৌন্দর্য||a beauty of nature is>the beauty of nature is|quality|Beauty is subjective.|a beautiful example|That old car is a beauty.|attractiveness
space|স্থান; মহাকাশ||there is not a space for parking cars at all>there is no space for parking|room or outer space|Cities lack green space.|a particular gap|There are ten parking spaces.|room
sport|খেলাধুলা||the sport are healthy>sport is healthy|physical games generally (British)|Sport builds teamwork.|a particular game|Cricket and football are popular sports.|athletics
language|ভাষা||he used a bad language>he used bad language|words or communication|Language shapes thought.|a national system|She speaks three languages.|tongue
speech|বাকশক্তি; বক্তৃতা||a freedom of a speech>freedom of speech|ability to speak|Speech develops in infancy.|a formal talk|The minister gave a speech.|address
government|সরকার; শাসনব্যবস্থা||the government of a country are a hard task>government is a hard task|act of governing|Good government requires transparency.|a ruling body|Successive governments ignored it.|administration
population|জনসংখ্যা||many population>a large population|restricted: inhabitants collectively|Ten per cent of the population is elderly.|a specific group|Fish populations are declining.|inhabitants
industry|শিল্প; পরিশ্রম||the tourism industry are growth of industries in general>industry is growing|manufacturing generally|Industry creates employment.|a sector|The car industry is changing.|sector
power|ক্ষমতা; বিদ্যুৎ||a political power is needed>political power is needed|control or electricity|The storm cut off power.|a nation or specific right|Both countries are major powers.|authority
thought|চিন্তা||after much thoughts>after much thought|thinking|The plan needs careful thought.|an idea|Please share your thoughts.|idea
hope|আশা||there is a little of hopes>there is little hope|optimism|Education gives people hope.|a specific wish|She has high hopes for her son.|optimism
pleasure|আনন্দ||reading gives me a great pleasure>reading gives me great pleasure|enjoyment|Many read for pleasure.|an enjoyable thing|Gardening is one of life’s pleasures.|delight
exercise|ব্যায়াম; অনুশীলনী||do an exercise every day to stay fit>do exercise every day|physical activity|Regular exercise prevents disease.|a task or movement|Complete exercises one and two.|workout
change|পরিবর্তন; খুচরা টাকা||do you have any changes? (coins)>do you have any change?|coins or change generally|Change is inevitable.|a particular alteration|Several changes were made.|shift
food|খাবার|an item of|many food is wasted>much food is wasted|food generally|Food is becoming expensive.|a type|Avoid processed foods.|nourishment
wine|মদ (ওয়াইন)|a glass of|many wine>much wine|drink generally|Wine is taxed heavily.|a type or glass|French wines are widely exported.|beverage
study|পড়াশোনা; গবেষণা||a study is important for children’s future>study is important|learning (studies = one’s course)|Study requires discipline.|a research project|A recent study supports this.|research
communication|যোগাযোগ||a good communication>good communication|exchanging information|Effective communication prevents conflict.|restricted and formal: a message|We received an official communication.|contact`;
// Identical forms: word|Bengali|example|related|nuance
const E=`sheep|ভেড়া|Sheep are reared for wool and meat.|flock|
deer|হরিণ|Deer are losing their habitat.|herd|
fish|মাছ|Many fish are threatened by overfishing.|seafood|“Fishes” is used for different species.
salmon|স্যামন মাছ|Wild salmon are declining in some rivers.|trout|
trout|ট্রাউট মাছ|Trout require clean, cold water.|salmon|
species|প্রজাতি|Thousands of species face extinction.|kind|“Specie” means coins, not one species.
series|ধারাবাহিক|A series of reforms has been introduced.|sequence|
means|উপায়, মাধ্যম|The internet is a means of mass communication.|method|“Means” meaning money is plural only.
crossroads|চৌরাস্তা|Society stands at a crossroads.|junction|
headquarters|সদর দপ্তর|The company’s headquarters are in Dhaka.|head office|A single headquarters may take is or are.
aircraft|উড়োজাহাজ|Modern aircraft burn less fuel.|aeroplane|
spacecraft|মহাকাশযান|Several spacecraft have explored Mars.|satellite|
offspring|সন্তান-সন্ততি|Parents often want the best for their offspring.|children|
moose|মুস (বড় হরিণ)|Moose are common in northern forests.|elk|
bison|বাইসন|Bison were once hunted almost to extinction.|buffalo|`;
// Plural-only (P) and singular-meaning (S): word|Bengali|kind|wrong>right|example|related|nuance
const F=`scissors|কাঁচি|PP|this scissors is sharp>these scissors are sharp|These scissors are used for cutting cloth.|shears|
trousers|প্যান্ট|PP|my trouser is new>my trousers are new|Formal trousers are required at many workplaces.|pants (US)|
glasses|চশমা|PP|my glasses is broken>my glasses are broken|Reading glasses are affordable for most people.|spectacles|Also the plural of a drinking glass.
headphones|হেডফোন|PP|a headphones>a pair of headphones|Noise-cancelling headphones are popular with commuters.|earphones|
premises|ভবন ও তার প্রাঙ্গণ|P|the premises is closed>the premises are closed|Smoking is banned on school premises.|property|A premise is an assumption.
goods|পণ্যসামগ্রী|P|a good was imported (meaning goods)>goods were imported|Imported goods are often cheaper.|products|
surroundings|চারপাশের পরিবেশ|P|the surroundings is pleasant>the surroundings are pleasant|Pleasant surroundings improve concentration.|environment|
outskirts|শহরতলি|P|the outskirt of the city>the outskirts of the city|New estates are built on the outskirts.|suburbs|
economics|অর্থনীতি (বিষয়)|S|economics are popular>economics is popular|Economics is central to public policy.|economy|“The economics of a plan” takes a plural verb.
statistics|পরিসংখ্যান|S|the statistics shows>the statistics show|The statistics are alarming, though statistics is a neutral discipline.|data|`;
const rows=s=>s.split('\n').map(r=>r.split('|'));
const base=(w,bn,cat,t,ex,rel,note)=>{const [bad,good]=t.split('>');return {id:w,w,bn,cat,c:false,k:false,check:true,p:[],bad,good,ex,rel,note}};
const list=p=>p?p.split('; '):[];
export const MORE=[
...rows(C).map(([w,bn,f,p,t,ex,rel,n=''])=>({...base(w,bn,'abstract',t,ex,rel,n),c:f.includes('C'),check:f.includes('*'),p:list(p)})),
...rows(D).map(([w,bn,p,t,um,ex,cm,cx,rel])=>({...base(w,bn,'contrasts',t,ex,rel,''),c:true,kind:'D',p:list(p),um,cm,cx})),
...rows(E).map(([w,bn,ex,rel,n=''])=>({...base(w,bn,'zero',w==='fish'?'one fish are enough>one fish is enough':w==='species'?'these specie are rare>these species are rare':w==='series'||w==='means'||w==='crossroads'||w==='headquarters'?`two ${w}es>two ${w}`:`two ${w}s>two ${w}`,ex,rel,n),kind:'Z'})),
...rows(F).map(([w,bn,k,t,ex,rel,n=''])=>({...base(w,bn,'zero',t,ex,rel,n),kind:k,p:k==='PP'?['a pair of']:[]}))];
