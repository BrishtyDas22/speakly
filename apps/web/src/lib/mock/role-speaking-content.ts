/*
 * More fluency and read-aloud topics of "My role", filled with the words of each role group. A group uses only as
 * many as it needs to reach 20 topics next to the hand-written ones in role-content.ts.
 */
import type { RoleWords } from "./role-vocabulary-content";

type Theme = [id: string, title: string, description: string, image: string, lines: (w: RoleWords) => string[]];

export const FLUENCY_THEMES: Theme[] = [
  [
    "walk-through",
    "Walking someone through your day",
    "Keep talking from morning to evening.",
    "walk,path",
    (w) => [
      `Talk through yesterday as you spent it ${w.work}.`,
      `Explain what happens between starting work and your first break.`,
      `Describe how you finish the day and prepare for the next one.`,
    ],
  ],
  [
    "onboarding",
    "Helping a new person",
    "Explain things without stopping.",
    "door,welcome",
    (w) => [
      `Welcome a new person and explain what ${w.work} involves.`,
      `Tell them which ${w.tool} to learn first and why.`,
      `Explain what to do when they meet ${w.problem}.`,
    ],
  ],
  [
    "status",
    "Giving a status update",
    "Report progress clearly and briefly.",
    "chart,screen",
    (w) => [
      `Give ${w.customer} an update on ${w.product}.`,
      `Explain what is finished and what is still open.`,
      `Describe what you need from others to continue.`,
    ],
  ],
  [
    "bad-news",
    "Sharing bad news",
    "Stay calm and keep your words flowing.",
    "cloud,rain",
    (w) => [
      `Tell ${w.customer} that there is ${w.problem}.`,
      `Explain what caused it and what you are doing now.`,
      `Describe what will change so it does not happen again.`,
    ],
  ],
  [
    "demo",
    "Showing your work",
    "Present something from start to end.",
    "stage,screen",
    (w) => [
      `Introduce ${w.product} to people who have not seen it.`,
      `Show the most useful part and explain why it matters.`,
      `Answer the question: what will you improve next?`,
    ],
  ],
  [
    "persuade",
    "Winning support",
    "Give reasons one after another.",
    "handshake,table",
    (w) => [
      `Ask your manager for better ${w.tool}.`,
      `Explain how that would help you while ${w.work}.`,
      `Reply to the objection that it costs too much.`,
    ],
  ],
  [
    "lesson",
    "A lesson you learned",
    "Tell a short story with a point.",
    "book,lamp",
    (w) => [
      `Describe a mistake you made while ${w.work}.`,
      `Explain how you noticed it and what you did.`,
      `Tell what you do differently today.`,
    ],
  ],
  [
    "best-day",
    "A day that went well",
    "Speak freely about a good memory.",
    "sun,sky",
    (w) => [
      `Tell the story of a very good day at work.`,
      `Explain how ${w.colleague} contributed to it.`,
      `Describe how you felt and why you still remember it.`,
    ],
  ],
  [
    "priorities",
    "Explaining your priorities",
    "Order your ideas while you speak.",
    "list,steps",
    (w) => [
      `List what you have to do this week.`,
      `Explain which task comes first and why.`,
      `Tell what you would drop if ${w.problem} appeared.`,
    ],
  ],
  [
    "small-talk",
    "Small talk at work",
    "Keep a friendly conversation going.",
    "coffee,chat",
    (w) => [
      `Greet ${w.colleague} and talk about your weekend.`,
      `Ask about their work and share something about yours.`,
      `End the conversation politely and say when you will meet again.`,
    ],
  ],
  [
    "phone",
    "A call you must handle",
    "Answer without long pauses.",
    "phone,desk",
    (w) => [
      `Start a call with ${w.customer} and explain why you are calling.`,
      `Respond when they say they are not happy.`,
      `Summarise what you both agreed before ending the call.`,
    ],
  ],
  [
    "advice",
    "Giving advice",
    "Suggest and explain.",
    "compass,map",
    (w) => [
      `A new person wants to be good at ${w.work}. Give your advice.`,
      `Explain what people often get wrong.`,
      `Tell how they can practise every week.`,
    ],
  ],
  [
    "compare",
    "Comparing two ways",
    "Weigh both sides aloud.",
    "scale,balance",
    (w) => [
      `Describe two ways of handling ${w.problem}.`,
      `Explain the good and weak points of each.`,
      `Say which one you would choose and why.`,
    ],
  ],
  [
    "retro",
    "Looking back on a month",
    "Review what happened.",
    "calendar,pen",
    (w) => [
      `Say what went well in the last month of ${w.work}.`,
      `Explain what was difficult.`,
      `Tell what your team should try next month.`,
    ],
  ],
  [
    "vision",
    "If you were in charge",
    "Talk about ideas freely.",
    "horizon,flag",
    (w) => [
      `Say what you would change first about ${w.work} here.`,
      `Explain how ${w.customer} would benefit.`,
      `Describe how you would get your team to agree.`,
    ],
  ],
];

