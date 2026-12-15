// Reading test 2, passage 1 "The Return of the River Engineers". Original content written for this app (not official IELTS material).
// Edit here to change content; run the tests afterwards (node tests/run.mjs).
// meta.paragraph / meta.evidence on each item name where the answer is supported; the tests check that the quoted text really is in the passage.
const T = 'reading-02', U = 'reading-02.p1';
const q = (n, type, rest) => ({ id: `${U}.q${String(n).padStart(2, '0')}`, module: 'reading', testId: T, unitId: U, order: n, type, ...rest });

const G1 = 'Questions 1–4. The passage has six paragraphs, A–F. Which paragraph contains the following information? Choose the correct letter, A–F. You may use any letter more than once.';
const G2 = 'Questions 5–8. Do the following statements agree with the information given in the passage? Choose TRUE if the statement agrees with the information, FALSE if the statement contradicts the information, or NOT GIVEN if there is no information on this.';
const G3 = 'Questions 9–10. Choose the correct answer, A, B, C or D.';
const G4 = 'Questions 11–13. Complete the summary below. Choose NO MORE THAN ONE WORD from the passage for each answer.';

const SUMMARY = 'Beaver dams change the way water travels along a river. Because they are not watertight, they are described as (11) ______ , and water keeps moving through them. In heavy rain, the ponds hold water back, which lowers the (12) ______ of a flood. Material that the stream carries settles in the still water, so the water that flows away is often (13) ______ than before.';
const gap = (n, hint) => `Write the answer for gap ${n}. ${SUMMARY}`;

