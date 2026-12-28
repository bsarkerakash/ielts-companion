// Original IELTS Companion Task 1 practice questions. Figures and places are invented for practice.
// Model answers are reference answers written towards the stated target band; they have not been scored by an examiner.
export const TASK1=[
 {
  "id": "cw-t1-commuting",
  "task": "task1",
  "subType": "line-graph",
  "title": "Travel to work in one city",
  "category": "Transport",
  "difficulty": "Medium",
  "tags": [
   "trends",
   "percentages"
  ],
  "sourceBook": null,
  "origin": "companion",
  "promptText": "The line graph shows the percentage of employed adults in one city who travelled to work by car, bus and bicycle between 1995 and 2020.",
  "instructions": "Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
  "minWords": 150,
  "estimatedMinutes": 20,
  "visualAsset": {
   "type": "svg",
   "src": "js/qbank/writing/assets/commuting-line.svg",
   "alt": "Line graph: car use falls from 58% to 42%, bus use dips then reaches 30%, cycling rises from 6% to 21%.",
   "data": {
    "columns": [
     "Year",
     "Car (%)",
     "Bus (%)",
     "Bicycle (%)"
    ],
    "rows": [
     [
      "1995",
      "58",
      "27",
      "6"
     ],
     [
      "2000",
      "61",
      "23",
      "5"
     ],
     [
      "2005",
      "60",
      "22",
      "7"
     ],
     [
      "2010",
      "54",
      "25",
      "11"
     ],
     [
      "2015",
      "47",
      "28",
      "16"
     ],
     [
      "2020",
      "42",
      "30",
      "21"
     ]
    ]
   }
  },
  "outlineHints": [
   "Introduction: paraphrase what is measured, where and when.",
   "Overview: car stayed first despite falling; cycling grew most.",
   "Body 1: car trend with its 2000 peak.",
   "Body 2: compare the bus dip and recovery with the rise in cycling."
  ],
  "modelAnswer": {
   "targetBand": 8.5,
   "text": "The line graph illustrates how employed adults in one city travelled to work by car, bus and bicycle over a 25-year period from 1995 to 2020.\n\nOverall, although the car remained the most common of the three options throughout, its popularity declined considerably after 2000. Cycling, by contrast, expanded markedly, while bus use fell at first before recovering.\n\nIn 1995, 58% of workers drove to their jobs, and this figure edged up to a peak of 61% five years later. It then slipped marginally to 60% in 2005 before dropping steadily, finishing at 42% in 2020.\n\nBus travel was the second most popular choice across the period. Its share fell from 27% to a low of 22% between 1995 and 2005, after which it climbed consistently to reach 30% in the final year. Cycling was far less common initially, accounting for only 6% of commuters, and dipped to 5% in 2000. However, it subsequently rose without interruption to 21%, meaning that the gap between cyclists and bus passengers narrowed from 21 percentage points to just nine."
  },
  "expressions": ["the car remained the most common", "by contrast", "expanded markedly", "a peak of", "meaning that the gap"],
  "keyVocab": [
   {
    "term": "decline considerably",
    "meaning": "fall by a large amount"
   },
   {
    "term": "edge up",
    "meaning": "rise very slightly"
   },
   {
    "term": "a low of",
    "meaning": "the smallest value reached"
   },
   {
    "term": "percentage points",
    "meaning": "the unit for the difference between two percentages"
   }
  ]
 },
 {
  "id": "cw-t1-riverside",
  "task": "task1",
  "subType": "map",
  "title": "A riverside district then and now",
  "category": "Urban development",
  "difficulty": "Medium",
  "tags": [
   "maps",
   "change"
  ],
  "sourceBook": null,
  "origin": "companion",
  "promptText": "The two plans show a riverside district in a town in 2000 and today.",
  "instructions": "Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
  "minWords": 150,
  "estimatedMinutes": 20,
  "visualAsset": {
   "type": "svg",
   "src": "js/qbank/writing/assets/riverside-map.svg",
   "alt": "Two plans: factory became apartments, farmland became a sports centre and park, a footbridge was added, the car park became a market square.",
   "data": {
    "columns": [
     "Location",
     "2000",
     "Today"
    ],
    "rows": [
     [
      "North-west of river",
      "Factory",
      "Apartment block"
     ],
     [
      "North-east of river",
      "Farmland",
      "Sports centre and park"
     ],
     [
      "River crossings",
      "Road bridge",
      "Road bridge and new footbridge (west)"
     ],
     [
      "South-west of river",
      "Terraced houses",
      "Terraced houses"
     ],
     [
      "South-east of river",
      "Car park",
      "Market square"
     ]
    ]
   }
  },
  "outlineHints": [
   "Overview: a shift from industry and agriculture to housing and leisure.",
   "Group by position: north of the river, then south.",
   "Use passive forms: was demolished, has been replaced by.",
   "Mention what has not changed."
  ],
  "modelAnswer": {
   "targetBand": 8.0,
   "text": "The plans compare the layout of a town's riverside area in 2000 with its appearance today.\n\nOverall, the district has been transformed from a partly industrial and agricultural zone into one geared towards housing and leisure, mainly because of major redevelopment north of the river. The terraced houses and the road bridge are the principal features that have survived.\n\nNorth of the river, the factory that once occupied the western side has been demolished and an apartment block now stands in its place. To the east, the farmland has disappeared entirely. It has been replaced by a sports centre, with a small park laid out between this building and the water.\n\nAs for access, the original road bridge is still in use, but a footbridge has been constructed to the west of it, providing pedestrians with a direct route from the new apartments to the southern bank. South of the river, the row of terraced houses in the south-west remains unchanged, whereas the neighbouring car park to the east has been converted into a market square."
  },
  "expressions": ["has been transformed from", "now stands in its place", "has been replaced by", "remains unchanged", "has been converted into"],
  "keyVocab": [
   {
    "term": "be transformed into",
    "meaning": "change completely into"
   },
   {
    "term": "geared towards",
    "meaning": "designed mainly for"
   },
   {
    "term": "demolish",
    "meaning": "knock a building down"
   },
   {
    "term": "convert",
    "meaning": "change the use of something"
   }
  ]
 },
 {
  "id": "cw-t1-glass",
  "task": "task1",
  "subType": "process",
  "title": "Recycling glass containers",
  "category": "Environment",
  "difficulty": "Medium",
  "tags": [
   "process",
   "passive voice"
  ],
  "sourceBook": null,
  "origin": "companion",
  "promptText": "The diagram shows how glass bottles and jars are recycled.",
  "instructions": "Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
  "minWords": 150,
  "estimatedMinutes": 20,
  "visualAsset": {
   "type": "svg",
   "src": "js/qbank/writing/assets/glass-process.svg",
   "alt": "Cycle of eight stages from bottle banks through washing, sorting, crushing, melting and moulding to shops.",
   "data": {
    "columns": [
     "Stage",
     "What happens"
    ],
    "rows": [
     [
      "1",
      "Used glass put in bottle banks"
     ],
     [
      "2",
      "Lorry takes glass to recycling plant"
     ],
     [
      "3",
      "Washed with high-pressure water"
     ],
     [
      "4",
      "Sorted by colour: green, brown, clear"
     ],
     [
      "5",
      "Crushed into small pieces (cullet)"
     ],
     [
      "6",
      "Melted in furnace at about 1,500°C"
     ],
     [
      "7",
      "Moulded into new bottles and jars"
     ],
     [
      "8",
      "Filled, then sold in shops"
     ],
     [
      "Then",
      "Used containers return to bottle banks and the cycle repeats"
     ]
    ]
   }
  },
  "outlineHints": [
   "Overview: number of stages, start, end and that it is a cycle.",
   "Body 1: collection to sorting.",
   "Body 2: crushing to sale.",
   "Use the passive and sequencing words."
  ],
  "modelAnswer": {
   "targetBand": 8.0,
   "text": "The diagram illustrates the process by which used glass containers are turned into new ones.\n\nOverall, this is a continuous cycle consisting of eight main stages, beginning with the collection of discarded glass and ending with the sale of filled containers, after which the sequence can start again. It involves both mechanical treatment and intense heat.\n\nFirst, consumers deposit their empty bottles and jars in bottle banks. The glass is then transported by lorry to a recycling plant, where it is cleaned using high-pressure water. Once washed, it is sorted according to colour, with green, brown and clear glass being separated from one another.\n\nIn the next stage, the sorted material is crushed into small fragments known as cullet. This is fed into a furnace and melted at a temperature of approximately 1,500 degrees Celsius. The molten glass is subsequently moulded into new bottles and jars. Finally, these containers are filled and delivered to shops, where they are purchased by customers, who can return them to bottle banks once they are empty."
  },
  "expressions": ["this is a continuous cycle", "beginning with", "Once washed", "is subsequently moulded", "after which the sequence can start again"],
  "keyVocab": [
   {
    "term": "deposit",
    "meaning": "put something in a particular place"
   },
   {
    "term": "cullet",
    "meaning": "broken glass ready to be melted"
   },
   {
    "term": "molten",
    "meaning": "melted by great heat"
   },
   {
    "term": "subsequently",
    "meaning": "after that"
   }
  ]
 }
];