/** Three sentences that practise one sound, then two about the group's work. */
const reading =
  (sound: [string, string, string], work: (w: RoleWords) => [string, string]) =>
  (w: RoleWords): string[] => [...sound, ...work(w)];

export const READING_THEMES: Theme[] = [
  [
    "th",
    "TH sounds",
    "Put your tongue between your teeth.",
    "mouth,speech",
    reading(
      [
        "I think these three things are worth it.",
        "They thanked the other team on Thursday.",
        "Both methods are thorough.",
      ],
      (w) => [`Think through ${w.problem} with the others.`, `That is the thing I like about ${w.work}.`],
    ),
  ],
  [
    "v-w",
    "V and W sounds",
    "Teeth on lip for v, round lips for w.",
    "wave,water",
    reading(
      ["We visit the new venue every week.", "The value of the work was very clear.", "Would you review the view now?"],
      (w) => [`We will review ${w.product} on Wednesday.`, `Very often we worry about ${w.risk}.`],
    ),
  ],
  [
    "r-l",
    "R and L sounds",
    "Keep the two apart.",
    "leaf,river",
    reading(["The report is really long.", "Please collect all the replies.", "Our lead arrived rather late."], (w) => [
      `I will learn ${w.skill} really carefully.`,
      `Please list the reasons for ${w.risk}.`,
    ]),
  ],
  [
    "ed",
    "Past endings",
    "Say the -ed ending clearly.",
    "clock,sun",
    reading(
      ["We planned, started and finished it.", "She asked, waited and then called.", "They fixed it and tested it."],
      (w) => [`Yesterday we talked about ${w.problem}.`, `I checked ${w.product} and noted the results.`],
    ),
  ],
  [
    "plurals",
    "Plural endings",
    "Do not drop the last s.",
    "boxes,market",
    reading(
      [
        "The files, desks and pages are ready.",
        "Our teams share tasks and ideas.",
        "Two managers sent three messages.",
      ],
      (w) => [`We choose our ${w.tool} with care.`, `The results of ${w.meeting} help all teams.`],
    ),
  ],
  [
    "final",
    "Final consonants",
    "Finish every word.",
    "flag,finish",
    reading(
      ["Send the last draft at eight.", "I cannot find the old list.", "Keep the best part and drop the rest."],
      (w) => [`Start ${w.meeting} on time.`, `Do not forget to talk about ${w.risk}.`],
    ),
  ],
  [
    "clusters",
    "Consonant clusters",
    "Say groups of consonants without extra vowels.",
    "chain,link",
    reading(
      ["Please stop at the front desk.", "The strict schedule surprised us.", "Three clients asked for changes."],
      (w) => [`Explain ${w.product} step by step.`, `Strong planning prevents ${w.risk}.`],
    ),
  ],
  [
    "vowels",
    "Long and short vowels",
    "Ship and sheep are different.",
    "ship,sea",
    reading(
      ["Please sit in this seat.", "We will leave after we live here a year.", "Fill the form and feel free to ask."],
      (w) => [`Each week we meet about ${w.problem}.`, `It is easy to miss a detail in ${w.work}.`],
    ),
  ],
  [
    "s-sh",
    "S, SH and CH sounds",
    "Three sounds, three mouth shapes.",
    "snake,grass",
    reading(
      ["She should check the schedule.", "Choose a short and sensible solution.", "Such a change saves cash."],
      (w) => [`We should discuss ${w.problem} soon.`, `Share the changes to ${w.product}.`],
    ),
  ],
  [
    "stress",
    "Word stress",
    "Put the weight on the right syllable.",
    "drum,beat",
    reading(
      ["The photographer took a photograph.", "We record the record every day.", "Development needs a developer."],
      (w) => [`Communication matters in ${w.work}.`, `The priority is to understand ${w.problem}.`],
    ),
  ],
  [
    "rhythm",
    "Sentence rhythm",
    "Stress the words that carry meaning.",
    "music,note",
    reading(
      ["I want to finish the work today.", "Can you send it to me in the morning?", "We have to talk about the plan."],
      (w) => [`The goal is to make ${w.product} better.`, `What do you think about ${w.meeting}?`],
    ),
  ],
  [
    "questions",
    "Question tunes",
    "Let your voice rise and fall.",
    "question,chat",
    reading(["Are you free this afternoon?", "When does the session start?", "You sent the file, didn't you?"], (w) => [
      `Have you heard about ${w.problem}?`,
      `How can we avoid ${w.risk}?`,
    ]),
  ],
  [
    "numbers",
    "Numbers and dates",
    "Say figures clearly.",
    "calendar,number",
    reading(
      [
        "The meeting is on the thirteenth at three thirty.",
        "We need fifteen, not fifty.",
        "It costs two hundred and forty.",
      ],
      (w) => [`We had twelve talks about ${w.product} this year.`, `The first of May is a good day for ${w.meeting}.`],
    ),
  ],
  [
    "linking",
    "Joining words",
    "Let one word run into the next.",
    "bridge,river",
    reading(["Pick it up and put it away.", "Not at all, it is an easy one.", "Turn it off and on again."], (w) => [
      `Tell us a bit about ${w.work}.`,
      `Look into ${w.problem} as soon as you can.`,
    ]),
  ],
  [
    "schwa",
    "The weak vowel",
    "Keep small words short and soft.",
    "feather,air",
    reading(
      ["A cup of tea and a piece of cake.", "The support for the team was enormous.", "About a dozen people arrived."],
      (w) => [`Some of the work was about ${w.product}.`, `There was a problem at ${w.meeting}.`],
    ),
  ],
  [
    "diphthongs",
    "Gliding vowels",
    "Move smoothly from one vowel to the next.",
    "slide,park",
    reading(["I like the way you say it.", "Now go home and enjoy your day.", "The boy found a coin outside."], (w) => [
      `Our main goal today is ${w.skill}.`,
      `I know how to deal with ${w.risk}.`,
    ]),
  ],
  [
    "h",
    "The H sound",
    "A soft breath at the start.",
    "wind,field",
    reading(["He has had a hard half hour.", "How happy are you here?", "Hold the handle with your hand."], (w) => [
      `Help me to handle ${w.problem}.`,
      `I hope to have ${w.skill} by next year.`,
    ]),
  ],
  [
    "ng",
    "NG and N sounds",
    "Do not add a hard g.",
    "bell,ring",
    reading(
      ["Singing and dancing bring everyone in.", "The long meeting is beginning.", "I am thinking of a strong ending."],
      (w) => [`We are working on ${w.product} this morning.`, `Planning and learning help in ${w.work}.`],
    ),
  ],
  [
    "p-b-f",
    "P, B and F sounds",
    "Use your lips in three ways.",
    "bubble,soap",
    reading(
      ["Please bring the big blue folder.", "Five people prefer the first plan.", "The public park is full of bikes."],
      (w) => [`Put the facts about ${w.problem} on paper.`, `Before ${w.meeting}, prepare a brief summary.`],
    ),
  ],
];
