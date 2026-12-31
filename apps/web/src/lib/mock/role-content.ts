/*
 * Speech Analyzer topics for job roles ("My role"). Global topics stay in content.ts.
 * Fluency, grammar and vocabulary topics are open questions. Pronunciation topics are sentences to read aloud.
 * Grammar questions are in role-grammar-content.ts, vocabulary questions in role-vocabulary-content.ts.
 */
import { jobRole, type RoleGroup } from "../job-roles";
import { SPEECH_TOPICS } from "./content";
import { GRAMMAR_POINTS, ROLE_GRAMMAR_QUESTIONS } from "./role-grammar-content";
import { FLUENCY_THEMES, READING_THEMES } from "./role-speaking-content";
import { ROLE_WORDS, VOCABULARY_THEMES } from "./role-vocabulary-content";

export interface RoleTopic {
  id: string;
  topic: string;
  description: string;
  /** keywords for the placeholder photo */
  image: string;
  category: "fluency" | "grammar" | "vocabulary" | "pronunciation";
  /** "all": every role sees it. */
  group: RoleGroup | "all";
  /** Fluency and grammar: the questions. Pronunciation: the sentences to read aloud. */
  questions: string[];
}

const fluency = (
  group: RoleTopic["group"],
  id: string,
  topic: string,
  description: string,
  image: string,
  questions: string[],
): RoleTopic => ({ id: `role-${id}`, topic, description, image, category: "fluency", group, questions });

const readAloud = (
  group: RoleTopic["group"],
  id: string,
  topic: string,
  description: string,
  image: string,
  questions: string[],
): RoleTopic => ({ id: `role-${id}`, topic, description, image, category: "pronunciation", group, questions });

const SPOKEN_TOPICS: RoleTopic[] = [
  // Everyone
  fluency("all", "introduction", "Introducing yourself at work", "Say who you are and what you do.", "office,hello", [
    "Introduce yourself to a new colleague and describe what you do.",
    "Explain what a normal working day looks like for you.",
    "Tell us about a skill you want to improve and why.",
  ]),
  fluency("all", "meeting-opinion", "Giving your opinion in a meeting", "Share and defend an idea.", "meeting,table", [
    "Describe a recent decision in your team and what you thought about it.",
    "Explain how you would politely disagree with a colleague.",
    "Tell us how you would suggest a better way of doing a task.",
  ]),
  fluency("all", "help-leave", "Asking for help or leave", "Ask clearly and politely.", "calendar,desk", [
    "Explain to your lead why you need a few days off and how your work will be covered.",
    "Describe a problem you are stuck on and what you have already tried.",
    "Tell a busy colleague what help you need and by when.",
  ]),
  fluency("all", "work-challenge", "A challenge at work", "Tell what happened and what you did.", "mountain,team", [
    "Describe a difficult situation you faced at work.",
    "Explain what you did to solve it.",
    "Tell us what you would do differently next time.",
  ]),
  fluency("all", "career-plans", "Your career plans", "Talk about where you want to go.", "stairs,goal", [
    "Describe the role you would like to have in three years.",
    "Explain what you need to learn to get there.",
    "Tell us how your current work helps you move towards it.",
  ]),
  readAloud("all", "office-words", "Office words", "Read everyday work sentences aloud.", "notebook,pen", [
    "My schedule is full, but I am available after lunch.",
    "This task has the highest priority this week.",
    "My colleague gave me very useful feedback.",
    "We agreed on the agenda before the meeting.",
    "I will follow up on the decision tomorrow.",
  ]),

  // Development and IT
  fluency("engineering", "standup", "Daily standup", "Yesterday, today and blockers.", "standup,office", [
    "Explain what you worked on yesterday and what you finished.",
    "Describe your plan for today.",
    "Tell your team about something that is blocking you.",
  ]),
  fluency("engineering", "explain-bug", "Explaining a bug", "What broke, why and how you fixed it.", "code,screen", [
    "Describe a bug you fixed and how it affected users.",
    "Explain how you found the cause of that bug.",
    "Tell us how you would stop it from happening again.",
  ]),
  fluency("engineering", "code-review", "Code review discussion", "Explain your choices calmly.", "laptop,review", [
    "Describe a change you made and why you wrote it that way.",
    "Explain how you would reply to a review comment you disagree with.",
    "Tell a new developer what you check in their code.",
  ]),
  fluency(
    "engineering",
    "plain-words",
    "Explaining your work simply",
    "Speak to a non-technical person.",
    "whiteboard",
    [
      "Describe your current project in simple words.",
      "Explain why one feature takes longer than it looks.",
      "Tell a client how a technical change will help them.",
    ],
  ),
  fluency("engineering", "estimates", "Estimates and deadlines", "Talk about time and order of work.", "clock,plan", [
    "Explain how you estimate the time for a task.",
    "Describe what you do when you might miss a deadline.",
    "Tell us how you decide what to build first.",
  ]),
  readAloud("engineering", "development-words", "Development words", "Read common developer words.", "server,code", [
    "We will deploy the new version to the server tonight.",
    "A slow database query made the page load late.",
    "I cleared the cache and checked the logs again.",
    "Please review my branch before we merge it.",
    "The architecture of this feature is simple and clear.",
  ]),

  // SQA and Quality & Compliance
  fluency("quality", "report-bug", "Reporting a bug", "Steps, expected and actual result.", "bug,checklist", [
    "Describe a bug and the steps to reproduce it.",
    "Explain what should happen and what actually happens.",
    "Tell us why that bug is serious or minor.",
  ]),
  fluency("quality", "plan-test", "Planning a test", "Say what you test and why.", "checklist,pen", [
    "Explain how you would test a login page.",
    "Describe which cases you would test first and why.",
    "Tell us how you know that testing is enough.",
  ]),
  fluency("quality", "not-a-bug", "When a developer says it is not a bug", "Disagree with evidence.", "discussion", [
    "Describe how you would explain your finding politely.",
    "Explain what evidence you would show to the developer.",
    "Tell us what you do if you still do not agree.",
  ]),
  fluency("quality", "release-ready", "Release readiness", "Report quality and risk.", "rocket,launch", [
    "Describe the current quality of a product before a release.",
    "Explain the biggest risk that remains before the release.",
    "Tell your manager whether you would release it and why.",
  ]),
  fluency("quality", "improve-quality", "Improving quality", "Suggest a better process.", "gears,process", [
    "Describe a problem that keeps coming back in your project.",
    "Explain how automation could help your team.",
    "Tell us one change you would make to the testing process.",
  ]),
  readAloud("quality", "sqa-words", "SQA words", "Read common testing words.", "magnifier,report", [
    "I could reproduce the crash on the second try.",
    "The severity of this defect is very high.",
    "We ran the regression tests after the change.",
    "Please verify this scenario before the release.",
    "Three tests passed and one test failed with clear evidence.",
  ]),

  // Business Analyst, Business Development, Consultant, Growth
  fluency("business", "requirements", "Gathering requirements", "Ask, listen and confirm.", "client,meeting", [
    "Describe how you start a requirement meeting with a client.",
    "Explain the questions you ask when a request is not clear.",
    "Tell us how you confirm that you understood correctly.",
  ]),
  fluency("business", "to-developers", "Explaining a requirement", "Make a feature clear to the team.", "diagram", [
    "Describe a feature and the problem it solves.",
    "Explain the most important rules of that feature.",
    "Tell the team what is not included in that feature.",
  ]),
  fluency("business", "change-request", "Handling a change request", "Explain effect and options.", "documents", [
    "Describe how you respond when a client asks for a new change late.",
    "Explain the effect of that change on time and cost.",
    "Tell the client about another option you can offer.",
  ]),
  fluency("business", "present-solution", "Presenting a solution", "Persuade with clear benefits.", "presentation", [
    "Describe a solution you would propose for a slow approval process.",
    "Explain the benefits for the people who use it.",
    "Tell us how you would answer a doubt from the client.",
  ]),
  fluency("business", "two-opinions", "Managing different opinions", "Bring people to a decision.", "handshake", [
    "Describe a time when two people wanted different things.",
    "Explain how you listened to both sides.",
    "Tell us how you reached a final decision.",
  ]),
  readAloud("business", "analyst-words", "Business words", "Read common client and project words.", "chart,growth", [
    "We interviewed every stakeholder about the requirement.",
    "The request is waiting for the manager's approval.",
    "Our estimate includes design, development and testing.",
    "This change is outside the scope of the current phase.",
    "A clear workflow helps us meet the deadline.",
  ]),
];

