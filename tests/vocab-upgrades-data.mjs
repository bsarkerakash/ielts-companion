// Vocabulary Bank > Band Upgrades, Step 2A-2D: curated dataset, Batches 1-4 (200 entries, 10 topics). Node only. Run: node tests/vocab-upgrades-data.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as D from '../js/vocab-upgrades-data.js';

const root = new URL('../', import.meta.url), rd = p => readFileSync(new URL(p, root), 'utf8');
const SEEDS = {
  education: ['Good education|Sound education','Learn|Acquire knowledge','Teach|Impart knowledge','Students|Learners','Teachers|Educators','School|Educational institution','University|Higher education institution','Subjects|Academic disciplines','Exams|Assessments','Marks|Academic grades','Get a degree|Obtain a degree','Job prospects|Career opportunities','Skills|Competencies','Knowledge|Expertise / Understanding','Improve academic performance|Enhance academic achievement','Drop out|Discontinue one\'s education','Study hard|Devote oneself to academic pursuits','Expensive tuition fees|High tuition costs','Online classes|Virtual learning','Practical knowledge|Applied knowledge','Traditional teaching|Conventional instruction','Memorise|Commit to memory','Understand|Comprehend','Important subject|Core academic discipline','Equal educational opportunities|Equitable access to education'],
  environment: ['Pollution|Environmental contamination','Air pollution|Atmospheric pollution','Water pollution|Water contamination','Climate change|Climate-related shifts','Global warming|Rising global temperatures','Cut down trees|Deforest','Protect the environment|Preserve the natural environment','Save energy|Conserve energy','Use less plastic|Reduce plastic consumption','Renewable energy|Sustainable energy sources','Fossil fuels|Non-renewable energy sources','Natural resources|Environmental resources','Animals in danger|Endangered species','Destroy habitats|Degrade natural habitats','Throw away waste|Dispose of waste','Recycle rubbish|Process waste for reuse','Bad for the environment|Environmentally detrimental','Greenhouse gases|Heat-trapping emissions','Protect wildlife|Conserve biodiversity','Extreme weather|Severe weather events','Lack of water|Water scarcity','Dirty surroundings|Environmental degradation','Reduce pollution|Mitigate pollution','Use natural resources carefully|Manage natural resources sustainably','Future generations|Future generations of inhabitants']
};
const SEEDS2 = {
  technology: ['Technology is developing|Technology is advancing','New technology|Emerging technology','Modern devices|Advanced technological devices','Use the internet|Access online resources','Find information|Retrieve information','Communicate easily|Facilitate communication','Save time|Improve time efficiency','Make life easier|Enhance convenience','Artificial intelligence|AI-driven systems','Computers are useful|Computers offer practical utility','Online shopping|E-commerce','Social media|Digital social platforms','People spend too much time online|People devote excessive time to digital platforms','Technology causes problems|Technology gives rise to challenges','Lose privacy|Experience a loss of privacy','Cybercrime|Digital criminal activity','Protect personal information|Safeguard personal data','Digital skills|Digital literacy','Machines replace workers|Automation displaces workers','Work from home|Engage in remote working','Fast internet|High-speed connectivity','Technological progress|Technological advancement','Use technology in education|Integrate technology into education','Depend on technology|Become reliant on technology','Access to technology|Technological accessibility'],
  health: ['Healthy lifestyle|Health-conscious lifestyle','Eat healthy food|Maintain a nutritious diet','Junk food|Nutritionally poor food','Exercise regularly|Engage in regular physical activity','Mental health|Psychological well-being','Physical health|Physical well-being','Get enough sleep|Maintain adequate sleep','Become sick|Develop an illness','Prevent diseases|Reduce the risk of disease','Medical treatment|Medical intervention','Doctors|Healthcare professionals','Hospitals|Healthcare facilities','Healthcare services|Medical services','Lack of exercise|Physical inactivity','Obesity|Excessive body weight','Feel stressed|Experience psychological stress','Bad eating habits|Unhealthy dietary habits','Improve public health|Enhance population health','Long life|Increased life expectancy','Health problems|Medical conditions']
};
const SEEDS3 = {
  society: ['Many people|A considerable proportion of the population','Poor people|Economically disadvantaged individuals','Rich people|Affluent individuals','Old people|Older adults','Young people|Younger generations','Children|Youngsters / Minors','Crime|Criminal activity','Increase in crime|A rise in crime rates','Reduce crime|Curb criminal activity','Social problems|Societal challenges','Unemployment|Joblessness','Poverty|Economic deprivation','People are treated unfairly|Individuals face unequal treatment','Gender equality|Gender equity','Equal rights|Equal entitlements','Help poor people|Support disadvantaged communities','People move to cities|Urban migration','City growth|Urban expansion','Population growth|Demographic expansion','Family problems|Domestic challenges','People live together|Coexist within communities','Different cultures|Cultural diversity','Social media influence|The societal impact of digital platforms','People help each other|People provide mutual assistance','Improve society|Foster societal development'],
  economy: ['A lot of money|A substantial amount of money','Save money|Accumulate savings','Spend money|Expend financial resources','Make money|Generate income','Economic growth|Economic expansion','Economic problems|Economic challenges','Prices go up|Prices increase','Prices go down|Prices decline','Cost of living|Living expenses','Expensive products|High-priced goods','Cheap products|Affordable goods','Get a job|Secure employment','Lose a job|Become unemployed','Work hard|Demonstrate strong work ethic','Business grows|A business expands','Create jobs|Generate employment opportunities','Low salary|Limited remuneration','High salary|Competitive remuneration','Financial problems|Financial difficulties','Improve the economy|Stimulate economic development']
};
const SEEDS4 = {
  culture: ['Old traditions|Long-established customs','Cultural differences|Cultural distinctions','Traditional values|Conventional cultural values','Local customs|Indigenous customs','Cultural heritage|Inherited cultural legacy','Protect traditions|Preserve cultural traditions','Lose traditions|Experience cultural erosion','Traditional festivals|Cultural celebrations','Different lifestyles|Diverse ways of life','Foreign culture|External cultural influences','Learn about cultures|Gain cross-cultural understanding','Respect traditions|Show respect for cultural customs','Ancient buildings|Historic structures','Traditional food|Regional cuisine','Cultural identity|Sense of cultural identity'],
  government: ['The government should|The authorities should','Make laws|Enact legislation','Follow laws|Comply with legislation','Break the law|Violate legal provisions','Government spending|Public expenditure','Public services|Government-funded services','Improve public transport|Enhance public transportation infrastructure','Build more roads|Expand road infrastructure','Help the public|Serve the public interest','Make a decision|Formulate a policy decision','Control crime|Combat criminal activity','Protect citizens|Safeguard citizens\' rights','Use public money|Allocate public funds','Environmental laws|Environmental legislation','Solve social issues|Address societal challenges'],
  science: ['Scientific research|Scientific investigation','New discoveries|Groundbreaking findings','Make an invention|Develop an innovation','Test an idea|Evaluate a hypothesis','Prove something|Substantiate a claim','Scientific development|Scientific advancement','Study nature|Investigate natural phenomena','Space exploration|Exploration of outer space','Medical discoveries|Medical breakthroughs','New methods|Innovative approaches'],
  daily: ['Nowadays|In contemporary society','Very important|Crucial / Essential','Very big|Enormous / Substantial','Very small|Minimal / Negligible','Very good|Excellent / Highly beneficial','Very bad|Detrimental / Adverse','A lot of|A substantial amount of','More and more|An increasing number of','Good effect|Positive impact','Bad effect|Adverse impact','Improve|Enhance','Make worse|Exacerbate','Get worse|Deteriorate','Show|Demonstrate / Illustrate','Help|Facilitate / Assist','Cause|Trigger / Give rise to','Solve a problem|Address / Resolve an issue','Need|Require / Necessitate','Think|Believe / Consider / Argue','Change|Transform / Modify']
};
const KEYS = ['id','topic','commonWord','upgradeWord','alternatives','bengali','nuance','skills','registerNote','difficulty','basicSentence','targetBandSentence','whyItWorks','collocations','pitfall','audioText','relatedExpressions'];

