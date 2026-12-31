import type { SkillKey } from "../types";

/*
 * Transcript template syntax (mock only):
 *   {p:word|IPA|what the user said}   → mispronounced word (red underline)
 *   {g:wrong phrase|corrected phrase} → grammar mistake (yellow highlight)
 */

export interface SpeechTopic {
  id: string;
  topic: string;
  description: string;
  /** keywords for the placeholder photo (see components/topic-image.tsx) */
  image: string;
  questions: string[];
  answers: string[];
  category: "fluency" | "grammar" | "vocabulary" | "pronunciation" | "coherence" | "idioms";
}

export interface SpeechCategoryInfo {
  id: "fluency" | "grammar" | "vocabulary" | "pronunciation" | "coherence" | "idioms";
  label: string;
  description: string;
}

export const SPEECH_CATEGORIES: SpeechCategoryInfo[] = [
  {
    id: "fluency",
    label: "Fluency",
    description: "Build smooth, confident speech with fewer pauses and natural pace.",
  },
  {
    id: "grammar",
    label: "Grammar",
    description: "Practise accurate tenses, conditionals, modals and sentence structures.",
  },
  {
    id: "vocabulary",
    label: "Vocabulary",
    description: "Expand your word range with descriptive, precise language.",
  },
  {
    id: "pronunciation",
    label: "Pronunciation",
    description: "Master difficult sounds, word stress, sentence rhythm and intonation.",
  },
];