export default {
  schema: 1,
  packId: 'reading-02',
  module: 'reading',
  version: 1,
  description: 'Academic Reading Test 2, Passage 1 (13 questions). Original IELTS-style content, not official material.',
  tests: [{ id: T, module: 'reading', title: 'Academic Reading Test 2' }],
  units: [{
    id: U, module: 'reading', testId: T, kind: 'passage', number: 1,
    title: 'The Return of the River Engineers', topic: 'Environment', difficulty: 'Medium', timeLimitMinutes: 20,
    meta: { paragraphLabels: 'letters' },
    content: { paragraphs: [
      'Few animals have altered the landscape as dramatically as the beaver, and few have been so badly misjudged. The largest rodent in Europe, an adult beaver can weigh as much as thirty kilograms. For centuries, hunters prized beavers for their dense fur, for their meat and for castoreum, a scented secretion that was used in medicines and perfumes. By the early twentieth century, the Eurasian beaver had been eliminated from most of its range, and perhaps only 1,200 animals survived in a handful of isolated pockets. Because trapping was largely unregulated, local populations vanished one after another. A species that had once lived along rivers from Britain to Siberia was close to disappearing altogether.',
      'Its recovery began with legal protection and with deliberate reintroductions, the first of which took place in Sweden in the 1920s. Over the following decades, conservation agencies released beavers in many other countries, and the animals proved remarkably adaptable. Many of these releases involved only a few dozen animals, yet the populations grew steadily, and today Europe is home to well over a million beavers. Monitoring suggests that numbers are still rising in many regions. Their return has not always been welcomed by the people who share their habitat, but it has given researchers an unusual opportunity: to observe what happens when an animal that once shaped entire river systems is put back into them.',
      'The key to a beaver\'s influence is its dam. Beavers fell trees by gnawing through the trunks with their strong front teeth, using the timber both as food and as building material. Using branches, stones and mud, they block small streams, and the water gathers behind the barrier to form a pond. In the middle of this pond the animals build a lodge, the entrance to which lies underwater and is therefore hard for predators such as wolves to reach. Dams vary enormously in size: some are little more than a metre long, while the largest stretch for hundreds of metres. A single family may construct a series of dams along a stream, so that a once-narrow channel becomes a staircase of pools, channels and marshy meadows. Because the dams are leaky rather than watertight, water continues to move through the system; it simply travels more slowly than before.',
      'That slowing effect has several consequences for people living downstream. During heavy rain, ponds and wetlands hold back water and release it gradually, which can reduce the height of a flood peak. These effects are most obvious in small catchments, where streams respond quickly to rainfall. Sediment that would otherwise be washed along the river settles in the still water, so the water leaving a beaver-modified stream is often clearer. In dry periods, the benefit works in the opposite direction: stored water seeps into the surrounding ground and keeps streams flowing when neighbouring channels have dried up. Some land managers in drought-prone regions now regard beaver ponds as a form of natural water storage that costs nothing to construct.',
      'Wildlife also gains. The combination of open water, flooded woodland and wet grassland supports a far greater variety of species than a simple stream does, and otters, bats and herons also take advantage of the new feeding grounds. Surveys of beaver-modified wetlands have recorded larger populations of amphibians, waterbirds, dragonflies and fish than comparable stretches of river without dams. Trees killed by rising water provide nest holes for birds and food for insects, while the clearings created when beavers fell trees allow sunlight to reach plants that would otherwise be shaded out. In winter, when the surface freezes, the water beneath the ice stays deep enough for fish to survive. For these reasons, ecologists describe the beaver as a "keystone" species: one whose activity has an effect out of proportion to its numbers.',
      'The picture is not entirely positive, however. Rising water can flood farm fields, roads and gardens, and tunnels dug into riverbanks may collapse beneath the weight of farm machinery. Orchard owners sometimes lose valuable trees that have been gnawed through overnight. Practical solutions exist, though. Pipes fitted through a dam can regulate the depth of the pond, wire mesh protects important trunks, and in some places problem animals are moved to a different site rather than killed. Such measures are usually cheaper than repairing flooded land, though someone must still pay for them, and neighbouring landowners do not always agree about the right response. In regions where beavers are still absent, the debate is now less about whether they can return than about how much space communities are prepared to give them.',
    ] },
    sharedOptions: { paragraphs: ['A', 'B', 'C', 'D', 'E', 'F'] },
  }],
  items: [
    // ---- Questions 1-4: Matching Information ----
    q(1, 'matching-information', {
      instructions: G1, optionsRef: 'paragraphs',
      prompt: 'an explanation of how beaver ponds can help to maintain water supplies in dry weather',
      answer: 'D', hint: 'Look for a paragraph about dry periods.',
      explanation: 'Paragraph D: "In dry periods ... stored water seeps into the surrounding ground and keeps streams flowing". No other paragraph discusses dry weather.',
      meta: { paragraph: 'D', evidence: 'In dry periods, the benefit works in the opposite direction: stored water seeps into the surrounding ground and keeps streams flowing' },
    }),
    q(2, 'matching-information', {
      instructions: G1, optionsRef: 'paragraphs',
      prompt: 'the commercial reasons why people once hunted beavers',
      answer: 'A', hint: 'Why were beavers valuable to hunters?',
      explanation: 'Paragraph A: hunters "prized beavers for their dense fur, for their meat and for castoreum", which was used in medicines and perfumes.',
      meta: { paragraph: 'A', evidence: 'hunters prized beavers for their dense fur, for their meat and for castoreum' },
    }),
    q(3, 'matching-information', {
      instructions: G1, optionsRef: 'paragraphs',
      prompt: 'examples of ways to reduce the harm that beavers can cause',
      answer: 'F', hint: 'Look for practical measures.',
      explanation: 'Paragraph F: pipes through a dam, wire mesh round trunks, and moving problem animals to another site are all given as "practical solutions".',
      meta: { paragraph: 'F', evidence: 'Pipes fitted through a dam can regulate the depth of the pond, wire mesh protects important trunks' },
    }),
    q(4, 'matching-information', {
      instructions: G1, optionsRef: 'paragraphs',
      prompt: 'a feature of a beaver\'s home that makes it safe from predators',
      answer: 'C', hint: 'Where do beavers build their homes?',
      explanation: 'Paragraph C: the lodge entrance "lies underwater and is therefore hard for predators such as wolves to reach".',
      meta: { paragraph: 'C', evidence: 'the entrance to which lies underwater and is therefore hard for predators such as wolves to reach' },
    }),

    // ---- Questions 5-8: True / False / Not Given ----
    q(5, 'true-false-not-given', {
      instructions: G2,
      prompt: 'At one time, beavers could be found in areas stretching from western Europe into Asia.',
      answer: 'True', hint: 'Check the end of paragraph A.',
      explanation: 'TRUE. Paragraph A says the species "had once lived along rivers from Britain to Siberia", so the statement agrees with the passage.',
      meta: { paragraph: 'A', evidence: 'had once lived along rivers from Britain to Siberia' },
    }),
    q(6, 'true-false-not-given', {
      instructions: G2,
      prompt: 'Sweden has had more success with beaver reintroduction than any other country.',
      answer: 'Not Given', hint: 'What does paragraph B say about Sweden?',
      explanation: 'NOT GIVEN. Paragraph B says only that the first reintroduction took place in Sweden. It never compares the results in different countries, so we cannot tell whether the statement is true or false.',
      meta: { paragraph: 'B', evidence: 'the first of which took place in Sweden in the 1920s' },
    }),
    q(7, 'true-false-not-given', {
      instructions: G2,
      prompt: 'Beaver dams stop water from moving through a stream.',
      answer: 'False', hint: 'How does the writer describe the dams?',
      explanation: 'FALSE. Paragraph C says the dams are "leaky rather than watertight" and that water "continues to move through the system", so the passage contradicts the statement.',
      meta: { paragraph: 'C', evidence: 'Because the dams are leaky rather than watertight, water continues to move through the system' },
    }),
    q(8, 'true-false-not-given', {
      instructions: G2,
      prompt: 'Researchers have found more wildlife in beaver-modified wetlands than in similar places without dams.',
      answer: 'True', hint: 'Look for the results of surveys in paragraph E.',
      explanation: 'TRUE. Paragraph E reports that surveys recorded "larger populations of amphibians, waterbirds, dragonflies and fish" than comparable stretches without dams, which confirms the statement.',
      meta: { paragraph: 'E', evidence: 'larger populations of amphibians, waterbirds, dragonflies and fish than comparable stretches of river without dams' },
    }),

    // ---- Questions 9-10: Multiple Choice ----
    q(9, 'multiple-choice', {
      instructions: G3,
      prompt: 'According to the writer, the return of beavers to Europe has been valuable to researchers because it',
      options: [
        'showed that beaver numbers can recover without human help',
        'revealed why the species came so close to extinction',
        'gave them a chance to see how rivers respond when a long-absent animal returns',
        'proved that local people accept beavers once they are protected',
      ],
      answer: 'gave them a chance to see how rivers respond when a long-absent animal returns', hint: 'Read the last sentence of paragraph B.',
      explanation: 'Paragraph B: the return "has given researchers an unusual opportunity" to observe what happens when an animal that shaped river systems is put back. The recovery depended on deliberate reintroductions (not help-free recovery), the reasons for the decline are not discussed, and the return "has not always been welcomed".',
      meta: { paragraph: 'B', evidence: 'it has given researchers an unusual opportunity: to observe what happens when an animal that once shaped entire river systems is put back into them' },
    }),
    q(10, 'multiple-choice', {
      instructions: G3,
      prompt: 'Why do ecologists describe the beaver as a "keystone" species?',
      options: [
        'A small number of beavers can have a large effect on their environment.',
        'Beavers are the most common animal in the wetlands they create.',
        'Other animals are needed to help beavers build their dams.',
        'Every other species in a wetland depends on beavers for survival.',
      ],
      answer: 'A small number of beavers can have a large effect on their environment.', hint: 'Read the final sentence of paragraph E.',
      explanation: 'Paragraph E defines a keystone species as "one whose activity has an effect out of proportion to its numbers". The passage never says beavers are the commonest wetland animal, that they need help to build dams, or that every other species depends on them.',
      meta: { paragraph: 'E', evidence: 'one whose activity has an effect out of proportion to its numbers' },
    }),

    // ---- Questions 11-13: Summary Completion (one summary, three gaps) ----
    q(11, 'summary-completion', {
      instructions: G4, wordLimit: 1,
      prompt: gap(11),
      answer: 'leaky', hint: 'Which word does paragraph C use for dams that are not watertight?',
      explanation: 'Paragraph C: "the dams are leaky rather than watertight". The summary paraphrases "leaky rather than watertight" as "not watertight", so the missing word is "leaky".',
      meta: { paragraph: 'C', evidence: 'the dams are leaky rather than watertight' },
    }),
    q(12, 'summary-completion', {
      instructions: G4, wordLimit: 1,
      prompt: gap(12),
      answer: 'peak', alternatives: ['height'], hint: 'Look for what ponds do during heavy rain in paragraph D.',
      explanation: 'Paragraph D: ponds "can reduce the height of a flood peak". Both "peak" and "height" are words from the passage that complete the sentence correctly, so either is accepted.',
      meta: { paragraph: 'D', evidence: 'which can reduce the height of a flood peak' },
    }),
    q(13, 'summary-completion', {
      instructions: G4, wordLimit: 1,
      prompt: gap(13),
      answer: 'clearer', hint: 'What happens to the water once sediment has settled?',
      explanation: 'Paragraph D: because sediment settles in the still water, the water leaving the stream "is often clearer". The comparison "than before" in the summary needs the comparative form "clearer".',
      meta: { paragraph: 'D', evidence: 'so the water leaving a beaver-modified stream is often clearer' },
    }),
  ],
};