test('Batch 1 has exactly 50 entries (25 education + 25 environment) with the stable ids', () => {
  assert.equal(D.BATCH_1.length, 50);
  assert.deepEqual(D.BATCH_1.map(u => u.id), [...Array.from({ length: 25 }, (_, i) => 'edu_' + String(i + 1).padStart(2, '0')), ...Array.from({ length: 25 }, (_, i) => 'env_' + String(i + 1).padStart(2, '0'))]);
  assert.equal(new Set(D.VOCABULARY_UPGRADES.map(u => u.id)).size, D.VOCABULARY_UPGRADES.length);
  assert.ok(D.BATCH_1.slice(0, 25).every(u => u.topic === 'Education') && D.BATCH_1.slice(25).every(u => u.topic === 'Environment'));
});

test('Batch 2 has 45 entries (25 technology + 20 health)', () => {
  assert.equal(D.BATCH_2.length, 45);
  assert.deepEqual(D.BATCH_2.map(u => u.id), [...Array.from({ length: 25 }, (_, i) => 'tech_' + String(i + 1).padStart(2, '0')), ...Array.from({ length: 20 }, (_, i) => 'hlth_' + String(i + 1).padStart(2, '0'))]);
  assert.ok(D.BATCH_2.slice(0, 25).every(u => u.topic === 'Technology') && D.BATCH_2.slice(25).every(u => u.topic === 'Health'));
  assert.deepEqual(D.BATCH_2.map(u => u.seedPair.join('|')), [...SEEDS2.technology, ...SEEDS2.health]);
  assert.ok(D.BATCH_2.every(u => u.commonWord === u.seedPair[0] && u.refined === (u.upgradeWord !== u.seedPair[1])));
  assert.deepEqual(D.VOCABULARY_UPGRADES.slice(0, 50), [...D.BATCH_1]); // Batch 1 untouched and first
});

