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
}

export const SPEECH_TOPICS: SpeechTopic[] = [
  {
    id: "hometown",
    topic: "Your hometown",
    description: "Where you grew up, what it's known for and how it has changed.",
    image: "city,street",
    questions: [
      "What is your hometown called?",
      "How far is it from the nearest big city?",
      "What is your favourite place to visit there?",
      "Who in your family lives closest to you?",
      "What do people in your hometown usually do for fun?",
      "What food is your hometown famous for?",
      "How do you usually get around your hometown?",
      "What would you show a visitor in one day?",
      "How is your hometown different from a big city?",
      "How do you think your hometown will change in the future?",
    ],
    answers: [
      "My hometown is Sylhet, which is {p:famous|ˈfeɪməs|fa-moos} for its tea gardens. {g:It have many green hills|It has many green hills} and the people are {p:very|ˈveri|bhe-ri} friendly.",
      "I {p:think|θɪŋk|tink} what I like most is the food and the {p:peaceful|ˈpiːsfəl|pees-fool} atmosphere. {g:I am living there since my childhood|I have lived there since my childhood}.",
    ],
  },
  {
    id: "technology",
    topic: "Technology in daily life",
    description: "Phones, apps and gadgets — how tech shapes your day.",
    image: "smartphone,technology",
    questions: [
      "How long have you had your phone?",
      "Which app do you open first in the morning?",
      "What do you use your phone for when you are bored?",
      "How do you usually find a new place to eat?",
      "What has technology made easier in your daily routine?",
      "How do you keep track of the tasks you need to do?",
      "Which website or app would be hardest to live without?",
      "How has technology changed the way you keep in touch with friends?",
      "Do you prefer typing messages or talking on the phone?",
      "How much do people depend on technology in your country?",
    ],
    answers: [
      "I use my smartphone the most, mainly for messages and {p:navigation|ˌnævɪˈɡeɪʃən|na-vi-ga-sun}. {g:It help me to stay organised|It helps me stay organised}.",
      "Technology made studying much easier. {g:Now I can watching lectures online|Now I can watch lectures online} whenever I want, which is really {p:comfortable|ˈkʌmftəbl|com-for-tay-ble}.",
    ],
  },
  {
    id: "journey",
    topic: "A memorable journey",
    description: "Tell the story of a trip you will never forget.",
    image: "travel,beach",
    questions: [
      "When was the last time you went on a trip?",
      "Where did you go?",
      "Who did you go with?",
      "How long were you there?",
      "What was the best part of the trip?",
      "How did you travel there?",
      "What did you eat that you had never tried before?",
      "What was the hardest part of the trip?",
      "What is one thing you would pack differently next time?",
      "Do you prefer travelling alone or with other people?",
    ],
    answers: [
      "The most memorable trip was to Cox's Bazar. {g:We goes there last winter|We went there last winter} and the {p:weather|ˈweðə|wea-der} was perfect.",
      "I travelled with my cousins because we {p:rarely|ˈreəli|rare-ly} get time together. {g:It was the most happiest week|It was the happiest week} of the year.",
    ],
  },
  {
    id: "work-from-home",
    topic: "Working from home",
    description: "The good, the bad and the distracting side of remote work.",
    image: "laptop,homeoffice",
    questions: [
      "What do you usually do when you work from home?",
      "How many days a week do you work from home now?",
      "What do you do first when you start your day at home?",
      "What do you like most about working from home?",
      "What is the hardest part of a day at home?",
      "How do you stay focused when you are at home?",
      "What do you wear when you work from home?",
      "How do your colleagues react when you work from home?",
      "Which tasks are easier to do from home than in an office?",
      "Do you think most people would be good at working from home?",
    ],
    answers: [
      "Yes, I worked from home during my internship. It saved a lot of time, but {g:it make me feel lonely sometimes|it made me feel lonely sometimes}.",
      "The main challenge is to {p:focus|ˈfəʊkəs|fo-kas} for long hours. {g:There is too many distractions at home|There are too many distractions at home}.",
    ],
  },
  {
    id: "healthy-habits",
    topic: "Healthy habits",
    description: "Food, sleep and exercise — how you stay healthy.",
    image: "salad,healthy",
    questions: [
      "What did you eat this morning?",
      "How much water do you drink in a day?",
      "When do you usually exercise?",
      "What kind of food do you eat most often?",
      "How do you feel after a good night's sleep?",
      "What is a healthy habit you have picked up recently?",
      "What is your favourite way to relax?",
      "Do you prefer cooking at home or eating out?",
      "How would you describe your diet to a doctor?",
      "Do you think people worry too much about healthy food?",
    ],
    answers: [
      "I try to walk every evening and avoid {p:junk|dʒʌŋk|jank} food. {g:My doctor suggested me to sleep more|My doctor suggested that I sleep more}.",
      "Sleep is {p:extremely|ɪkˈstriːmli|ex-trem-ly} important for me. {g:If I don't sleep well, I can't concentrate on nothing|If I don't sleep well, I can't concentrate on anything}.",
    ],
  },
  {
    id: "social-media",
    topic: "Social media",
    description: "Likes, posts and scrolling — is social media good for us?",
    image: "socialmedia,phone",
    questions: [
      "Which social media app do you use most?",
      "How often do you open it in a day?",
      "Who do you follow online that you actually know?",
      "What do you usually share online?",
      "How do you keep in touch with friends who live far away?",
      "What do you do when you have nothing else to do?",
      "What useful things have you found through social media?",
      "Why do you think people share so much online?",
      "Do you think people show their real lives online?",
      "Do you think social media does more good or more harm?",
    ],
    answers: [
      "I mostly use Facebook and Instagram to keep in touch with old friends. {g:It is very useful for share photos|It is very useful for sharing photos}.",
      "The risk is that the news there is not always {p:reliable|rɪˈlaɪəbl|re-lee-able}, and {g:people spends hours scrolling|people spend hours scrolling}.",
    ],
  },
  {
    id: "shopping",
    topic: "Shopping",
    description: "Whether it's groceries or luxury, let's have a conversation about shopping.",
    image: "shopping,grocery",
    questions: [
      "What is the last thing you bought?",
      "How often do you go shopping?",
      "Do you buy more when you are happy or when you are stressed?",
      "Who do you usually shop with?",
      "What do you buy most often - food, clothes or something else?",
      "How do you decide that you really need something?",
      "How do you keep track of what things cost?",
      "What is the best thing about shopping in a real shop?",
      "What do you think makes people buy things they don't need?",
      "Is shopping better online or in person?",
    ],
    answers: [
      "I usually buy groceries online because it {g:save a lot of time|saves a lot of time}, but I still enjoy {p:visiting|ˈvɪzɪtɪŋ|bhi-zi-ting} the market on weekends.",
    ],
  },
  {
    id: "mock-interview",
    topic: "Mock interview",
    description: "Interview questions about introducing yourself to an employer.",
    image: "interview,office",
    questions: [
      "Tell me a little about yourself?",
      "What are you studying right now?",
      "What is your biggest strength at work?",
      "What kind of tasks do you enjoy most?",
      "What is a weakness you are working on?",
      "Why do you want to work in this field?",
      "Tell me about a time you worked in a team?",
      "How do you handle a difficult colleague?",
      "What would you like to be doing in three years?",
      "Why should we hire you?",
    ],
    answers: [
      "I am a computer science graduate and {g:I have worked two years in a startup|I have worked at a startup for two years}, where I learned a lot about {p:teamwork|ˈtiːmwɜːk|tim-work}.",
    ],
  },
  {
    id: "food",
    topic: "Food and cooking",
    description: "Favourite dishes, family recipes and what you can cook.",
    image: "cooking,food",
    questions: [
      "Which dish do you ask for most often?",
      "Who taught you to cook?",
      "What do you usually cook on a normal evening?",
      "How long does your favourite dish take to make?",
      "What ingredient do you always keep in the kitchen?",
      "Do you prefer cooking for yourself or for other people?",
      "What is the best meal you have ever eaten?",
      "Which food from outside do you like most?",
      "How has the food you eat changed since you were a child?",
      "Do you think cooking is a useful skill for everyone to have?",
    ],
    answers: [
      "My favourite dish is biryani. My mother {g:cook it every Eid|cooks it every Eid}, and the {p:aroma|əˈrəʊmə|a-ro-ma} fills the whole house.",
    ],
  },
  {
    id: "movies",
    topic: "Movies and TV",
    description: "The shows you binge and the films you recommend.",
    image: "cinema,movie",
    questions: [
      "What kind of films do you watch most?",
      "When did you last watch a film at the cinema?",
      "Which actor or actress do you like most?",
      "What is a TV series you keep coming back to?",
      "How do you decide what to watch?",
      "Do you like films in your own language or in English?",
      "Which film would you recommend to a friend?",
      "Why do you think people like watching films?",
      "Do you prefer a long film or a short one?",
      "Do you think streaming has changed what people watch?",
    ],
    answers: [
      "I love thrillers. {g:Last week I have watched a great one|Last week I watched a great one}, and the {p:ending|ˈendɪŋ|en-ding} was a total surprise.",
    ],
  },
  {
    id: "music",
    topic: "Music",
    description: "What you listen to, when you listen and why it matters.",
    image: "music,concert",
    questions: [
      "What kind of music do you listen to most?",
      "Who is your favourite singer?",
      "What time of day do you listen to music most?",
      "Do you listen to music while you work or study?",
      "What is your favourite live performance?",
      "Do you prefer listening at home or with headphones on the move?",
      "How did you first get into this kind of music?",
      "What is a song you never get tired of?",
      "Does music help you when you feel stressed?",
      "Do you think live music is better than recorded music?",
    ],
    answers: [
      "I listen to music while {p:commuting|kəˈmjuːtɪŋ|com-mu-ting}. {g:It help me to relax|It helps me relax} after a long day.",
    ],
  },
  {
    id: "sports",
    topic: "Sports and fitness",
    description: "Games you play, teams you follow and staying active.",
    image: "sports,running",
    questions: [
      "Which sport did you play as a child?",
      "How often do you exercise now?",
      "Which sport is the most popular where you live?",
      "What is your favourite sports team?",
      "Where do you usually exercise?",
      "Do you prefer playing a team sport or doing it alone?",
      "What motivates you to keep active?",
      "What is the most memorable match you have watched?",
      "Do you think schools should spend more time on sport?",
      "Is it better to exercise in a gym or outdoors?",
    ],
    answers: [
      "Cricket is the most popular sport here. {g:Me and my friends plays|My friends and I play} every Friday in the {p:local|ˈləʊkəl|lo-kal} field.",
    ],
  },
  {
    id: "family-friends",
    topic: "Friends and family",
    description: "The people closest to you and the time you spend together.",
    image: "family,friends",
    questions: [
      "How often do you see your family?",
      "Who in your family do you talk to most?",
      "What do you usually do with your friends?",
      "How did you meet your closest friend?",
      "What is your family tradition?",
      "How often do you meet up with your friends in person?",
      "What quality do you value most in a friend?",
      "How has your closest friend changed you?",
      "Do you prefer a big group of friends or a few close ones?",
      "Do you think family or friends are more important?",
    ],
    answers: [
      "I am closest to my elder sister. {g:She always give me good advice|She always gives me good advice} when I feel {p:confused|kənˈfjuːzd|con-fu-sed}.",
    ],
  },
  {
    id: "weekend",
    topic: "Weekend plans",
    description: "How you relax, recharge and spend your days off.",
    image: "weekend,park",
    questions: [
      "What do you usually do on a Saturday morning?",
      "How do you get to work on a Monday?",
      "What do you do when you want to relax?",
      "How do you usually spend a Sunday evening?",
      "How do you decide what to do at the weekend?",
      "What is something you always look forward to at the weekend?",
      "Who do you spend most of your free time with?",
      "Do you prefer staying in or going out at the weekend?",
      "What would your perfect weekend look like?",
      "How do you feel about the length of the weekend?",
    ],
    answers: [
      "On weekends I like to sleep late and then go to a {p:café|ˈkæfeɪ|ka-fe}. {g:Sometimes I am going to the park|Sometimes I go to the park} with my cousins.",
    ],
  },
  {
    id: "weather",
    topic: "Weather and seasons",
    description: "Rainy days, hot summers and your favourite season.",
    image: "rain,weather",
    questions: [
      "What is the weather usually like where you live?",
      "Which season are you looking forward to right now?",
      "What do you do on a rainy day?",
      "Which season is the best time of the year for you?",
      "Does the weather change your plans often?",
      "How do you dress differently in summer and winter?",
      "What is the weather like in your home country right now?",
      "How do you feel on a sunny day compared to a rainy one?",
      "Would you rather live in a hot place or a cold place?",
      "Do you think people talk too much about the weather?",
    ],
    answers: [
      "I love the monsoon because the {p:weather|ˈweðə|wea-der} becomes cool. {g:Rainy days makes me feel calm|Rainy days make me feel calm}.",
    ],
  },
  {
    id: "books",
    topic: "Books and reading",
    description: "Stories you love and how reading fits into your life.",
    image: "books,library",
    questions: [
      "When did you last read a book?",
      "What kind of books do you read most?",
      "How often do you read?",
      "Do you read to learn things or to relax?",
      "Do you prefer paper books or a screen?",
      "Where do you usually read?",
      "What is a book you have read more than once?",
      "Who do you like to talk to about books?",
      "Has a book ever changed how you think about something?",
      "Do you think reading is better than watching?",
    ],
    answers: [
      "I prefer printed books because I like the {p:feeling|ˈfiːlɪŋ|fi-ling} of paper. {g:I am reading one book in every month|I read one book every month}.",
    ],
  },
  {
    id: "learning-english",
    topic: "Learning English",
    description: "Your English journey — what helps and what's hard.",
    image: "study,classroom",
    questions: [
      "When did you start learning English?",
      "Who helped you start learning English?",
      "What is the easiest part of English for you?",
      "Which part of English takes you the most time?",
      "How do you practise speaking at home?",
      "How often do you study English?",
      "Which apps do you use to learn English?",
      "Which word in English do you find difficult to say?",
      "What has improved most in your English since you started?",
      "Do you think it is too late to learn a language as an adult?",
    ],
    answers: [
      "The hardest part for me is {p:pronunciation|prəˌnʌnsiˈeɪʃən|pro-noun-ci-a-tion}. {g:I am practising since two months|I have been practising for two months} with podcasts.",
    ],
  },
  {
    id: "dream-job",
    topic: "Dream job",
    description: "The career you want and the steps to get there.",
    image: "career,office",
    questions: [
      "What job would you most like to have?",
      "When did you first think about this job?",
      "What do you currently do every day?",
      "What do you enjoy about the work you do now?",
      "What skills do you already have for this job?",
      "What would you need to learn to get it?",
      "Who inspired you to choose this path?",
      "What would it mean for you to move abroad for this job?",
      "How would you know you had reached your goal?",
      "Do you think passion or money matters more when choosing a career?",
    ],
    answers: [
      "My dream job is to be a product designer. {g:I am interesting in|I am interested in} how people use {p:technology|tekˈnɒlədʒi|tek-no-lo-gy}.",
    ],
  },
  {
    id: "environment",
    topic: "Environment",
    description: "Pollution, climate and small actions that make a difference.",
    image: "nature,forest",
    questions: [
      "What do you usually do to protect the environment?",
      "What did the most polluted place you have seen look like?",
      "What is the biggest environmental problem in your area?",
      "How do you usually get to work or school?",
      "Do you try to waste less plastic or food?",
      "How much do you know about climate change?",
      "What can a person do on their own to help the planet?",
      "Which natural place near you would you like to protect?",
      "Should companies or individuals do more to reduce pollution?",
      "Do you think protecting the environment should cost more money?",
    ],
    answers: [
      "Air pollution is a big {p:problem|ˈprɒbləm|pro-blem} in my city. {g:Every people should use less plastic|Everyone should use less plastic}.",
    ],
  },
  {
    id: "festivals",
    topic: "Festivals and celebrations",
    description: "Eid, Pohela Boishakh and the celebrations you love.",
    image: "festival,celebration",
    questions: [
      "Which festival in your country means the most to you?",
      "When in the year is it held?",
      "Who do you usually celebrate it with?",
      "What food do people eat on that day?",
      "What new clothes do you wear for festivals?",
      "What do you do on the morning of the festival?",
      "How does your family prepare for it?",
      "Which celebration do you remember most clearly?",
      "Why do you think festivals are important?",
      "Do you prefer festivals or quiet family days?",
    ],
    answers: [
      "During Pohela Boishakh we wear new clothes and {g:goes to the fair|go to the fair}. The {p:atmosphere|ˈætməsfɪə|at-mos-fiar} is full of colour and music.",
    ],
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