export const SPEECH_TOPICS: SpeechTopic[] = [
  // GRAMMAR
  {
    id: "grammar-tenses",
    topic: "Tenses",
    description: "Use present, past, future and perfect tenses correctly.",
    image: "clock,sun",
    category: "grammar",
    questions: [
      "Describe your life: what you usually do now, what you are doing these days, and what you have done in the last few years.",
      "Tell a story about an unexpected day. Say what happened, what was happening at that moment and what had happened before it.",
      "Talk about your future: your plans, your predictions, and what you will have achieved in five years.",
    ],
    answers: [
      "I usually work during the day. These days I am learning new skills, and I have improved a lot in the last few years.",
      "I was walking home when it started to rain. I had left my umbrella at work, so I got completely wet.",
      "I am going to take a course next year. I think it will help me, and in five years I will have built my own product.",
    ],
  },
  {
    id: "grammar-conditionals",
    topic: "Conditionals",
    description: "Talk about real, imagined and past situations with if.",
    image: "target,split",
    category: "grammar",
    questions: [
      "Explain what happens when you do not sleep enough, and what you will do if you get a free day this week.",
      "Describe what you would do if you could run your country for one year.",
      "Talk about a past decision. Say how things would have been different if you had chosen another way.",
    ],
    answers: [
      "If I don't sleep enough, I feel tired. If I get a free day this week, I will visit my friends.",
      "If I ran my country, I would improve schools. I would also make public transport safer.",
      "If I had chosen a different subject, I would have met different people. I might not have learned programming.",
    ],
  },
  {
    id: "grammar-modals",
    topic: "Modal verbs",
    description: "Give advice, make guesses and talk about ability.",
    image: "key,lock",
    category: "grammar",
    questions: [
      "Give advice to a new student about what they should, must and must not do.",
      "A friend has not answered your calls all day. Say what might, could or must have happened.",
      "Describe what you could do as a child, what you can do now and what you would like to be able to do.",
    ],
    answers: [
      "You should plan your week. You must attend exams, and you must not copy other people's work.",
      "She might be busy. She could have lost her phone, or the battery must have died.",
      "I could climb trees as a child. Now I can cook, and I would like to be able to swim.",
    ],
  },
  {
    id: "grammar-passive-voice",
    topic: "Passive voice",
    description: "Focus on the action instead of the person doing it.",
    image: "factory,gear",
    category: "grammar",
    questions: [
      "Explain how your favourite food is made, focusing on the steps rather than the person.",
      "Describe the history of a famous building or place in your country.",
      "Report what has been changed, what is being built and what will be improved in your area.",
    ],
    answers: [
      "First the rice is washed. Then the meat is mixed with spices, and everything is cooked slowly.",
      "The fort was built hundreds of years ago. It has been repaired several times and is visited by many people.",
      "The main road has been widened. A new school is being built, and the drains will be improved next year.",
    ],
  },
  {
    id: "grammar-reported-speech",
    topic: "Reported speech",
    description: "Tell others what someone said, asked or advised.",
    image: "message,circle",
    category: "grammar",
    questions: [
      "Report a conversation you had with a teacher or manager, including what they asked you.",
      "Tell what a friend said about their plans and what you replied.",
      "Describe the advice, requests and warnings your parents gave you as a child.",
    ],
    answers: [
      "My manager asked me if I had finished the task. I told her that I would send it that evening.",
      "My friend said that he was going to move abroad. I replied that I would miss him.",
      "My mother told me to study regularly. She warned me not to talk to strangers.",
    ],
  },
  {
    id: "grammar-articles-quantifiers",
    topic: "Articles and quantifiers",
    description: "Use a, an, the, some, any, much and many.",
    image: "globe,location",
    category: "grammar",
    questions: [
      "Describe a room in your home and the things in it.",
      "Explain what you need to buy to cook for five guests, and how much of each thing.",
      "Describe a street you know well: its shops, buildings and people.",
    ],
    answers: [
      "My room has a bed, a desk and an old lamp. There are some books on the desk.",
      "I need two kilos of rice, a lot of vegetables and a little oil. I don't need much salt.",
      "The street near my home has a bakery and a few small shops. The people there are very friendly.",
    ],
  },
  {
    id: "grammar-prepositions",
    topic: "Prepositions",
    description: "Use in, on, at and prepositions after adjectives.",
    image: "map,pin",
    category: "grammar",
    questions: [
      "Give directions from your home to your favourite place.",
      "Describe your week, with the days and times of your main activities.",
      "Talk about things you are good at, interested in, worried about and responsible for.",
    ],
    answers: [
      "Walk to the end of the road and turn left at the bank. The park is next to the school.",
      "I work from Sunday to Thursday. I start at nine in the morning and relax on Friday.",
      "I am good at drawing and interested in design. I am worried about exams and responsible for my room.",
    ],
  },
  {
    id: "grammar-comparison",
    topic: "Degrees of comparison",
    description: "Compare things with comparatives and superlatives.",
    image: "scale,chart",
    category: "grammar",
    questions: [
      "Compare life in a village with life in a city.",
      "Compare three phones, apps or gadgets and say which is the best.",
      "Describe how you are different now from five years ago.",
    ],
    answers: [
      "A village is quieter than a city. However, a city offers more jobs and better hospitals.",
      "The first phone is cheaper than the second. The third has the best camera of all.",
      "I am more confident than I was before. I am also busier, but I am happier.",
    ],
  },
  {
    id: "grammar-relative-clauses",
    topic: "Relative clauses",
    description: "Join ideas with who, which, where and whose.",
    image: "message,link",
    category: "grammar",
    questions: [
      "Describe a person who has helped you and the things that person did.",
      "Describe a place where you feel relaxed and what makes it special.",
      "Talk about a book or film whose story you still remember.",
    ],
    answers: [
      "My teacher, who was very patient, helped me a lot. She gave me advice that I still follow.",
      "The rooftop where I sit in the evening is very calm. It has plants which make it feel fresh.",
      "I remember a film whose hero was a young boy. It is a story that teaches courage.",
    ],
  },
  {
    id: "grammar-gerunds-infinitives",
    topic: "Gerunds and infinitives",
    description: "Know when to use the -ing form or to plus a verb.",
    image: "list,bullet",
    category: "grammar",
    questions: [
      "Talk about activities you enjoy, avoid and cannot stand.",
      "Describe what you want, hope and have decided to do this year.",
      "Explain a habit you stopped and one you are trying to build.",
    ],
    answers: [
      "I enjoy reading and avoid staying up late. I can't stand waiting in traffic.",
      "I want to get a job and hope to travel. I have decided to practise English daily.",
      "I stopped using my phone in bed. Now I am trying to start exercising every morning.",
    ],
  },
  {
    id: "grammar-agreement",
    topic: "Subject-verb agreement",
    description: "Match the verb correctly with its subject.",
    image: "team,check",
    category: "grammar",
    questions: [
      "Describe your family and what each member does every day.",
      "Explain how your university or office works: what everyone, each team and the manager does.",
      "Describe the good and bad sides of your city using phrases like 'one of', 'a number of' and 'neither'.",
    ],
    answers: [
      "My father works at a bank and my mother teaches. Each of us has a different routine.",
      "Everyone starts at nine. Each team has its own tasks, and the manager checks the progress.",
      "One of the good things is the food. A number of roads are crowded, and neither of the parks is large.",
    ],
  },
  {
    id: "grammar-questions",
    topic: "Question forms",
    description: "Ask direct, polite and tag questions correctly.",
    image: "question,chat",
    category: "grammar",
    questions: [
      "You are interviewing a famous person. Ask at least six different questions and explain why you chose them.",
      "You are renting a new flat. Ask the owner everything you need to know, using direct and polite indirect questions.",
      "A friend has just returned from a trip. Ask about it, using question tags and follow-up questions.",
    ],
    answers: [
      "When did you start your career? What has been your biggest challenge? I ask because people learn from struggles.",
      "How much is the rent? Could you tell me whether the bills are included?",
      "You had a great time, didn't you? What did you like most?",
    ],
  },

  // VOCABULARY
  {
    id: "vocab-food-cooking",
    topic: "Food and cooking",
    description: "Describe meals, ingredients, cooking methods and flavours in detail.",
    image: "cooking,food",
    category: "vocabulary",
    questions: [
      "Describe your favourite meal in detail: ingredients, how it is cooked, its taste and smell, and why it matters to you?",
      "Explain how to cook a traditional dish from your culture — what techniques, textures, and flavours are involved?",
      "Compare eating at home versus eating out — what are the pros and cons of each?",
    ],
    answers: [
      "My favourite is pho — rice noodles in aromatic beef broth with star anise, cinnamon, ginger. The broth simmers for hours. It's fragrant, comforting, reminds me of home.",
      "To make biryani, you marinate meat in yogurt and spices, parboil rice with saffron, layer them, and steam. The result is fluffy, fragrant, rich and slightly spicy.",
      "Home cooking is cheaper, healthier, and lets you control ingredients. Restaurants offer variety, atmosphere, and convenience. I prefer cooking — it's creative and rewarding.",
    ],
  },
  {
    id: "vocab-travel-transport",
    topic: "Travel and transport",
    description: "Talk about journeys, transport types, travel planning and experiences.",
    image: "map,compass",
    category: "vocabulary",
    questions: [
      "Describe your ideal holiday destination — what are the landscape, climate, activities, and culture like?",
      "How do you plan a trip from start to finish?",
      "Compare different modes of long-distance travel: plane, train, bus, car — which do you prefer?",
    ],
    answers: [
      "I'd choose a coastal town in Portugal — rugged cliffs, mild weather, fresh seafood, whitewashed houses, friendly locals. Perfect for hiking, swimming, and relaxing.",
      "I research destinations, compare flight prices, book accommodation near transport, create a daily itinerary with backup plans, set a budget, and pack light.",
      "Planes are fastest but expensive. Trains are scenic and comfortable. Buses are cheap but slow. Cars give freedom. I prefer trains — relaxed, productive, lower carbon footprint.",
    ],
  },
  {
    id: "vocab-work-careers",
    topic: "Work and careers",
    description: "Discuss jobs, career paths, workplace skills and professional development.",
    image: "briefcase,office",
    category: "vocabulary",
    questions: [
      "What is your dream job in detail, and why does it match your values and strengths?",
      "How would you prepare for a career change?",
      "Compare working for a large corporation versus a startup — which suits you better?",
    ],
    answers: [
      "I want to be a UX researcher at a tech-for-good company. I'd study user behaviour, run usability tests, collaborate with designers, and make products more accessible.",
      "I'd identify transferable skills, take online courses for gaps, reach out to contacts in the new field, tailor my CV, practise behavioural questions, and set a 6-month timeline.",
      "Corporations offer stability, structure, and benefits. Startups offer speed, ownership, and steep learning. I prefer startups now — I want impact and fast growth.",
    ],
  },
  {
    id: "vocab-health-fitness",
    topic: "Health and fitness",
    description: "Talk about exercise, nutrition, wellbeing, habits and medical topics.",
    image: "heart,activity",
    category: "vocabulary",
    questions: [
      "What is your typical week of exercise and meals like?",
      "How do you manage stress and maintain mental wellbeing?",
      "Compare high-intensity training versus moderate daily activity — which is better?",
    ],
    answers: [
      "I do strength training three times a week, run 5km twice a week, and stretch daily. I meal-prep on Sundays — protein, veg, complex carbs. I track macros in an app.",
      "I meditate for 10 minutes each morning, journal before bed, set work boundaries at 6 PM, and meet friends weekly. Therapy monthly helps me process challenges.",
      "HIIT is time-efficient but higher injury risk and hard to sustain. Daily moderate activity builds consistency and longevity. I combine both — three HIIT, four walks weekly.",
    ],
  },
  {
    id: "vocab-technology",
    topic: "Technology",
    description: "Discuss devices, apps, AI, digital trends and tech impact on daily life.",
    image: "smartphone,code",
    category: "vocabulary",
    questions: [
      "What piece of technology could you not live without, and why?",
      "How is AI affecting your field or studies?",
      "Compare smartphones from 10 years ago versus today — how have usage patterns shifted?",
    ],
    answers: [
      "My noise-cancelling headphones — they block commute noise, let me focus in cafés, and improve call quality. I use them 6+ hours daily. They transformed my productivity.",
      "In software, AI writes boilerplate, suggests fixes, and explains code. I use Copilot daily. It speeds up coding but requires careful review. We need prompt engineering skills.",
      "Old phones had physical keyboards, 3MP cameras, 4-hour battery. Today: face ID, 48MP, all-day battery, millions of apps. We now live on phones — banking, health, social.",
    ],
  },
  {
    id: "vocab-education",
    topic: "Education",
    description: "Talk about learning methods, academic life, skills acquisition and teaching.",
    image: "book,graduation",
    category: "vocabulary",
    questions: [
      "What is the most effective learning method you have used?",
      "What are the differences between self-study and formal education?",
      "Who is a teacher or mentor who influenced you?",
    ],
    answers: [
      "Spaced repetition with Anki — I review flashcards at increasing intervals. It moves knowledge to long-term memory. I used it for vocabulary and passed my language exam.",
      "Self-study is flexible, cheap, self-paced. Formal education gives structure, expert feedback, recognised credentials, peer network. I value both — formal for foundations, self-study for depth.",
      "My professor used Socratic questioning — never gave answers, only asked 'why?' and 'what if?'. It built critical thinking. I now use this approach when mentoring juniors.",
    ],
  },
  {
    id: "vocab-home-family",
    topic: "Home and family",
    description: "Describe living spaces, family dynamics, traditions and domestic life.",
    image: "home,family",
    category: "vocabulary",
    questions: [
      "What is your ideal home in detail?",
      "What family tradition is important to you, and why?",
      "Compare living alone versus living with family or flatmates — what do you prefer now?",
    ],
    answers: [
      "A ground-floor flat with a small garden, open-plan kitchen-living area, two bedrooms, neutral colours with plants, near a park and train. Space for hosting and quiet work.",
      "Every Sunday, we cook a big lunch together — three generations. Recipes passed down, stories shared, phones away. It connects us to our roots and each other.",
      "Living alone gives freedom and quiet but costs more and can be lonely. Sharing splits costs, gives company, but needs compromise. I prefer flatmates — balance of both.",
    ],
  },
  {
    id: "vocab-environment",
    topic: "Environment",
    description: "Discuss climate, sustainability, pollution, conservation and green living.",
    image: "leaf,earth",
    category: "vocabulary",
    questions: [
      "What is an environmental issue affecting your local area?",
      "How have you made your lifestyle more sustainable?",
      "Compare individual action versus systemic change for environmental impact — which drives more change?",
    ],
    answers: [
      "Air pollution from traffic and industry. Causes smog, respiratory issues. City added low-emission zones, more bikes lanes. I walk more, avoid busy roads, use air purifier at home.",
      "I use reusable containers, buy second-hand clothes, switched to green energy, cycle to work, eat less meat, joined a community garden. Small changes add up over time.",
      "Individual action builds awareness but systemic change scales impact. Policy shifts entire industries. Both needed — I vote green, support regulations, and live sustainably.",
    ],
  },

  // PRONUNCIATION
  {
    id: "pron-ed-endings",
    topic: "Past-tense -ed endings",
    description: "Master the three pronunciations of -ed: /t/, /d/, /ɪd/ in verbs.",
    image: "volume,sound",
    category: "pronunciation",
    questions: [
      "Tell me what you did yesterday, from morning to night, using as many past-tense verbs as you can?",
      "Describe a recent project or task you completed — which -ed sound did the regular past verbs have?",
      "Recount a story from your childhood using past tense — what verbs did you use?",
    ],
    answers: [
      "I woke up, brushed my teeth, walked to work, finished a report, attended a meeting, cooked dinner, watched a show, and relaxed. All clear -ed sounds.",
      "I planned the project, designed the layout, developed the features, tested the code, fixed bugs, deployed the app, and documented everything. Practised all three sounds.",
      "I needed help, wanted a bike, waited for my birthday, received it, rode it daily, loved the freedom, crashed once, but continued riding. Mixed endings throughout.",
    ],
  },
  {
    id: "pron-plural-s",
    topic: "Plural -s endings",
    description: "Practise /s/, /z/, /ɪz/ endings on nouns and third-person verbs.",
    image: "users,group",
    category: "pronunciation",
    questions: [
      "Describe your family members and their jobs — use at least 10 plural nouns and third-person verbs?",
      "List and describe items in your home by category (furniture, electronics, books) — how do you pronounce the plurals?",
      "Explain the rules of a sport or game you know — what third-person verbs do you use for players, teams, or referees?",
    ],
    answers: [
      "My parents work as teachers. My sisters study medicine. My brothers play football. My grandparents live nearby. Everyone helps each other. Clear /z/ and /s/.",
      "I have chairs, tables, lamps, phones, laptops, books, boxes, glasses, dishes, watches. Categories: /s/ — books, lamps; /z/ — chairs, phones; /ɪz/ — boxes, glasses.",
      "A player kicks, passes, scores. The referee whistles, judges, decides. Teams compete, defend, attack. Fans cheer, clap, shout. All third-person /s/ sounds clear.",
    ],
  },
  {
    id: "pron-word-stress",
    topic: "Word stress in everyday words",
    description: "Identify and produce correct syllable stress in common vocabulary.",
    image: "music,note",
    category: "pronunciation",
    questions: [
      "Describe your daily routine using at least 15 multi-syllable words?",
      "Explain your job or studies using technical or academic vocabulary — what tricky stress patterns do they have?",
      "List 20 words related to your hobbies, including noun-verb pairs?",
    ],
    answers: [
      "I WAKE up at SEVEN, EXERcise for THIRty minutes, PREpare BREAKfast, COMmute by TRAIN, WORK until FIVE, RELAX in the EVening. Stress on content words.",
      "I'm a deVELoper. I write CODing, deBUG errors, reVIEW pull requests, dePLOY features. Stress: deVELop, CODing, deBUG, reVIEW, dePLOY — first or second syllable.",
      "REcord (noun) vs reCORD (verb). PREsent (noun) vs preSENT (verb). OBject vs obJECT. CONtent vs conTENT. PerMIT vs PERmit. Stress shifts with part of speech.",
    ],
  },
  {
    id: "pron-sentence-stress",
    topic: "Sentence stress and rhythm",
    description: "Use English rhythm: stress content words, reduce function words, natural flow.",
    image: "waveform,music",
    category: "pronunciation",
    questions: [
      "Tell a short story about a surprising event — how do you use natural English rhythm?",
      "Explain how to make your favourite drink — what imperative verbs and sentence stress do you use?",
      "Give your opinion on a topic you care about — how do you use contrastive stress to emphasise points?",
    ],
    answers: [
      "I was WALKing HOME when SUDDENly a DOG JUMPED out. I FROZE. It WAGGED its TAIL. I LAUGHED, PET it, and WENT on my WAY. Rhythm on content words.",
      "BOIL water. ADD tea. STEEP three minutes. REMOVE bag. ADD milk. STIR. SERVE hot. Each imperative stressed. Function words reduced. Clear instructional rhythm.",
      "I don't aGREE. It's NOT exPENsive. That's imPORTant. The PROblem is COMmunication. We NEED to LISTEN. Contrastive stress highlights the core message.",
    ],
  },
  {
    id: "pron-difficult-sounds",
    topic: "Difficult sounds (th, r, v/w)",
    description: "Practise /θ/, /ð/, /r/, /v/, /w/ — common challenges for many learners.",
    image: "mouth,speech",
    category: "pronunciation",
    questions: [
      "Describe the weather through the four seasons using words with th, r, and v/w?",
      "Talk about your family relationships using words with th, r, and v/w?",
      "Explain a problem you solved recently — can you include th/r/v/w words?",
    ],
    answers: [
      "Winter brings cold weather from the north. Spring thaws the ground. Summer has very warm waves of heat. Autumn winds blow through the trees. All th/r/v/w clear.",
      "My mother and father visit together whenever possible. My brother worries about everything. My sister is wonderful. We visit each other forever. Clear th, r, v/w.",
      "I thought through the problem thoroughly. Various solutions were verified. The reward was worth the effort. However, whatever works is good. All sounds distinct.",
    ],
  },
  {
    id: "pron-numbers-dates",
    topic: "Numbers, dates and times",
    description: "Pronounce numbers, fractions, decimals, dates, times and measurements clearly.",
    image: "calendar,clock",
    category: "pronunciation",
    questions: [
      "Describe your typical week with specific times and dates?",
      "Explain a budget or financial plan using prices, percentages, fractions, and large numbers?",
      "Tell me about a historical event or personal milestone — what are the exact dates, years, and times?",
    ],
    answers: [
      "I wake at six thirty AM, breakfast at seven fifteen, work from nine to five thirty, gym at six PM, dinner at seven forty-five, bed by ten thirty. All times clear.",
      "My budget: rent one thousand two hundred, food three hundred fifty, transport forty-five, savings twenty percent. Three point five percent interest. All numbers precise.",
      "I graduated on the twenty-first of June, twenty nineteen, at two PM. My birthday is the third of March. We met on the twelfth of December. Dates and years clear.",
    ],
  },
  {
    id: "pron-question-intonation",
    topic: "Asking questions with rising intonation",
    description: "Use rising intonation for yes/no questions, falling for wh-questions, and question tags.",
    image: "question,mark",
    category: "pronunciation",
    questions: [
      "Role-play a conversation where you ask 5 yes/no questions and 5 wh-questions — how do you use intonation?",
      "Interview a friend about their weekend plans using various question types and tags?",
      "Practise polite requests using rising intonation?",
    ],
    answers: [
      "Did you SLEEP well? What TIME did you WAKE? Are you HUNGRY? What will you EAT? Can you COOK? Where did you LEARN? Is it EASY? How LONG does it TAKE?",
      "Are you FREE Saturday? What are you DOING? Will you GO out? Who are you MEETing? You're coming, AREN'T you? It'll be FUN, WON'T it? Tags with rising/falling.",
      "Could you HELP me? Would you MIND opening the window? Do you KNOW where the station IS? May I ASK a question? Can you TELL me the TIME? All with rising tone.",
    ],
  },

  // FLUENCY
  {
    id: "fluency-no-stopping",
    topic: "Talk without stopping",
    description: "Build stamina for continuous speech using fillers, self-correction and simple language.",
    image: "play,circle",
    category: "fluency",
    questions: [
      "Talk about a day in your life that you enjoyed?",
      "Describe your morning routine from waking up to leaving the house — how do you keep going?",
      "Explain how to get from your home to your workplace or school — what connectors do you use?",
    ],
    answers: [
      "Last Saturday was perfect — I woke up late, had a big breakfast, went to the park with friends, played football, had a picnic, watched the sunset, didn't want it to end.",
      "Well, I wake up, brush my teeth, make coffee, check messages, get dressed, pack my bag, eat toast, leave the house, walk to the station, take the train. Non-stop flow.",
      "First I walk out the door, then turn left, walk two blocks, cross the street, enter the station, buy a ticket, wait for the train, ride three stops, exit, walk five minutes.",
    ],
  },
  {
    id: "fluency-daily-routine",
    topic: "Describe your daily routine",
    description: "Practise sequencing, time markers and habitual language for smooth description.",
    image: "calendar,sun",
    category: "fluency",
    questions: [
      "Describe your typical weekday from morning to night?",
      "Compare your weekday routine with your weekend routine?",
      "Tell me about a day when your routine was completely different?",
    ],
    answers: [
      "First I wake at 6:30, then I exercise, after that I shower and eat breakfast, later I commute, then work until 5, finally I relax, cook dinner, and sleep by 10.",
      "Weekdays are structured — work, gym, sleep. Weekends however are flexible — I sleep late, meet friends, do hobbies. Whereas weekdays are fixed, weekends flow freely.",
      "Last Monday my car broke down. I had to take the bus, which took longer. I arrived late, rearranged meetings, worked late, got home exhausted. Completely different day.",
    ],
  },
  {
    id: "fluency-life-story",
    topic: "Tell a story from your life",
    description: "Narrate a personal experience with beginning, middle, end and emotional colour.",
    image: "book,feather",
    category: "fluency",
    questions: [
      "Tell a story from your life that taught you something important?",
      "Describe a time you overcame a challenge?",
      "Recount a funny or embarrassing moment?",
    ],
    answers: [
      "I was new at work, afraid to speak up. In a meeting, I stayed quiet. Later, my idea would have solved the problem. I learned: silence helps no one. Now I always contribute.",
      "I wanted to run a marathon. I started with 1km, increased weekly, dealt with injuries, doubted myself, kept going. Race day — I finished. The lesson: consistency beats talent.",
      "I wore two different shoes to a job interview. Didn't notice until lunch. My interviewer smiled, said nothing. I laughed, said 'I'm full of surprises'. Got the job anyway.",
    ],
  },
  {
    id: "fluency-explain-process",
    topic: "Explain how to do something",
    description: "Give clear step-by-step instructions with sequencing language and natural flow.",
    image: "list,steps",
    category: "fluency",
    questions: [
      "Explain how to cook your favourite dish from start to finish?",
      "Teach me how to use an app or tool you know well?",
      "Describe how to plan a trip abroad?",
    ],
    answers: [
      "First, chop onions and garlic. Next, fry them until golden. Then add spices, stir. After that, add tomatoes, simmer. Finally, add protein, cook through. Serve with rice. Smooth flow.",
      "Open the app, tap the plus icon, select 'new project', name it, choose a template, add team members, set deadlines. Don't forget to save. Make sure notifications are on. Done.",
      "First, pick dates and destination. Next, check visa requirements — if needed, apply early. Then book flights and hotels. After that, plan daily activities. Finally, pack and go.",
    ],
  },
  {
    id: "fluency-describe-person",
    topic: "Describe a person you admire",
    description: "Speak fluently about someone's qualities, achievements and impact on you.",
    image: "user,star",
    category: "fluency",
    questions: [
      "Describe a person you admire — a family member, teacher, or public figure?",
      "Tell me about someone who changed your life?",
      "Compare two people you admire for different reasons?",
    ],
    answers: [
      "My grandmother — she raised five children alone, worked two jobs, never complained. She taught me resilience. Her strength, kindness, patience. I try to be like her every day.",
      "My high school teacher saw potential I didn't see. She pushed me to apply for university, helped with essays, believed in me. I got in. Her faith changed my trajectory completely.",
      "My mother — practical, hardworking, sacrificing. My mentor — visionary, encouraging, challenging. Mother gave me roots. Mentor gave me wings. Both shaped who I am today.",
    ],
  },
  {
    id: "fluency-hometown",
    topic: "Talk about your hometown",
    description: "Describe places, memories, changes and feelings about your hometown fluently.",
    image: "city,map",
    category: "fluency",
    questions: [
      "Talk about your hometown as if giving a tour to a visitor?",
      "Describe how your hometown has changed since you were a child?",
      "Tell me about your favourite place in your hometown?",
    ],
    answers: [
      "Start at the old market — narrow lanes, spice smells, colourful fabrics. Walk to the river — fishermen at dawn. Visit the hilltop temple — sunset views. End at my favourite café — best tea.",
      "It used to be quiet, green, everyone knew everyone. Now it's busy, concrete, traffic, malls. The river is polluted. But the community spirit remains — festivals still bring everyone together.",
      "The lake at sunset. I went there after school, skipped stones, talked with friends, dreamed about the future. The water, the light, the peace. It shaped who I became. Still my sanctuary.",
    ],
  },
  {
    id: "fluency-future-plans",
    topic: "Your plans for the future",
    description: "Speak fluently about goals, aspirations and the steps to achieve them.",
    image: "target,arrow",
    category: "fluency",
    questions: [
      "Talk about where you see yourself in five years?",
      "Describe a big dream you have — travel, study, business, creative project?",
      "Compare your current path with an alternative path you considered?",
    ],
    answers: [
      "In five years, I'll be a senior developer leading a team. I'm learning system design now, mentoring juniors, taking on harder projects. Obstacles: burnout, tech changes. I'll manage both.",
      "I want to write a novel. I've outlined the plot, written three chapters, join a writers' group monthly. Next: finish draft, edit, query agents. It matters — stories connect us. I'll persist.",
      "I chose tech over art. Tech gives stability, impact, growth. Art gave joy, expression, uncertainty. I miss creating daily, but I code creatively now. This path fits my life better.",
    ],
  },

  // COHERENCE
  {
    id: "coherence-linking-ideas",
    topic: "Linking ideas (however, because, for example)",
    description: "Use discourse markers to connect sentences and build coherent arguments.",
    image: "link,chain",
    category: "coherence",
    questions: [
      "Give your opinion on a controversial topic — how do you structure your argument?",
      "Explain the advantages and disadvantages of social media — what transitions do you use?",
      "Describe a problem in your community and propose a solution — how do you structure your response?",
    ],
    answers: [
      "Remote work has benefits. For example, no commute saves time. However, isolation can affect mental health. Therefore, a hybrid model works best. Because balance matters.",
      "Social media connects us. Furthermore, it amplifies voices. However, it spreads misinformation. For example, false health claims. Because algorithms reward engagement, not truth.",
      "The issue is plastic waste. This is because single-use items dominate. For instance, packaging. Therefore, we need reusable systems. As a result, less waste enters oceans.",
    ],
  },
  {
    id: "coherence-opinion-reasons",
    topic: "Giving an opinion with reasons",
    description: "Structure opinions: claim, reason, example, acknowledgement of counter-view.",
    image: "lightbulb,idea",
    category: "coherence",
    questions: [
      "What is your opinion on whether university education should be free?",
      "What is your view on the ideal work week length?",
      "What is your opinion on whether children should have smartphones?",
    ],
    answers: [
      "I believe university should be free. First, education is a right, not a privilege. Second, student debt delays life milestones — buying homes, starting families. Third, society benefits from an educated workforce. Critics say taxes would rise — true, but long-term gains outweigh costs. In conclusion, free university is an investment, not an expense.",
      "I think a four-day week is ideal. Reason one: productivity stays same or improves — Microsoft Japan saw 40% boost. Reason two: wellbeing improves — less burnout, more family time. Reason three: environment benefits — fewer commutes. Opponents say coverage gaps — but staggered shifts solve this. Overall, four days works better.",
      "I believe children should wait until 14 for smartphones. Reason one: brain development — social media affects attention, self-esteem. Reason two: sleep disruption — blue light, notifications. Reason three: safety — cyberbullying, predators. Critics say social isolation — but basic phones work for contact. My view: delay smartphones, allow basic phones.",
    ],
  },
  {
    id: "coherence-comparing",
    topic: "Comparing two things",
    description: "Structure comparisons: criteria, similarities, differences, balanced conclusion.",
    image: "compare,balance",
    category: "coherence",
    questions: [
      "Compare living in a city versus the countryside?",
      "Compare two jobs you have had or know well?",
      "Compare learning a language as a child versus as an adult?",
    ],
    answers: [
      "City: expensive, convenient, diverse, polluted, many jobs. Countryside: cheap, isolated, tight-knit, clean, fewer jobs. Both have community, but different types. I prefer city — opportunities outweigh costs.",
      "Job one: corporate, structured, good pay, slow growth, clear hierarchy. Job two: startup, chaotic, lower pay, fast learning, flat structure. Both taught me valuable skills. Startup suited me better — I learn faster in chaos.",
      "Children: faster, native accent, intuitive grammar, fearless, time-rich. Adults: slower, accent likely, analytical grammar, self-conscious, time-poor. Both can reach fluency. Adults need more structure; children need immersion. Different paths, same destination.",
    ],
  },
  {
    id: "coherence-problem-solution",
    topic: "Problem and solution",
    description: "Structure: problem, causes, effects, solutions, evaluation, recommendation.",
    image: "puzzle,solution",
    category: "coherence",
    questions: [
      "Identify a problem at your workplace or school — what are your proposed solutions?",
      "Describe an environmental problem in your area — what solutions do you suggest?",
      "Talk about a personal challenge you faced — what solutions did you try?",
    ],
    answers: [
      "Problem: meetings run over, waste time. Causes: no agenda, no timekeeper, tangents. Effects: frustration, delayed work. Solution one: mandatory agendas. Solution two: 25-minute default. Agendas pros: focus. Cons: prep time. Time limits pros: discipline. Cons: may cut discussion. Recommend both.",
      "Problem: food waste in restaurants. Causes: over-preparation, cosmetic standards, large portions. Impact: methane, wasted resources. Solution one: donate surplus. Solution two: dynamic pricing. Donation pros: helps people. Cons: logistics. Pricing pros: reduces waste. Cons: customer perception. Recommend both, start with donation.",
      "Problem: procrastination on big tasks. Causes: perfectionism, overwhelm, unclear steps. Effects: stress, rushed work, guilt. Tried: pomodoro (worked), breaking tasks (worked), accountability partner (mixed). Best: break task into tiny steps, do one. Advice: start tiny, momentum follows.",
    ],
  },
  {
    id: "coherence-storytelling",
    topic: "Storytelling with a beginning, middle and end",
    description: "Narrate events with clear structure: setting, conflict, climax, resolution, reflection.",
    image: "book,open",
    category: "coherence",
    questions: [
      "Tell a complete story from your life using a clear structure?",
      "Retell a traditional story or folk tale from your culture?",
      "Describe a project or event you organised from start to finish?",
    ],
    answers: [
      "Beginning: I was 22, new job, impostor syndrome. Middle: big presentation coming up, I over-prepared, still terrified. Climax: presentation day, tech failed, I improvised, audience engaged. End: applause, manager praised adaptability. Reflection: confidence isn't knowing everything — it's handling the unknown.",
      "The Monkey King — born from stone, gains powers, challenges heaven (beginning). Rebels, causes chaos (middle). Buddha traps him under mountain (climax). Released to protect monk (resolution). Lesson: power without wisdom destroys; redemption through service (reflection).",
      "Beginning: team wanted a hackathon. Middle: no budget, sceptical management, venue issues. Climax: 48-hour event, 50 participants, 10 prototypes built. End: two projects funded, team recognised. Reflection: constraints drive creativity; belief inspires others; small bets can win big.",
    ],
  },
  {
    id: "coherence-giving-advice",
    topic: "Giving advice step by step",
    description: "Structure advice: situation, options, recommended steps, warnings, encouragement.",
    image: "compass,guide",
    category: "coherence",
    questions: [
      "How do you give advice to a friend who wants to change careers but is afraid?",
      "How do you advise someone moving abroad for the first time?",
      "How do you give advice to a new manager?",
    ],
    answers: [
      "Fear is normal — you're leaving the known. Step one: research roles, talk to people in them. Step two: identify skill gaps, take one course. Step three: build a transition fund. Risks: income dip, rejection, uncertainty. But you're capable. Many have done it. You will too.",
      "Step one: visa, documents, insurance — start early. Step two: research neighbourhoods, book temporary housing. Step three: learn survival phrases, download offline maps. Step four: join expat groups, find local meetups. Step five: save emergency contacts, know nearest embassy. Culture shock hits month three — be patient. You'll build a life there.",
      "Mindset: your job is their success, not your output. Days 1-30: hold 1:1s, ask questions, observe. Habits: weekly 1:1s, timely feedback, delegate outcomes not tasks. Pitfalls: micromanaging, avoiding conflict, doing their work. You were promoted because you're good. Now help others be good. Trust yourself.",
    ],
  },

  // IDIOMS & PHRASAL VERBS
  {
    id: "idioms-everyday-phrasal",
    topic: "Everyday phrasal verbs",
    description: "Use common phrasal verbs naturally: get up, turn on, look for, find out, give up.",
    image: "verb,action",
    category: "idioms",
    questions: [
      "Describe your typical morning using at least 8 phrasal verbs?",
      "Tell a story about a problem you had to deal with using phrasal verbs?",
      "Explain how you organise your day using phrasal verbs?",
    ],
    answers: [
      "I wake up at 7, get up slowly, turn on the kettle, put on comfortable clothes, eat up my toast, head out the door, catch up on news on the train, settle in at my desk by 9. Natural flow.",
      "A bug came up before release. I had to deal with it fast. I looked into the logs, figured out the cause, almost gave up, but worked out a fix. It sorted out in time. We ended up shipping on schedule.",
      "I plan out my week Sunday night, write down top three priorities, fit in deep work mornings, squeeze in admin afternoons, put off low-priority tasks, follow up on emails, wrap up by 6. All natural.",
    ],
  },
  {
    id: "idioms-time",
    topic: "Idioms about time",
    description: "Use time idioms: in the nick of time, once in a blue moon, around the clock, kill time, time flies.",
    image: "clock,time",
    category: "idioms",
    questions: [
      "Tell a story where timing was crucial using time idioms?",
      "How do you feel about time passing — what idioms do you use?",
      "How do you manage a busy schedule using time idioms?",
    ],
    answers: [
      "I missed my train. The next one was in an hour — I'd be late. But the delayed train arrived in the nick of time. I made the meeting just in time. Better late than never, but time was running out.",
      "My niece was a baby in the blink of an eye. Now she's graduating. Time flies. The years have flown by. I try to make time for family, but work takes over. I remind myself to take my time with what matters.",
      "Deadlines mean working against the clock. I save time by batching tasks. I kill time on commutes with podcasts. I buy time by delegating. I make up for lost time on weekends. It's a constant balance.",
    ],
  },
  {
    id: "idioms-money",
    topic: "Idioms about money",
    description:
      "Use money idioms: cost an arm and a leg, break the bank, save for a rainy day, tighten your belt, worth every penny.",
    image: "coin,wallet",
    category: "idioms",
    questions: [
      "Describe a big purchase you made or want to make using money idioms?",
      "How do you approach saving and spending using money idioms?",
      "Tell me about a financial lesson you learned using money idioms?",
    ],
    answers: [
      "My laptop cost an arm and a leg, but it's worth every penny — I use it 12 hours daily. I shopped around for weeks. Didn't break the bank because I saved. Sometimes paying more saves money long-term.",
      "I save for a rainy day — emergency fund first. I live within my means, don't splash out often. Not a penny pincher — I spend on experiences. My nest egg grows slowly. Tighten your belt when needed, enjoy when you can.",
      "I bought cheap shoes — penny wise pound foolish. They fell apart in a month. Money doesn't grow on trees, so I learned: quality costs less over time. Now I put my money where my mouth is — invest in durability.",
    ],
  },
  {
    id: "idioms-feelings",
    topic: "Idioms about feelings",
    description:
      "Express emotions with idioms: over the moon, down in the dumps, on cloud nine, butterflies in my stomach, a weight off my shoulders.",
    image: "heart,mood",
    category: "idioms",
    questions: [
      "Describe a moment of great happiness or success using feeling idioms?",
      "Talk about a time you felt anxious or nervous using feeling idioms?",
      "Tell me about a relief moment after stress using feeling idioms?",
    ],
    answers: [
      "I got the job offer — I was over the moon, on cloud nine, walking on air. Thrilled to bits. I jumped for joy when I saw the email. Pure happiness, no words needed, just idioms that fit perfectly.",
      "Before my presentation — butterflies in my stomach, on edge, cold feet. I was a nervous wreck, heart in my mouth. But once I started, the nerves vanished. The idioms capture the physical reality exactly.",
      "Submitting my thesis — a weight off my shoulders. I could breathe easy, let out a sigh of relief. It was finally off my chest. In the clear. The idioms describe the physical release perfectly.",
    ],
  },
  {
    id: "idioms-work-phrasal",
    topic: "Phrasal verbs for work",
    description:
      "Professional phrasal verbs: follow up, take on, hand over, burn out, step up, bring up, sort out, move forward.",
    image: "briefcase,arrow",
    category: "idioms",
    questions: [
      "Describe a challenging project at work using professional phrasal verbs?",
      "How do you handle workload and stress using professional phrasal verbs?",
      "What advice do you give a new colleague using professional phrasal verbs?",
    ],
    answers: [
      "I took on a legacy migration. We ran into compatibility issues. Figured out a phased approach. Sorted out data mapping. Handed over to QA. Followed up on bugs. Wrapped up in six weeks. Moved forward with confidence.",
      "I nearly burned out last year. Stepped up boundaries. Scaled back non-essentials. Delegated to the team. Caught up on sleep. Kept up with priorities. Didn't fall behind. Bounced back stronger. Balance is ongoing work.",
      "Settle in first — observe, listen. Get up to speed on tools and processes. Ask around for unwritten rules. Note down key contacts. Follow up on introductions. Speak up in meetings. Fit in the culture. Grow into the role naturally.",
    ],
  },
  {
    id: "idioms-describing-people",
    topic: "Idioms for describing people",
    description:
      "Character idioms: down to earth, high maintenance, a people person, a go-getter, a team player, a dark horse.",
    image: "users,profiles",
    category: "idioms",
    questions: [
      "Describe three colleagues or friends using character idioms?",
      "Tell me about someone who surprised you using character idioms?",
      "How do you describe your ideal team composition using character idioms?",
    ],
    answers: [
      "My manager — down to earth, approachable, never pulls rank. My teammate — a go-getter, always volunteering, drives results. My mentor — a team player, shares credit, lifts others. Three idioms, three distinct strengths.",
      "The quiet intern — a dark horse. Assumed she'd just observe. She built a tool that automated our weekly report. Hidden depths, full of surprises, under the radar until she shone. Never underestimate quiet ones.",
      "Need go-getters for momentum, team players for cohesion, deep thinkers for quality, creative sparks for innovation, steady hands for reliability. I'm a deep thinker — I pair with go-getters. Balance makes the team work.",
    ],
  },
  {
    id: "fluency-memorable-trip",
    topic: "A trip you remember",
    description: "Tell the story of a journey from start to end without long pauses.",
    image: "suitcase,road",
    category: "fluency",
    questions: [
      "Describe a trip you still remember and why it was special to you.",
      "Explain what happened from the morning to the night on the best day of that trip.",
      "Tell me what you would change if you could take the same trip again.",
    ],
    answers: [
      "Last winter I went to the sea with my family. We travelled all night by bus and watched the sunrise together.",
      "We woke up early, walked on the beach, ate fresh fish and sat by the water until it was dark.",
      "I would stay two more days and visit the small island that we missed.",
    ],
  },
  {
    id: "fluency-free-time",
    topic: "How you spend your free time",
    description: "Talk at length about your hobbies and why you enjoy them.",
    image: "guitar,garden",
    category: "fluency",
    questions: [
      "Describe the hobby you enjoy most and how you started it.",
      "Explain what a relaxing weekend looks like for you from start to finish.",
      "Tell me about a new activity you want to try and what attracts you to it.",
    ],
    answers: [
      "I love drawing. I started when my uncle gave me a box of colour pencils.",
      "I sleep a little longer, cook breakfast, meet friends in the afternoon and watch a film at night.",
      "I want to try swimming because it keeps the body strong and helps me relax.",
    ],
  },
  {
    id: "fluency-study-work",
    topic: "Your studies or work",
    description: "Speak smoothly about what you do, what is hard and what you like.",
    image: "desk,laptop",
    category: "fluency",
    questions: [
      "Describe what you study or do at work in a way a child could understand.",
      "Explain the most difficult part of your day and how you handle it.",
      "Tell me what you have learned from the people you study or work with.",
    ],
    answers: [
      "I make computer programs. They are lists of instructions that help people finish their work.",
      "The hardest part is staying focused in the afternoon, so I take a short walk.",
      "I learned to ask questions early and to share what I know.",
    ],
  },
  {
    id: "fluency-technology",
    topic: "Technology in your life",
    description: "Give connected answers about how you use technology every day.",
    image: "phone,city",
    category: "fluency",
    questions: [
      "Describe how you use your phone on a normal day.",
      "Explain how life would change for you without the internet for a week.",
      "Tell me about one piece of technology that you find really useful and why.",
    ],
    answers: [
      "I check messages in the morning, use maps on the way and watch lessons at night.",
      "I would read more, call people less and visit my friends instead.",
      "A translation app is useful because it helps me understand new words quickly.",
    ],
  },
  {
    id: "fluency-food-culture",
    topic: "Food and celebrations",
    description: "Keep talking about food, festivals and family habits.",
    image: "festival,food",
    category: "fluency",
    questions: [
      "Describe your favourite festival and what your family does on that day.",
      "Explain which dish you would cook for a guest from another country.",
      "Tell me how the food you eat now is different from the food of your childhood.",
    ],
    answers: [
      "We wake up early, wear new clothes, visit relatives and share sweets.",
      "I would cook rice with chicken because it is tasty and easy to share.",
      "As a child I ate home food every day. Now I often eat outside.",
    ],
  },
  {
    id: "pron-th-sounds",
    topic: "The two th sounds",
    description: "Practise th as in think and th as in this.",
    image: "feather,lips",
    category: "pronunciation",
    questions: [
      "Describe three things that you think about on a Thursday morning.",
      "Tell me about your mother, father or brother and the things they do together.",
      "Explain how you would thank someone who helped you through a tough month.",
    ],
    answers: [
      "I think about my three tasks, the weather and whether my brother is there.",
      "My mother and father cook together, and then they bathe the baby.",
      "I would thank them with a thoughtful note and something they like.",
    ],
  },
  {
    id: "pron-v-w-b",
    topic: "V, W and B sounds",
    description: "Keep very, west and best clearly different.",
    image: "violin,window",
    category: "pronunciation",
    questions: [
      "Describe a village or a town that you would love to visit in winter.",
      "Tell me which vegetables you buy every week and what you make with them.",
      "Explain what you would do if you won a brand new van.",
    ],
    answers: [
      "I would love to visit a village in the west with a very wide river and big blue boats.",
      "I buy beans, brinjals and various vegetables, and I make a warm vegetable bowl.",
      "I would wash the van, invite my brothers and drive away for a weekend visit.",
    ],
  },
  {
    id: "pron-r-l",
    topic: "R and L sounds",
    description: "Practise words like right and light, road and load.",
    image: "lantern,river",
    category: "pronunciation",
    questions: [
      "Describe the road you take to reach your favourite place.",
      "Tell me about a lovely restaurant and what you usually order there.",
      "Explain the rules you follow in your own room or library.",
    ],
    answers: [
      "I turn right at the traffic light and follow the long road along the lake.",
      "The restaurant is really lively. I usually order fried rice and a lemon drink.",
      "I always arrange my books, lower the lights and leave no litter around.",
    ],
  },
  {
    id: "pron-long-short-vowels",
    topic: "Long and short vowels",
    description: "Keep ship and sheep, full and fool apart.",
    image: "ship,sheep",
    category: "pronunciation",
    questions: [
      "Describe a meal you would eat on a ship in the middle of the sea.",
      "Tell me what makes you feel good when you are at school or at home.",
      "Explain how you keep your things neat when you live in a small space.",
    ],
    answers: [
      "I would eat fish and green peas and sit on a seat near the big window.",
      "A good book, a cool room and some food make me feel full and happy.",
      "I keep my shoes in a bin, my sheets in a box and I clean a bit each evening.",
    ],
  },
  {
    id: "pron-s-sh-ch",
    topic: "S, SH and CH sounds",
    description: "Say see, she and cheese without mixing them.",
    image: "shell,chess",
    category: "pronunciation",
    questions: [
      "Describe what you would choose if you went shopping for a special occasion.",
      "Tell me about a snack or sweet that children in your family cherish.",
      "Explain how you would teach a simple game such as chess to a beginner.",
    ],
    answers: [
      "I would choose a soft shirt, a pair of shoes and a cheap but nice watch.",
      "The children love chips, cheese sandwiches and fresh sweets from the shop.",
      "First I show each piece, then she watches a short match and tries it herself.",
    ],
  },
  // More grammar topics. Kept at the end, so the positions of the topics already seeded do not move.
  {
    id: "grammar-there-is",
    topic: "There is and there are",
    description: "Say what exists and where it is.",
    image: "room,window",
    category: "grammar",
    questions: [
      "Describe your room: what there is on the walls, on the table and near the window.",
      "Explain what there is to see and do in your area.",
      "Talk about the problems there are on your way to work or school.",
    ],
    answers: [
      "There is a clock on the wall and there are books on the table.",
      "There are two parks near my home.",
      "There is a lot of traffic.",
    ],
  },
  {
    id: "grammar-instructions",
    topic: "Instructions",
    description: "Tell someone what to do, step by step.",
    image: "recipe,list",
    category: "grammar",
    questions: [
      "Tell a visitor how to get from the nearest bus stop to your home.",
      "Explain to a child how to make a cup of tea.",
      "Give a friend advice on preparing for an exam, step by step.",
    ],
    answers: ["Walk straight and turn left.", "Boil the water first, then add the tea.", "Make a plan and sleep well."],
  },
  {
    id: "grammar-negatives",
    topic: "Negative sentences",
    description: "Say no, not, never and nothing correctly.",
    image: "stop,barrier",
    category: "grammar",
    questions: [
      "Talk about foods you never eat and things you do not like doing.",
      "Describe a day when nothing went as you had planned.",
      "Explain what you cannot do yet but hope to learn.",
    ],
    answers: [
      "I never eat fish and I don't like waiting.",
      "Nothing worked and nobody answered.",
      "I can't drive yet.",
    ],
  },
  {
    id: "grammar-plurals",
    topic: "Plurals and countable nouns",
    description: "Count things correctly: many, much, a few, a little.",
    image: "boxes,market",
    category: "grammar",
    questions: [
      "Describe what you have in your room and how many of each thing there are.",
      "Explain what you need to buy to cook a meal for ten people.",
      "Talk about the information and advice you needed before a big decision.",
    ],
    answers: [
      "I have two chairs and many books.",
      "We need a lot of rice and ten eggs.",
      "I asked for some advice and collected information.",
    ],
  },
  {
    id: "grammar-pronouns",
    topic: "Pronouns",
    description: "Use he, she, they, his, hers and myself without confusion.",
    image: "friends,group",
    category: "grammar",
    questions: [
      "Describe two of your friends and compare their habits with yours.",
      "Tell a story about something you and your family did by yourselves.",
      "Explain whose turn it usually is to do each job at your home.",
    ],
    answers: [
      "He likes his phone and she likes hers.",
      "We painted the house ourselves.",
      "Cooking is mine and cleaning is theirs.",
    ],
  },
  {
    id: "grammar-adjectives",
    topic: "Adjectives and adverbs",
    description: "Say how things are and how things are done.",
    image: "palette,brush",
    category: "grammar",
    questions: [
      "Describe a person you admire and the way they speak and work.",
      "Explain how someone drives, cooks or plays when they do it very well.",
      "Talk about a film that was boring and how you felt while watching it.",
    ],
    answers: [
      "She is calm and speaks clearly.",
      "He drives carefully and cooks really well.",
      "The film was boring and I felt bored.",
    ],
  },
  {
    id: "grammar-linking",
    topic: "Linking words",
    description: "Join ideas with because, although, so, however and while.",
    image: "bridge,river",
    category: "grammar",
    questions: [
      "Explain the good and bad sides of living alone.",
      "Describe a time when you did something although it was difficult.",
      "Talk about why you chose your studies or your job and what came of it.",
    ],
    answers: [
      "It is quiet. However, it can be lonely.",
      "Although I was tired, I finished it.",
      "I chose it because I like it, so I am happy.",
    ],
  },
  {
    id: "grammar-wishes",
    topic: "Wishes and regrets",
    description: "Say what you wish were different and what you should have done.",
    image: "star,sky",
    category: "grammar",
    questions: [
      "Talk about three things you wish were different in your daily life.",
      "Describe something you regret and what you should have done.",
      "Explain what you would do if you had one extra free day every week.",
    ],
    answers: ["I wish I had more time.", "I should have studied harder.", "If I had a free day, I would travel."],
  },
  // More vocabulary topics. Kept at the end, so the positions of the topics already seeded do not move.
  {
    id: "vocab-clothes",
    topic: "Clothes and fashion",
    description: "Describe what people wear and why.",
    image: "clothes,shop",
    category: "vocabulary",
    questions: [
      "Describe what you wear for work, for a party and at home.",
      "Explain how fashion has changed since your parents were young.",
      "Talk about a piece of clothing that is special to you.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "vocab-shopping",
    topic: "Shopping",
    description: "Talk about prices, quality and choice.",
    image: "market,bag",
    category: "vocabulary",
    questions: [
      "Describe the last thing you bought and why you chose it.",
      "Compare buying online with buying in a shop.",
      "Explain how you complain about a product that does not work.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "vocab-weather",
    topic: "Weather and seasons",
    description: "Describe the sky, heat, rain and cold.",
    image: "rain,cloud",
    category: "vocabulary",
    questions: [
      "Describe your favourite season and what you see and feel.",
      "Explain how heavy rain affects daily life in your area.",
      "Talk about the most extreme weather you remember.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "vocab-feelings",
    topic: "Feelings and emotions",
    description: "Name exactly how you feel.",
    image: "face,smile",
    category: "vocabulary",
    questions: [
      "Describe a moment when you felt very proud.",
      "Explain what makes you anxious and how you handle it.",
      "Talk about how you comfort a friend who is upset.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "vocab-sports",
    topic: "Sports and games",
    description: "Talk about playing, winning and losing.",
    image: "ball,stadium",
    category: "vocabulary",
    questions: [
      "Describe a game you enjoy and how it is played.",
      "Explain why some people love watching sport.",
      "Talk about an exciting match you remember.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "vocab-music-films",
    topic: "Music and films",
    description: "Say what you watch and hear, and how it is.",
    image: "cinema,guitar",
    category: "vocabulary",
    questions: [
      "Describe a film you remember well and why it stayed with you.",
      "Explain what kind of music you hear in different moods.",
      "Compare watching a film at home with watching it in a cinema.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "vocab-money",
    topic: "Money and banking",
    description: "Talk about saving, spending and paying.",
    image: "wallet,coins",
    category: "vocabulary",
    questions: [
      "Describe how you plan your spending in a month.",
      "Explain the good and bad sides of paying by phone.",
      "Talk about what you would do with a large amount of money.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "vocab-city",
    topic: "City life",
    description: "Describe streets, traffic and places.",
    image: "city,street",
    category: "vocabulary",
    questions: [
      "Describe the area where you live.",
      "Explain the biggest problems of your city and how to solve them.",
      "Compare life in a city with life in a village.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "vocab-animals",
    topic: "Animals and pets",
    description: "Describe animals and how they behave.",
    image: "cat,dog",
    category: "vocabulary",
    questions: [
      "Describe an animal you like and how it behaves.",
      "Explain how to take care of a pet.",
      "Talk about why some animals need protection.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "vocab-festivals",
    topic: "Holidays and festivals",
    description: "Talk about food, customs and celebration.",
    image: "lantern,crowd",
    category: "vocabulary",
    questions: [
      "Describe how your family celebrates your favourite festival.",
      "Explain an old custom to a visitor from another country.",
      "Talk about how celebrations have changed.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "vocab-personality",
    topic: "People and personality",
    description: "Describe character beyond good and bad.",
    image: "friends,portrait",
    category: "vocabulary",
    questions: [
      "Describe the character of a person you know well.",
      "Explain what kind of person makes a good friend.",
      "Talk about how you have changed as a person.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "vocab-routine",
    topic: "Daily life",
    description: "Use exact verbs for everyday actions.",
    image: "alarm,coffee",
    category: "vocabulary",
    questions: [
      "Describe everything you did this morning.",
      "Explain the chores in your home and who does them.",
      "Talk about how you would like your ideal day to be.",
    ],
    answers: ["", "", ""],
  },
  // More fluency and pronunciation topics, at the end for the same reason as above.
  {
    id: "fluency-opinion",
    topic: "Sharing your opinion",
    description: "Say what you think and keep going with reasons.",
    image: "megaphone,crowd",
    category: "fluency",
    questions: [
      "Say what you think about working from home, with reasons.",
      "Explain whether phones help or harm students, and why.",
      "Give your view on city life and support it with examples.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "fluency-compare",
    topic: "Comparing two choices",
    description: "Weigh two options aloud without long pauses.",
    image: "scale,choice",
    category: "fluency",
    questions: [
      "Compare studying alone with studying in a group.",
      "Compare travelling by train with travelling by bus.",
      "Compare a big company with a small one as a place to work.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "fluency-solve",
    topic: "Solving a problem aloud",
    description: "Think and speak at the same time.",
    image: "puzzle,idea",
    category: "fluency",
    questions: [
      "Your laptop stops working before a deadline. Say what you would do.",
      "A friend keeps arriving late. Explain how you would handle it.",
      "Your street floods every rainy season. Suggest some answers.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "fluency-place",
    topic: "Describing a place",
    description: "Paint a picture with a steady flow of words.",
    image: "window,view",
    category: "fluency",
    questions: [
      "Describe the room where you feel most relaxed.",
      "Take a visitor on a spoken tour of your area.",
      "Describe a place you would love to see one day.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "fluency-learning",
    topic: "Your learning journey",
    description: "Tell how you got better at something.",
    image: "ladder,book",
    category: "fluency",
    questions: [
      "Tell how you started learning English.",
      "Describe something that was hard at first and is easy now.",
      "Explain how you plan to keep improving.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "fluency-persuade",
    topic: "Convincing someone",
    description: "Make your case smoothly.",
    image: "speech,hands",
    category: "fluency",
    questions: [
      "Convince a friend to start reading every day.",
      "Persuade your family to visit a place you like.",
      "Encourage a classmate who wants to give up.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "fluency-in-charge",
    topic: "If you were in charge",
    description: "Speak freely about your ideas.",
    image: "crown,city",
    category: "fluency",
    questions: [
      "Say what you would change if you led your town for a year.",
      "Describe the school you would build.",
      "Explain how you would make your office a happier place.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "fluency-apology",
    topic: "Explaining and apologising",
    description: "Stay fluent in an awkward moment.",
    image: "flower,note",
    category: "fluency",
    questions: [
      "Apologise to a friend for missing an important day and explain why.",
      "Tell a teacher why your work is late and what you will do.",
      "Explain to a neighbour that something of theirs got damaged.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "pron-silent-letters",
    topic: "Silent letters",
    description: "Know which letters to leave out: know, listen, island.",
    image: "lock,keyhole",
    category: "pronunciation",
    questions: [
      "Talk about an island you know and listen to yourself as you speak.",
      "Describe what you know about knives, knees and knitting.",
      "Explain who should answer a doubt about a bill or debt.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "pron-clusters",
    topic: "Consonant clusters",
    description: "Say str, spl and sks without adding a vowel.",
    image: "knot,rope",
    category: "pronunciation",
    questions: [
      "Describe a street, a school and a station near you.",
      "Talk about tasks you finished and texts you sent.",
      "Explain a strict rule that surprised you.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "pron-schwa",
    topic: "The weak vowel sound",
    description: "Keep unstressed syllables short, as in about and support.",
    image: "cloud,feather",
    category: "pronunciation",
    questions: [
      "Talk about a normal afternoon at a family dinner.",
      "Describe the support a person gave you about a problem.",
      "Explain the difference between a photograph and a photographer.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "pron-diphthongs",
    topic: "Gliding vowels",
    description: "Move smoothly in words like time, home and boy.",
    image: "swing,park",
    category: "pronunciation",
    questions: [
      "Describe how you like to spend time outside.",
      "Talk about a day you enjoyed near your home.",
      "Say how you would explain your way to a boy who is lost.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "pron-h-sound",
    topic: "The H sound",
    description: "Breathe out at the start of he, house and happy.",
    image: "breeze,field",
    category: "pronunciation",
    questions: [
      "Describe a house you have visited and how you felt there.",
      "Talk about a hobby that makes you happy.",
      "Explain how you help someone who has had a hard day.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "pron-final-consonants",
    topic: "Finishing your words",
    description: "Say the last sound of each word.",
    image: "ribbon,race",
    category: "pronunciation",
    questions: [
      "Describe what you ate last night and what you liked best.",
      "Talk about a gift you got and kept.",
      "Explain what you did first, next and last today.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "pron-ng",
    topic: "NG and N sounds",
    description: "Tell sin from sing without adding a hard g.",
    image: "bell,tower",
    category: "pronunciation",
    questions: [
      "Describe what people are doing around you this morning.",
      "Talk about singing, dancing and other things you enjoy watching.",
      "Explain what you are planning for the coming spring.",
    ],
    answers: ["", "", ""],
  },
  {
    id: "pron-p-b-f",
    topic: "P, B and F sounds",
    description: "Keep pin, bin and fin apart.",
    image: "bubble,soap",
    category: "pronunciation",
    questions: [
      "Describe the food you buy at a public market.",
      "Talk about a favourite film and the people in it.",
      "Explain how you prepare before a big presentation.",
    ],
    answers: ["", "", ""],
  },
];

export interface Scenario {
  scenario: string;
  questions: string[];
  samples: string[];
  answers: string[];
}

export const ROLEPLAY_SCENARIOS: Scenario[] = [
  {
    scenario: "Job interview for a software engineer",
    questions: [
      "Hi, thanks for coming in today. Could you start by telling me a little about yourself?",
      "Why are you interested in this position?",
      "Tell me about a challenging project you worked on.",
      "How do you handle disagreements with teammates?",
      "Do you have any questions for us?",
    ],
    samples: [
      "Sure. I'm a frontend developer with two years of experience building React apps. Recently I've focused on performance and accessibility, and I enjoy working closely with designers.",
      "I'm excited about this role because your team builds products used by millions of people, and I'd love to grow my skills at that scale.",
      "In my last project we had to migrate a legacy app under a tight deadline. I broke the work into small milestones, and we shipped a week early.",
      "I try to understand the other person's reasoning first. If we still disagree, I suggest a quick experiment or ask a senior colleague to help us decide.",
      "Yes — could you tell me what a typical week looks like for this team, and how you measure success in the first three months?",
    ],
    answers: [
      "I have two years of experience as a frontend developer, and {g:I am very much interested for this role|I am very interested in this role}.",
      "Once our release was delayed, so I {p:organised|ˈɔːɡənaɪzd|or-ga-nee-zed} daily check-ins and {g:we finish it on time|we finished it on time}.",
    ],
  },
  {
    scenario: "Ordering at a restaurant",
    questions: [
      "Good evening! Welcome. How many people are in your party?",
      "Here's the menu. Can I get you something to drink?",
      "Are you ready to order your main course?",
      "How was everything? Would you like any dessert?",
    ],
    samples: [
      "Good evening! There are two of us, please. Could we have a table by the window?",
      "Yes, could I have a fresh lime soda, please? And some water for the table.",
      "I think we're ready. I'll have the grilled chicken, and my friend would like the vegetable pasta.",
      "Everything was delicious, thank you. Could we see the dessert menu?",
    ],
    answers: [
      "A table for two, please. {g:Can you give me the menu card|Could I see the menu, please?} I'd like some {p:water|ˈwɔːtə|wa-ter} too.",
      "{g:I will take the chicken curry and one rice|I'll have the chicken curry with rice}, and could we get the {p:dessert|dɪˈzɜːt|de-sert} menu later?",
    ],
  },
  {
    scenario: "Airport check-in",
    questions: [
      "Good morning. Where are you flying to today?",
      "May I see your passport and booking, please?",
      "Do you have any bags to check in?",
      "Would you prefer a window or an aisle seat?",
    ],
    samples: [
      "Good morning. I'm flying to Dubai on the 10:40 flight.",
      "Of course, here's my passport. My booking reference is on my phone — here it is.",
      "Yes, I have one suitcase to check in and a small backpack as hand luggage.",
      "A window seat, please, if one's available.",
    ],
    answers: [
      "I'm flying to Dubai. {g:Here is my passport and the booking is in my phone|Here's my passport — the booking is on my phone}.",
      "I have one {p:suitcase|ˈsuːtkeɪs|soot-kesh} to check in. {g:Window seat is better for me|A window seat would be better for me}, please.",
    ],
  },
];

export const SURPRISE_SCENARIOS: Scenario[] = [
  {
    scenario: "Returning a faulty product",
    questions: [
      "Hello, how can I help you today?",
      "I see. When did you buy it?",
      "Do you have the receipt with you?",
      "Would you prefer a refund or a replacement?",
    ],
    samples: [
      "Hi, I bought these headphones last week, but the left side has stopped working.",
      "I bought them last Saturday from this branch.",
      "Yes, here's the receipt. I paid by card.",
      "A replacement would be great, if you have the same model in stock.",
    ],
    answers: ROLEPLAY_SCENARIOS[1].answers,
  },
  {
    scenario: "Asking for directions in a new city",
    questions: [
      "Hi there! You look a bit lost — can I help?",
      "Where are you trying to get to?",
      "Are you walking or taking public transport?",
      "Is there anything else you need while you're here?",
    ],
    samples: [
      "Yes, please! I'm visiting and I think I've taken a wrong turn.",
      "I'm trying to get to the city museum. Is it far from here?",
      "I'd prefer to walk if it's less than twenty minutes.",
      "Actually, could you recommend a good café nearby?",
    ],
    answers: ROLEPLAY_SCENARIOS[2].answers,
  },
  {
    scenario: "Meeting your new neighbour",
    questions: [
      "Hi! I just moved in next door. I'm Sam.",
      "How long have you lived in this building?",
      "Is there anything I should know about the area?",
      "Would you like to come over for tea this weekend?",
    ],
    samples: [
      "Hi Sam, welcome! It's really nice to meet you.",
      "I've lived here for about three years. It's a quiet building.",
      "There's a great market around the corner, and the bus stop is just two minutes away.",
      "That sounds lovely — Saturday afternoon works well for me.",
    ],
    answers: SPEECH_TOPICS[0].answers,
  },
];

export function genericScenario(text: string): Scenario {
  return {
    scenario: text,
    questions: [
      `Hi! Let's begin. In this situation — "${text}" — could you introduce yourself?`,
      "What would you like to achieve today?",
      "Can you describe your situation in a bit more detail?",
      "What would you do if things didn't go as planned?",
      "Is there anything else you'd like to add before we finish?",
    ],
    samples: [
      "Hello! I'm happy to be here. Let me briefly introduce myself and explain why I came today.",
      "Today I'd like to understand my options clearly and make a good decision.",
      "Sure — let me give you a bit more background so the situation is clear.",
      "If that happened, I'd stay calm, ask for alternatives, and choose the most practical one.",
      "I think we've covered everything. Thank you very much for your help!",
    ],
    answers: SPEECH_TOPICS[1].answers,
  };
}

export const AI_ACKS = [
  "Thanks, that's helpful.",
  "Great, I see.",
  "Got it — thank you.",
  "That sounds good.",
  "Perfect, thanks for explaining.",
];

export const ALL_ANSWER_TEMPLATES = [
  ...SPEECH_TOPICS.flatMap((t) => t.answers),
  ...ROLEPLAY_SCENARIOS.flatMap((s) => s.answers),
];

export const SKILL_REASONS: Record<SkillKey, [good: string, ok: string, weak: string]> = {
  tune: [
    "Natural rise and fall; questions ended with a rising tone.",
    "Mostly natural, but some sentences sounded flat.",
    "Speech was mostly monotone — try stressing key words.",
  ],
  fluency: [
    "Smooth delivery with very few pauses.",
    "A few long pauses while searching for words.",
    "Frequent pauses and restarts broke the flow.",
  ],
  relevance: [
    "Every answer stayed on topic and answered the question.",
    "Mostly relevant; one answer drifted off-topic.",
    "Several answers didn't address the question directly.",
  ],
  pronunciation: [
    "Clear sounds; easy to understand throughout.",
    "Generally clear; 'th' and 'v' sounds need work.",
    "Several words were hard to recognise.",
  ],
  grammar: [
    "Accurate tenses and a good range of structures.",
    "Some subject–verb agreement errors.",
    "Frequent tense errors made meaning unclear.",
  ],
  vocabulary: [
    "Varied, precise word choice with some idioms.",
    "Adequate range; some repetition of basic words.",
    "Limited range; relied on very common words.",
  ],
  politeness: [
    "Polite, friendly register throughout.",
    "Polite overall; a few abrupt phrases.",
    "Some requests sounded too direct.",
  ],
  confidence: [
    "Steady volume and pace; sounded confident.",
    "Mostly confident; voice dropped at sentence ends.",
    "Hesitant tone and low volume.",
  ],
};

export const SKILL_TIPS: Record<SkillKey, string> = {
  pronunciation: "Practise the /θ/ and /v/ sounds — record yourself saying “think”, “weather” and “very”.",
  grammar: "Review present perfect vs past simple: “I have lived here for five years”, not “I am living here since…”.",
  fluency: "Use linking phrases (“Well…”, “What I mean is…”) instead of silent pauses.",
  tune: "Stress the most important word in each sentence so you sound more natural.",
  vocabulary: "Swap basic words for precise ones: “very good” → “excellent”, “big” → “significant”.",
  relevance: "Answer the question in your first sentence, then add one reason and one example.",
  politeness: "Soften requests with “Could I…” or “Would you mind…”.",
  confidence: "Keep your voice steady at the end of sentences instead of trailing off.",
};