test('Batch 3 has 45 entries (25 society + 20 economy); Batches 1-3 total 140', () => {
  assert.equal(D.BATCH_3.length, 45); assert.equal(D.BATCH_1.length + D.BATCH_2.length + D.BATCH_3.length, 140);
  assert.deepEqual(D.BATCH_3.map(u => u.id), [...Array.from({ length: 25 }, (_, i) => 'soc_' + String(i + 1).padStart(2, '0')), ...Array.from({ length: 20 }, (_, i) => 'econ_' + String(i + 1).padStart(2, '0'))]);
  assert.ok(D.BATCH_3.slice(0, 25).every(u => u.topic === 'Society') && D.BATCH_3.slice(25).every(u => u.topic === 'Economy'));
  assert.deepEqual(D.BATCH_3.map(u => u.seedPair.join('|')), [...SEEDS3.society, ...SEEDS3.economy]);
  assert.ok(D.BATCH_3.every(u => u.commonWord === u.seedPair[0] && u.refined === (u.upgradeWord !== u.seedPair[1])));
  assert.deepEqual(D.VOCABULARY_UPGRADES.slice(0, 95), [...D.BATCH_1, ...D.BATCH_2]); // Batches 1-2 untouched
});

test('Batch 3 audit: register-sensitive and meaning-shifting pairs are annotated or refined', () => {
  const g = id => D.byId(id);
  assert.match(g('soc_06').registerNote, /minors/); assert.match(g('soc_06').registerNote, /youngsters/i); assert.equal(g('soc_06').refined, false);
  assert.match(g('soc_21').registerNote, /side by side/); assert.match(g('econ_03').registerNote, /spend money wisely/); assert.match(g('econ_17').registerNote, /modest salary/);
  assert.equal(g('soc_14').upgradeWord, 'Gender parity'); assert.match(g('soc_14').pitfall, /not swap|interchangeable/i);
  assert.equal(g('soc_15').upgradeWord, 'Equal legal rights'); assert.equal(g('soc_20').upgradeWord, 'Family tensions');
  assert.equal(D.BATCH_3.filter(u => u.refined).length, 15);
});

