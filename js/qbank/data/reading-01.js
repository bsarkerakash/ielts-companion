// Reading test 1, passage 1. Edit here to change content; run the tests afterwards (node tests/run.mjs).
export default {
  "schema": 1,
  "packId": "reading-01",
  "module": "reading",
  "version": 1,
  "description": "Migrated from the original js/reading-bank.js (Stage 1). Original IELTS-style content, not official material.",
  "tests": [
    {
      "id": "reading-01",
      "module": "reading",
      "title": "Academic Reading Test 1"
    }
  ],
  "units": [
    {
      "id": "reading-01.p1",
      "module": "reading",
      "testId": "reading-01",
      "kind": "passage",
      "number": 1,
      "title": "Keeping the Hours",
      "topic": "History",
      "difficulty": "Medium",
      "timeLimitMinutes": 20,
      "legacyId": "p1",
      "content": {
        "paragraphs": [
          "The earliest timekeepers depended on the sky. A sundial needs no fuel and has few parts to break, yet it falls silent at night and under cloud. Its hours also stretched and shrank with the seasons, because many societies divided daylight, however long it lasted, into twelve equal portions.",
          "Water clocks offered a way round the darkness. In its simplest form, water dripped from one vessel into another, and the rising level marked the passage of time. Officials in several ancient courts used such devices to limit the length of speeches. The method was not flawless: cold weather thickened the water or froze it, and the rate of flow changed as the upper vessel emptied.",
          "Mechanical clocks appeared in European towns in the late thirteenth century. They were large, expensive and often wrong by a quarter of an hour a day, so keepers reset them using sundials. Their value was social rather than scientific, since a bell could summon a whole community to market or prayer at the same moment.",
          "For centuries each town still set its clocks by its own noon. Railways made this custom awkward, as a timetable could not easily serve dozens of local times. British railway companies began adopting London time in the 1840s, and other countries later organised their own standards.",
          "Not everyone welcomed the change. Some residents complained that the sun, not a distant company, should decide when it was midday, and a few public clocks carried two minute hands so that both times could be read. Resistance weakened as daily life became tied to trains, factories and the telegraph."
        ]
      },
      "sharedOptions": {
        "headings": [
          "A shared clock for travel",
          "Measuring time with water",
          "Why sundials were limited",
          "Objections that faded slowly"
        ]
      }
    }
  ],
  "items": [
    {
      "id": "reading-01.p1.q01",
      "module": "reading",
      "testId": "reading-01",
      "unitId": "reading-01.p1",
      "order": 1,
      "type": "true-false-not-given",
      "prompt": "Sundials could not be used to tell the time at night.",
      "answer": "True",
      "explanation": "Paragraph 1: it \"falls silent at night\".",
      "hint": "Check paragraph 1.",
      "marks": 1,
      "meta": {
        "legacyIndex": 0
      }
    },
    {
      "id": "reading-01.p1.q02",
      "module": "reading",
      "testId": "reading-01",
      "unitId": "reading-01.p1",
      "order": 2,
      "type": "true-false-not-given",
      "prompt": "The length of a daytime hour was the same all year in many societies.",
      "answer": "False",
      "explanation": "Paragraph 1: hours stretched and shrank with the seasons.",
      "hint": "Look for seasons.",
      "marks": 1,
      "meta": {
        "legacyIndex": 1
      }
    },
    {
      "id": "reading-01.p1.q03",
      "module": "reading",
      "testId": "reading-01",
      "unitId": "reading-01.p1",
      "order": 3,
      "type": "true-false-not-given",
      "prompt": "Water clocks were more costly to build than sundials.",
      "answer": "Not Given",
      "explanation": "Cost of water clocks is never compared.",
      "hint": "Is cost mentioned?",
      "marks": 1,
      "meta": {
        "legacyIndex": 2
      }
    },
    {
      "id": "reading-01.p1.q04",
      "module": "reading",
      "testId": "reading-01",
      "unitId": "reading-01.p1",
      "order": 4,
      "type": "multiple-choice",
      "prompt": "One problem with water clocks was that",
      "options": [
        "they could not work indoors",
        "the flow rate was not constant",
        "officials distrusted them",
        "they needed daylight"
      ],
      "answer": "the flow rate was not constant",
      "explanation": "Paragraph 2: flow changed as the vessel emptied.",
      "hint": "Read the end of paragraph 2.",
      "marks": 1,
      "meta": {
        "legacyIndex": 3
      }
    },
    {
      "id": "reading-01.p1.q05",
      "module": "reading",
      "testId": "reading-01",
      "unitId": "reading-01.p1",
      "order": 5,
      "type": "multiple-choice",
      "prompt": "According to the writer, early mechanical clocks mattered mainly because they",
      "options": [
        "were highly accurate",
        "helped scientists",
        "coordinated community life",
        "replaced sundials entirely"
      ],
      "answer": "coordinated community life",
      "explanation": "Paragraph 3: their value was social.",
      "hint": "\"Social rather than scientific\".",
      "marks": 1,
      "meta": {
        "legacyIndex": 4
      }
    },
    {
      "id": "reading-01.p1.q06",
      "module": "reading",
      "testId": "reading-01",
      "unitId": "reading-01.p1",
      "order": 6,
      "type": "matching-headings",
      "prompt": "Choose the heading for paragraph 4.",
      "optionsRef": "headings",
      "answer": "A shared clock for travel",
      "explanation": "It describes railways adopting a common time.",
      "hint": "What changed for timetables?",
      "marks": 1,
      "meta": {
        "legacyIndex": 5
      }
    },
    {
      "id": "reading-01.p1.q07",
      "module": "reading",
      "testId": "reading-01",
      "unitId": "reading-01.p1",
      "order": 7,
      "type": "matching-headings",
      "prompt": "Choose the heading for paragraph 5.",
      "optionsRef": "headings",
      "answer": "Objections that faded slowly",
      "explanation": "It covers complaints and their decline.",
      "hint": "Find the reaction.",
      "marks": 1,
      "meta": {
        "legacyIndex": 6
      }
    },
    {
      "id": "reading-01.p1.q08",
      "module": "reading",
      "testId": "reading-01",
      "unitId": "reading-01.p1",
      "order": 8,
      "type": "sentence-completion",
      "prompt": "Keepers corrected early mechanical clocks with the help of ______. (ONE WORD)",
      "answer": "sundials",
      "alternatives": [
        "sundial"
      ],
      "explanation": "Paragraph 3.",
      "hint": "A device from paragraph 1.",
      "marks": 1,
      "meta": {
        "legacyIndex": 7
      }
    },
    {
      "id": "reading-01.p1.q09",
      "module": "reading",
      "testId": "reading-01",
      "unitId": "reading-01.p1",
      "order": 9,
      "type": "sentence-completion",
      "prompt": "Some public clocks showed two times by having two ______. (NO MORE THAN TWO WORDS)",
      "answer": "minute hands",
      "explanation": "Paragraph 5.",
      "hint": "A part of a clock face.",
      "marks": 1,
      "meta": {
        "legacyIndex": 8
      }
    },
    {
      "id": "reading-01.p1.q10",
      "module": "reading",
      "testId": "reading-01",
      "unitId": "reading-01.p1",
      "order": 10,
      "type": "short-answer",
      "prompt": "In which decade did British railways begin adopting London time? (ONE NUMBER)",
      "answer": "1840s",
      "explanation": "Paragraph 4.",
      "hint": "Paragraph 4 gives a date.",
      "marks": 1,
      "meta": {
        "legacyIndex": 9
      }
    }
  ]
};
