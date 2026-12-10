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
      "Where is your hometown and what is it known for?",
      "What do you like most about living there?",
      "How has your hometown changed in recent years?",
      "Would you like to live there in the future? Why?",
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
      "Which piece of technology do you use the most every day?",
      "How has technology changed the way you study or work?",
      "Do you think people depend too much on their phones?",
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
      "Describe a trip you remember well.",
      "Who did you travel with and why?",
      "What made this journey special for you?",
      "Would you go there again?",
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
      "Have you ever worked or studied from home?",
      "What are the advantages of working from home?",
      "What are the main challenges?",
      "Do you think offices will disappear in the future?",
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
      "What do you do to stay healthy?",
      "Is it easy to eat healthy food where you live?",
      "How important is sleep for you?",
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
      "Which social media apps do you use?",
      "How does social media help people stay connected?",
      "What are the risks of spending too much time on social media?",
      "Should children use social media?",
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
      "Do you enjoy shopping? Why or why not?",
      "Do you prefer shopping online or in stores?",
      "What was the last thing you bought?",
      "Have you ever bought something you regretted?",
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
      "Can you briefly introduce yourself?",
      "What are your main strengths?",
      "Why do you want to work here?",
      "Where do you see yourself in five years?",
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
      "What is your favourite dish?",
      "Can you cook? What do you usually make?",
      "Describe a meal you had at a special occasion.",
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
      "What kind of movies do you like?",
      "Tell me about a film you watched recently.",
      "Do you prefer watching at home or in the cinema?",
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
      "What kind of music do you enjoy?",
      "When do you usually listen to music?",
      "Have you ever been to a live concert?",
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
      "Do you play any sports?",
      "Which sport is the most popular in your country?",
      "How do you stay active during the week?",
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
      "Who are you closest to in your family?",
      "How do you usually spend time with friends?",
      "Describe a friend who has influenced you.",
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
      "What do you usually do on weekends?",
      "Describe your perfect weekend.",
      "Do you prefer busy or quiet weekends?",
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
      "What is the weather like where you live?",
      "Which season do you like the most?",
      "How does the weather affect your mood?",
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
      "Do you enjoy reading? What kind of books?",
      "Tell me about a book that changed your thinking.",
      "Do you prefer e-books or printed books?",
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
      "How long have you been learning English?",
      "What is the hardest part of English for you?",
      "How do you practise speaking?",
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
    questions: ["What is your dream job?", "Why does this job interest you?", "What skills do you need to get there?"],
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
      "What environmental problems does your city face?",
      "What do you do to protect the environment?",
      "Should governments do more about climate change?",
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
      "What is the most important festival in your country?",
      "How do you usually celebrate it?",
      "Describe a celebration you remember well.",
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