test('Batch 2 audit: robotic or unnatural pairs are refined, and register is explained', () => {
  const g = id => D.byId(id);
  assert.equal(g('tech_10').upgradeWord, 'Computers are versatile tools'); assert.match(g('tech_10').alternatives.join(' '), /indispensable/); assert.match(g('tech_10').pitfall, /practical utility/);
  assert.match(g('hlth_10').registerNote, /clinical/i); assert.match(g('hlth_05').registerNote, /formal/i);
  assert.equal(g('tech_25').refined, true); assert.match(g('tech_25').pitfall, /disabilit/i);
  assert.equal(D.BATCH_2.filter(u => u.refined).length, 17);
});

test('all supplied seed pairs are preserved verbatim, in order', () => {
  const want = [...SEEDS.education, ...SEEDS.environment];
  assert.deepEqual(D.BATCH_1.map(u => u.seedPair.join('|')), want);
  assert.ok(D.BATCH_1.every(u => u.commonWord === u.seedPair[0]));
  assert.ok(D.BATCH_1.every(u => u.refined === (u.upgradeWord !== u.seedPair[1])));
});

test('schema: required fields, enums and counts', () => {
  for (const u of D.VOCABULARY_UPGRADES) {
    for (const k of KEYS) assert.ok(k in u && u[k] !== '' && u[k] != null, `${u.id}.${k}`);
    assert.ok(['Speaking', 'Writing', 'Both'].includes(u.skills), u.id);
    assert.ok(['Core', 'Intermediate', 'Advanced'].includes(u.difficulty), u.id);
    assert.ok(Array.isArray(u.alternatives) && u.alternatives.length >= 1, u.id);
    assert.ok(u.collocations.length >= 2 && u.collocations.length <= 3, u.id);
    assert.ok(u.relatedExpressions.length >= 1 && u.relatedExpressions.length <= 3, u.id);
    assert.match(u.bengali, /[\u0980-\u09FF]/, u.id);
    assert.equal(u.audioText, u.targetBandSentence);
    assert.ok(/^[A-Za-z0-9._:-]{1,80}$/.test(u.id));
  }
});

test('no "guaranteed band" claims, and the "future generations of inhabitants" trap is a pitfall, not a target', () => {
  assert.ok(!/guarantee|band\s*[89]\s*(word|vocab)/i.test(JSON.stringify(D.VOCABULARY_UPGRADES.map(u => [u.nuance, u.whyItWorks, u.registerNote]))));
  const f = D.byId('env_25'); assert.equal(f.upgradeWord, 'Generations to come'); assert.match(f.pitfall, /future generations of inhabitants/i);
  assert.ok(!JSON.stringify([f.targetBandSentence, f.collocations]).match(/of inhabitants/));
  const k = D.byId('edu_14'); assert.match(k.nuance, /expertise/i); assert.match(k.nuance, /understanding/i);
});