const GRAMMAR_TOPICS: RoleTopic[] = Object.entries(ROLE_GRAMMAR_QUESTIONS).flatMap(([group, questions]) =>
  GRAMMAR_POINTS.map(([id, topic, description, image], i) => ({
    id: `role-grammar-${group}-${id}`,
    topic,
    description,
    image,
    category: "grammar" as const,
    group: group as RoleGroup,
    questions: questions[i],
  })),
);

const VOCABULARY_TOPICS: RoleTopic[] = Object.entries(ROLE_WORDS).flatMap(([group, words]) =>
  VOCABULARY_THEMES.map(([id, topic, description, image, questions]) => ({
    id: `role-vocab-${group}-${id}`,
    topic,
    description,
    image,
    category: "vocabulary" as const,
    group: group as RoleGroup,
    questions: questions(words),
  })),
);

const TOPICS_PER_TAB = 20;

/** Fills each group's fluency and read-aloud tabs up to 20 topics next to the hand-written ones. */
const MORE_TOPICS: RoleTopic[] = Object.entries(ROLE_WORDS).flatMap(([group, words]) =>
  (
    [
      ["fluency", "more", FLUENCY_THEMES],
      ["pronunciation", "read", READING_THEMES],
    ] as const
  ).flatMap(([category, prefix, themes]) => {
    const written = SPOKEN_TOPICS.filter((t) => t.category === category && (t.group === group || t.group === "all"));
    return themes.slice(0, TOPICS_PER_TAB - written.length).map(([id, topic, description, image, lines]) => ({
      id: `role-${prefix}-${group}-${id}`,
      topic,
      description,
      image,
      category,
      group: group as RoleGroup,
      questions: lines(words),
    }));
  }),
);

export const ROLE_TOPICS: RoleTopic[] = [...SPOKEN_TOPICS, ...MORE_TOPICS, ...GRAMMAR_TOPICS, ...VOCABULARY_TOPICS];

/** The topics one role sees: 20 on each of its tabs. */
export function topicsForRole(roleId: string): RoleTopic[] {
  const group = jobRole(roleId)?.group;
  // A role without a group has no work of its own to ask about, so it practises the global topics.
  if (!group) {
    return SPEECH_TOPICS.flatMap((t) =>
      t.category === "coherence" || t.category === "idioms" ? [] : [{ ...t, category: t.category, group: "all" }],
    );
  }
  // The role's own topics first.
  return [...ROLE_TOPICS.filter((t) => t.group === group), ...ROLE_TOPICS.filter((t) => t.group === "all")];
}
