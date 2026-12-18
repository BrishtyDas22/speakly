import type { Course } from "@/lib/types";
import { GRAMMAR_GAPS } from "./grammar-gaps";

// A library of grammar video courses: 9 modules, one course each, one video per lesson.
// Videos: VOA Learning English, "Everyday Grammar" (public domain, credit to learningenglish.voanews.com shown in each course description).
// Every lesson also gets one speaking topic so the learner can practise what the video taught.
// The same list is in apps/api/src/modules/courses/grammar-library.ts (demo data for the real database): keep them in sync.
export interface GrammarModule {
  id: string;
  title: string;
  lessons: { id: string; title: string; videoId: string; notes: string }[];
}

export const GRAMMAR_MODULES: GrammarModule[] = [
  {
    id: "tenses",
    title: "Tenses",
    lessons: [
      {
        id: "tenses-01",
        title: "Introducing Verb Tenses",
        videoId: "QzEwJHnoJlU",
        notes:
          "A verb tense shows when an action happens: in the past, the present or the future. Each of these has simple, continuous, perfect and perfect continuous forms, so English has 12 main tenses.\n\nExamples: I work (present). I worked (past). I will work (future).",
      },
      {
        id: "tenses-02",
        title: "‘Every Time’ and the Simple Present",
        videoId: "03S22a4K18I",
        notes:
          "Use the simple present for habits, routines and facts. Words like every day, every time, always and usually often go with it. With he, she and it, add -s or -es to the verb.\n\nExamples: She drinks tea every morning. Water boils at 100 degrees.",
      },
      {
        id: "tenses-03",
        title: "Present Progressive Tense",
        videoId: "nvPls347QtM",
        notes:
          "Form the present progressive with am, is or are plus the verb with -ing. Use it for actions happening now, temporary situations, and plans for the near future.\n\nExamples: I am studying now. They are staying with friends this week.",
      },
      {
        id: "tenses-04",
        title: "Yesterday, Ago, Last",
        videoId: "4XEudQo2d5s",
        notes:
          "Yesterday, ago and last are time words that go with the simple past. Yesterday and last name a finished time (yesterday, last week). Ago counts back from now (two days ago).\n\nExamples: I called him yesterday. We met three years ago. She moved last month.",
      },
      {
        id: "tenses-05",
        title: "Simple Past Yes/No Questions",
        videoId: "qPh9rrRVeKs",
        notes:
          "To ask a yes/no question in the simple past, use did + subject + the base verb. The main verb does not take the past form after did. Short answers: Yes, I did. / No, I didn't.\n\nExamples: Did you see the film? Did she call you?",
      },
      {
        id: "tenses-06",
        title: "Polite Speech & Past Continuous",
        videoId: "5-guW-xPLhY",
        notes:
          "The past continuous (was or were + verb-ing) describes an action that was in progress at a time in the past. It also sounds softer and more polite than the simple form, so it is often used to make requests and suggestions.\n\nExamples: I was wondering if you could help me. I was thinking we could start early.",
      },
      {
        id: "tenses-07",
        title: "Used To",
        videoId: "VsGP538GvcE",
        notes:
          "Use used to + base verb for past habits and states that are no longer true. For questions and negatives use did + use to.\n\nExamples: I used to play football every weekend. Did you use to live here? She didn't use to like coffee.",
      },
      {
        id: "tenses-08",
        title: "Simple Past vs Present Perfect",
        videoId: "EYi-RNiaZxw",
        notes:
          "Use the simple past for a finished action at a stated or clear time in the past. Use the present perfect (have or has + past participle) for experiences and results that connect to now, without a finished time.\n\nExamples: I visited Paris in 2019. (finished time) I have visited Paris. (experience)",
      },
      {
        id: "tenses-09",
        title: "For & Since",
        videoId: "q3B-t5Ikrz8",
        notes:
          "For and since are both used with the present perfect. Use for with a length of time, and since with the starting point.\n\nExamples: I have lived here for two years. I have lived here since 2024. She has worked here since Monday.",
      },
      {
        id: "tenses-10",
        title: "Discovery Verbs (Present Perfect)",
        videoId: "cvgwsqozLEY",
        notes:
          "Verbs of discovery, such as find, learn, discover and realize, are often used in the present perfect to report news or new information that matters now.\n\nExamples: Scientists have discovered a new planet. I have just realized my mistake. We have found the answer.",
      },
      {
        id: "tenses-11",
        title: "The Present Perfect Continuous Tense",
        videoId: "Lzdt3FZP2nQ",
        notes:
          "Form the present perfect continuous with have or has + been + verb-ing. Use it for an action that started in the past and is still going on, or has just stopped, and to stress how long it has lasted.\n\nExamples: I have been learning English for two years. She is tired because she has been running.",
      },
      {
        id: "tenses-12",
        title: "The Past Perfect Tense",
        videoId: "RnD2hGOjnYE",
        notes:
          "Form the past perfect with had + past participle. Use it for an action that was completed before another action or time in the past.\n\nExamples: When I arrived, the train had already left. She had finished her work before the meeting began.",
      },
      {
        id: "tenses-13",
        title: "The Past Perfect Continuous Tense",
        videoId: "s-hMf0-1N4w",
        notes:
          "Form the past perfect continuous with had been + verb-ing. Use it to show how long an action had been going on before another point in the past.\n\nExamples: I had been waiting for an hour when she finally came. They had been working all night.",
      },
      {
        id: "tenses-14",
        title: "Will vs. Be Going to",
        videoId: "BPXroALNDzk",
        notes:
          "Use will for sudden decisions, offers, promises and opinions about the future. Use be going to for plans you have already made and for predictions based on what you can see now.\n\nExamples: I'll help you with that. (offer) I'm going to visit my aunt tomorrow. (plan) Look at the clouds. It's going to rain. (evidence)",
      },
      {
        id: "tenses-15",
        title: "Common Structures for Future Plans",
        videoId: "WJoeq-qJ_X4",
        notes:
          "There are several common ways to talk about future plans: be going to, the present continuous for fixed arrangements, plan to, intend to and be planning to.\n\nExamples: I'm going to start a new course. I'm meeting Sam at six. We plan to travel in June.",
      },
      {
        id: "tenses-16",
        title: "Be About To",
        videoId: "54JqAfH0MJc",
        notes:
          "Be about to + base verb means something will happen very soon, almost now. In the past, was about to means you were nearly doing something when something else happened.\n\nExamples: The film is about to start. I was about to call you when you walked in.",
      },
      {
        id: "tenses-17",
        title: "The Simple Future",
        videoId: "4dcpxo55m_s",
        notes:
          "Form the simple future with will + base verb. Use it for predictions, promises and decisions made at the moment of speaking. The negative is will not (won't).\n\nExamples: I will call you tomorrow. It won't be easy. I think she will pass the exam.",
      },
      {
        id: "tenses-18",
        title: "Future Continuous",
        videoId: "e4PiivDYVjY",
        notes:
          "Form the future continuous with will be + verb-ing. Use it for an action that will be in progress at a certain time in the future.\n\nExamples: This time tomorrow I will be flying to Dhaka. Don't call at eight. I will be having dinner.",
      },
      {
        id: "tenses-19",
        title: "The Future Perfect Tense",
        videoId: "YA2FDUW-QXI",
        notes:
          "Form the future perfect with will have + past participle. Use it for an action that will be finished before a certain time in the future.\n\nExamples: By 2030 I will have finished my degree. She will have left by the time you arrive.",
      },
      {
        id: "tenses-20",
        title: "The Future Perfect Continuous Tense",
        videoId: "hCy3jH-bz6A",
        notes:
          "Form the future perfect continuous with will have been + verb-ing. Use it to show how long something will have been going on up to a point in the future.\n\nExamples: Next month I will have been working here for five years. By June they will have been living there for a decade.",
      },
    ],
  },
  {
    id: "articles",
    title: "Articles",
    lessons: [
      {
        id: "articles-01",
        title: "Introducing Articles",
        videoId: "4O0NZd-oDKw",
        notes:
          "A and an are used before one non-specific singular countable noun, often when you mention it for the first time. Use an before a vowel sound. The is used for a specific thing that the speaker and listener both know, or when there is only one.\n\nExamples: I saw a dog. The dog was very big. She waited for an hour. The sun is bright.",
      },
      {
        id: "articles-02",
        title: "Zero Articles to Make Generalizations",
        videoId: "TF2AQHBAy6s",
        notes:
          "Use no article (the zero article) with plural countable nouns and uncountable nouns when you speak about them in general. Add the when you mean specific ones.\n\nExamples: Dogs are loyal. Music helps me relax. (general) The music at the party was loud. (specific)",
      },
    ],
  },
  {
    id: "adjectives",
    title: "Adjectives",
    lessons: [
      {
        id: "adjectives-01",
        title: "Word Order of Adjectives",
        videoId: "O8Ob_YsT8_o",
        notes:
          "When you use more than one adjective before a noun, they usually follow this order: opinion, size, age, shape, colour, origin, material, purpose. Native speakers follow this order without thinking, so it can sound wrong when it is mixed up.\n\nExamples: a lovely big old wooden table. a small round red ball.",
      },
      {
        id: "adjectives-02",
        title: "Describing Pets: Order of Cumulative Adjectives",
        videoId: "khwZII1qpww",
        notes:
          "Adjectives that build on each other, when describing a pet or anything else, follow the usual order: opinion, size, age, colour. Try saying them aloud to check how natural they sound.\n\nExamples: a cute small brown dog. a lazy old grey cat.",
      },
      {
        id: "adjectives-03",
        title: "Describing Pets: Cumulative and Coordinate Adjectives",
        videoId: "HEJ1US24lX0",
        notes:
          "Cumulative adjectives build on each other, so their order is fixed and there is no comma (a small brown dog). Coordinate adjectives each describe the noun on their own, so you can swap their order or put and between them, and you separate them with a comma (a loyal, friendly dog).\n\nTest: if you can put and between them or swap them and it still sounds right, they are coordinate.",
      },
      {
        id: "adjectives-04",
        title: "Participial Adjectives",
        videoId: "geECVwwY6gk",
        notes:
          "Participial adjectives end in -ing or -ed. Use the -ing form for the thing or person that causes the feeling. Use the -ed form for the person who feels it.\n\nExamples: The film was boring. The students were bored. It was an exciting match. I am excited.",
      },
      {
        id: "adjectives-05",
        title: "Taking Adjectives to the Extreme",
        videoId: "BN4zFoKArCg",
        notes:
          "Gradable adjectives (good, big, cold) can be made stronger with very. Extreme adjectives (excellent, huge, freezing) already mean very much, so use absolutely or really with them, not very.\n\nExamples: very big but absolutely huge. very good but really excellent. very cold but absolutely freezing.",
      },
    ],
  },
  {
    id: "adverbs",
    title: "Adverbs",
    lessons: [
      {
        id: "adverbs-01",
        title: "Adverbs",
        videoId: "RYx5kRGkQHQ",
        notes:
          "Adverbs describe verbs, adjectives or other adverbs. They tell us how, when, where or how often. Many end in -ly, but not all.\n\nExamples: She speaks quietly. He is extremely tall. They arrived late.",
      },
      {
        id: "adverbs-02",
        title: "Adverbs Part 2: Really",
        videoId: "2xmkjMmQWkM",
        notes:
          "Really is an adverb that makes a word stronger, as in really good or really fast. It is common in everyday speech. As a question, Really? shows surprise. Try other words such as very or extremely so you do not repeat it too often.\n\nExamples: This soup is really good. I really like your idea.",
      },
      {
        id: "adverbs-03",
        title: "Frequency Adverbs",
        videoId: "1ufv53leV5E",
        notes:
          "Frequency adverbs say how often something happens: always, usually, often, sometimes, rarely, never. They go before the main verb and after the verb be.\n\nExamples: She always arrives early. He is never late. We sometimes eat out.",
      },
      {
        id: "adverbs-04",
        title: "Relative Adverbs",
        videoId: "1-OQeB6QVpg",
        notes:
          "The relative adverbs where, when and why start a relative clause. Where is for places, when is for times, and why is for reasons.\n\nExamples: This is the town where I grew up. I remember the day when we met. That is the reason why I called.",
      },
    ],
  },
  {
    id: "prepositions",
    title: "Prepositions",
    lessons: [
      {
        id: "prepositions-01",
        title: "Put Prepositions in Their Proper Place",
        videoId: "wkMBT8Tjff8",
        notes:
          "A preposition shows how a noun or pronoun relates to another word: place, time or direction. It usually comes before its object. In everyday English it can end a sentence, especially in questions. In formal writing, put it before the question word.\n\nExamples: Who are you talking to? (everyday) To whom are you talking? (formal)",
      },
      {
        id: "prepositions-02",
        title: "Adjectives & Prepositions",
        videoId: "sbxNeJLm0eI",
        notes:
          "Many adjectives are followed by a fixed preposition. Learn the adjective and its preposition together.\n\nExamples: afraid of spiders, interested in music, good at maths, proud of my team, married to a teacher.",
      },
      {
        id: "prepositions-03",
        title: "Verbs and Prepositions: Talk about",
        videoId: "QIL8tYz-tno",
        notes:
          "Use talk about for the topic and talk to (or talk with) for the person.\n\nExamples: We talked about the exam. I talked to my teacher. She is talking with her friends.",
      },
      {
        id: "prepositions-04",
        title: "Verbs and Prepositions: Ask about",
        videoId: "SLvkYLgblQ4",
        notes:
          "Use ask about for the topic, ask for for the thing you want, and no preposition when you ask a person directly.\n\nExamples: I asked about the price. He asked for help. She asked him a question.",
      },
      {
        id: "prepositions-05",
        title: "Prepositional Phrases",
        videoId: "twZ_imPO4KQ",
        notes:
          "A prepositional phrase is a preposition with its object (and any words that describe the object). It works as an adjective or an adverb.\n\nExamples: the book on the table (which book?). She arrived in the morning (when?). He lives near the station (where?).",
      },
      {
        id: "prepositions-06",
        title: "Crime and Prepositions",
        videoId: "3NNYn9qCuEk",
        notes:
          "Words about crime take fixed prepositions: arrested for, charged with, accused of, guilty of, convicted of, sentenced to.\n\nExamples: He was arrested for theft. She was charged with fraud. They were accused of lying. He was sentenced to two years.",
      },
    ],
  },
  {
    id: "modal-verbs",
    title: "Modal Verbs",
    lessons: [
      {
        id: "modal-verbs-01",
        title: "Modals for Asking Permission",
        videoId: "rwoc_Mj0vhg",
        notes:
          "Can, could and may are used to ask permission. Can is informal, could is more polite, and may is the most formal. Use the base verb after them.\n\nExamples: Can I sit here? Could I borrow your pen? May I come in?",
      },
      {
        id: "modal-verbs-02",
        title: "May, Might, and Must",
        videoId: "GsYDM1seWHc",
        notes:
          "May and might show possibility, with might a little weaker. Must shows strong certainty or an obligation. Use can't for something you are sure is not true, and mustn't for something forbidden.\n\nExamples: It may rain later. He might be late. She must be tired. You mustn't park here.",
      },
      {
        id: "modal-verbs-03",
        title: "Could Have, Would Have",
        videoId: "JVrZ82uv4LM",
        notes:
          "Could have + past participle talks about a past possibility that did not happen. Would have + past participle says what you would have done in a different past situation.\n\nExamples: I could have gone, but I was busy. I would have called you if I had known.",
      },
      {
        id: "modal-verbs-04",
        title: "Modal Verbs: Phone Calls",
        videoId: "e1XQSVJxVY8",
        notes:
          "On the phone, polite modals and set phrases help you sound clear and respectful.\n\nExamples: Could I speak to Ms Rahman, please? Would you mind holding? Can I take a message? I'll put you through.",
      },
    ],
  },
  {
    id: "phrasal-verbs",
    title: "Phrasal Verbs",
    lessons: [
      {
        id: "phrasal-verbs-01",
        title: "Phrasal Verbs (endings are important)",
        videoId: "8yBneoSGEjM",
        notes:
          "A phrasal verb is a verb plus a small word (a particle) such as up, off or out. The particle changes the meaning, so the ending matters. With some phrasal verbs the object can go in the middle, and a pronoun must go in the middle.\n\nExamples: give up (stop), give in (surrender). turn off the light / turn the light off / turn it off.",
      },
      {
        id: "phrasal-verbs-02",
        title: "Three-Part Phrasal Verbs",
        videoId: "VZIxiuES0W4",
        notes:
          "Three-part phrasal verbs have a verb, an adverb and a preposition. They are usually not separated, so the object always comes at the end.\n\nExamples: I'm looking forward to the trip. We ran out of milk. She gets along with everyone. I can't put up with the noise.",
      },
      {
        id: "phrasal-verbs-03",
        title: "Phrasal Verbs with ‘Along’",
        videoId: "HAo4ViiRWSg",
        notes:
          "Phrasal verbs with along often talk about getting on with someone or going together.\n\nExamples: get along with (have a good relationship). go along with (agree). come along (join us). play along (pretend to agree).",
      },
      {
        id: "phrasal-verbs-04",
        title: "Phrasal Verbs with Fall",
        videoId: "G33IfoEe-No",
        notes:
          "Phrasal verbs with fall have many different meanings.\n\nExamples: fall apart (break). fall behind (not keep up). fall for (be tricked, or fall in love). fall through (a plan fails). fall out (argue).",
      },
    ],
  },
  {
    id: "conditionals",
    title: "Conditionals",
    lessons: [
      {
        id: "conditionals-01",
        title: "First Conditional",
        videoId: "rdUI0TKV77U",
        notes:
          "The first conditional talks about a real or likely future situation. Use if + present simple, then will + base verb.\n\nExamples: If it rains, we will stay home. If you study, you will pass.",
      },
      {
        id: "conditionals-02",
        title: "Second Conditional: Progressive Form",
        videoId: "fLTHv877I0s",
        notes:
          "The second conditional talks about an unreal or unlikely situation now. Use if + past simple, then would + base verb. The progressive form uses were + verb-ing for something that would be in progress. After if, were is used for all subjects in careful speech.\n\nExamples: If I were living in London, I would be using the Tube every day. If I had more time, I would learn Spanish.",
      },
      {
        id: "conditionals-03",
        title: "Third Conditional",
        videoId: "26D55i3Ypzc",
        notes:
          "The third conditional talks about an unreal situation in the past, which cannot change now. Use if + past perfect, then would have + past participle.\n\nExamples: If I had studied, I would have passed. If she had left earlier, she wouldn't have missed the bus.",
      },
      {
        id: "conditionals-04",
        title: "Mixed Conditional",
        videoId: "WPDvXP_8wf8",
        notes:
          "A mixed conditional joins a past condition with a present result, or the other way round. A common form is if + past perfect, then would + base verb.\n\nExamples: If I had taken that job, I would be rich now. If I were taller, I would have joined the team.",
      },
      {
        id: "conditionals-05",
        title: "Conditionals (Without ‘If’)",
        videoId: "mVzvgI6UfM0",
        notes:
          "You can make a conditional without if by turning the first verb around (inversion). This sounds formal. Other words that replace if include unless, as long as and provided that.\n\nExamples: Had I known, I would have come. (If I had known...) Should you need help, call me. Unless you hurry, you will be late.",
      },
      {
        id: "conditionals-06",
        title: "I Wouldn’t… If I Were You",
        videoId: "DQ0EvkXAgxo",
        notes:
          "To give advice, use the second conditional with if I were you. The advice can come before or after the if clause.\n\nExamples: If I were you, I wouldn't buy it. I wouldn't do that if I were you. If I were you, I would call her.",
      },
    ],
  },
  {
    id: "pronouns",
    title: "Pronouns",
    lessons: [
      {
        id: "pronouns-01",
        title: "Pronouns: I and Me",
        videoId: "cxhHBpBiTyg",
        notes:
          "I is a subject pronoun and me is an object pronoun. Use I before a verb and me after a verb or preposition. To check, take out the other person and see which one sounds right.\n\nExamples: My friend and I went home. He gave it to my friend and me. Between you and me, it was hard.",
      },
      {
        id: "pronouns-02",
        title: "Pronouns and Gender",
        videoId: "8Vd5uNiVVpM",
        notes:
          "Pronouns replace nouns. He and she are used for a person's gender. They can also be used for one person when their gender is not known, or when they ask to be called they. It is respectful to use the pronouns a person chooses.\n\nExamples: Someone left their bag here. Alex said they would arrive at six.",
      },
      {
        id: "pronouns-03",
        title: "Possessive Pronouns",
        videoId: "k3Ld9Kv2Quw",
        notes:
          "Possessive pronouns (mine, yours, his, hers, ours, theirs) show who owns something and stand in for a possessive adjective + noun. They never take an apostrophe.\n\nExamples: This book is mine. (my book) Is that pen yours? The house is theirs.",
      },
      {
        id: "pronouns-04",
        title: "Spacecraft, Pronouns, and Grammar",
        videoId: "oQPr5ASnKxs",
        notes:
          "A pronoun takes the place of a noun so that you do not repeat it. It must match the noun in number: it for one thing, they for more than one.\n\nExamples: The spacecraft landed. It was safe. The astronauts landed. They were safe.",
      },
    ],
  },
];

const questions = (title: string) => [
  `Explain "${title}" in your own words.`,
  "Say two example sentences that use what you learned in this lesson.",
  "Describe a situation from your day where you could use it.",
];

const description = (m: GrammarModule) =>
  `${m.title}: ${m.lessons.length} short video lessons, each with a speaking task. Videos: VOA Learning English (Everyday Grammar), learningenglish.voanews.com.`;

/** One course per module. Given to every demo team, so the demo learner sees them. */
export function grammarCourses(createdAt: string): Course[] {
  return GRAMMAR_MODULES.map((m) => ({
    id: `g-${m.id}`,
    name: `Grammar: ${m.title}`,
    description: description(m),
    createdAt,
    builtWith: "composed",
    assignedUserIds: [],
    assignedTeamIds: ["t1", "t2", "t3"],
    lessons: m.lessons.map((l) => ({
      id: l.id,
      title: l.title,
      gapExercise: GRAMMAR_GAPS[l.id],
      video: { youtubeId: l.videoId, title: l.title },
      notes: l.notes,
      topics: [{ id: `${l.id}-t1`, title: `Practise: ${l.title}`, questions: questions(l.title) }],
    })),
  }));
}