test('Batch 4 is exported and filled; the module is pure data (no imports, network or storage)', () => {
  assert.equal(D.BATCH_4.length, 60);
  assert.deepEqual(Object.keys(D.BATCHES), ['1', '2', '3', '4']);
  const src = rd('js/vocab-upgrades-data.js');
  assert.ok(!/^\s*import\s/m.test(src) && !/fetch\(|XMLHttpRequest|localStorage|indexedDB|https?:\/\//.test(src));
  assert.ok(Object.isFrozen(D.BATCH_1) && Object.isFrozen(D.BATCH_3) && Object.isFrozen(D.BATCH_3[0]));
});

const pad = (p, n) => Array.from({ length: n }, (_, i) => p + '_' + String(i + 1).padStart(2, '0'));

test('Batch 4 has 60 entries (15 culture + 15 government + 10 science + 20 daily life); total dataset is 200', () => {
  assert.equal(D.BATCH_4.length, 60); assert.equal(D.VOCABULARY_UPGRADES.length, 200);
  assert.deepEqual(D.BATCH_4.map(u => u.id), [...pad('cult', 15), ...pad('gov', 15), ...pad('sci', 10), ...pad('daily', 20)]);
  const topics = [['Culture', 0, 15], ['Government', 15, 30], ['Science', 30, 40], ['Daily Life', 40, 60]];
  for (const [t, a, b] of topics) assert.ok(D.BATCH_4.slice(a, b).every(u => u.topic === t), t);
  assert.deepEqual(D.BATCH_4.map(u => u.seedPair.join('|')), [...SEEDS4.culture, ...SEEDS4.government, ...SEEDS4.science, ...SEEDS4.daily]);
  assert.ok(D.BATCH_4.every(u => u.commonWord === u.seedPair[0] && u.refined === (u.upgradeWord !== u.seedPair[1])));
  assert.deepEqual(D.VOCABULARY_UPGRADES.slice(0, 140), [...D.BATCH_1, ...D.BATCH_2, ...D.BATCH_3]); // Batches 1-3 untouched and first
});

test('dataset integrity: 200 unique ids, ten topics, every topic listed in TOPICS, no duplicate common words within a topic', () => {
  const all = D.VOCABULARY_UPGRADES;
  assert.equal(new Set(all.map(u => u.id)).size, 200);
  assert.equal(D.TOPICS.length, 10);
  assert.deepEqual([...new Set(all.map(u => u.topic))].sort(), [...D.TOPICS].sort());
  const counts = Object.fromEntries(D.TOPICS.map(t => [t, D.byTopic(t).length]));
  assert.deepEqual(counts, { Education: 25, Environment: 25, Technology: 25, Health: 20, Society: 25, Economy: 20, Culture: 15, Government: 15, Science: 10, 'Daily Life': 20 });
  for (const t of D.TOPICS) { const w = D.byTopic(t).map(u => u.commonWord.toLowerCase()); assert.equal(new Set(w).size, w.length, t); }
});

test('Batch 4 audit: register, refined pairs and slash alternatives are explained, not swapped blindly', () => {
  const g = id => D.byId(id);
  assert.equal(g('gov_04').refined, false); assert.match(g('gov_04').registerNote, /Writing Task 2/); assert.match(g('gov_04').registerNote, /break the rules/); assert.match(g('gov_04').nuance, /legal document|statute/i);
  assert.match(g('gov_13').registerNote, /fund public services/); assert.match(g('gov_13').nuance, /Allocate/); assert.match(g('gov_06').registerNote, /fund public services/); assert.match(g('gov_15').registerNote, /tackle social issues/);
  assert.match(g('daily_01').registerNote, /Writing Task 2 opening/); assert.match(g('daily_01').registerNote, /These days/); assert.match(g('daily_01').registerNote, /Currently/);
  for (const id of ['daily_02', 'daily_03', 'daily_04', 'daily_05', 'daily_06', 'daily_14', 'daily_15', 'daily_16', 'daily_17', 'daily_18', 'daily_19', 'daily_20']) {
    const u = g(id); assert.ok(u.upgradeWord.includes(' / '), id); assert.ok(u.nuance.length > 120, id);
    for (const part of u.upgradeWord.split(' / ')) assert.ok(u.nuance.toLowerCase().includes(part.split(' ')[0].toLowerCase()), id + ' nuance covers ' + part);
  }
  assert.match(g('daily_14').nuance, /illustrate with an example/i); assert.match(g('daily_14').nuance, /demonstrate a trend/i);
  assert.equal(g('cult_04').upgradeWord, 'Regional customs'); assert.match(g('cult_04').pitfall, /indigenous/i);
  assert.equal(g('cult_14').upgradeWord, 'Traditional cuisine'); assert.equal(g('gov_10').upgradeWord, 'Formulate a policy'); assert.equal(g('sci_03').upgradeWord, 'Develop an innovative solution');
  assert.equal(D.BATCH_4.filter(u => u.refined).length, 13);
  assert.ok(!/guarantee|band\s*[89]\s*(word|vocab)/i.test(JSON.stringify(D.BATCH_4.map(u => [u.nuance, u.whyItWorks, u.registerNote]))));
  assert.ok(D.BATCH_4.every(u => u.collocations.length >= 2 && u.collocations.length <= 3 && u.pitfall.length > 20));
});

test('registered in sw.js with a cache bump', () => {
  const sw = rd('sw.js'); assert.match(sw, /'js\/vocab-upgrades-data\.js'/); assert.match(sw, /const V='ielts-v\d+'/);
});
