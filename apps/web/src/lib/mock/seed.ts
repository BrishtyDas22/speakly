import { grammarCourses } from "@/app/app/courses/_data/grammar-library";
import { vocabularyCourses } from "@/app/app/courses/_data/vocabulary-library";
import type { Course, Db, Report, RoleplayChat, Team, User } from "../types";
import { ALL_ANSWER_TEMPLATES, AI_ACKS, ROLEPLAY_SCENARIOS, SPEECH_TOPICS } from "./content";
import { between, makeReport, mulberry32, pick, templateToText, type Rng } from "./generate";

const DAY = 86_400_000;
const daysAgo = (d: number, now: number) => new Date(now - d * DAY).toISOString();

const PALETTE = ["#7f4fff", "#ff6b4a", "#10b981", "#0ea5e9", "#f59e0b", "#ec4899", "#6366f1", "#14b8a6"];

export const DEMO_USER_EMAIL = "user@demo.com";
export const DEMO_ADMIN_EMAIL = "admin@demo.com";

const NAMES = [
  "Nusrat Jahan",
  "Rahim Uddin",
  "Tanvir Hasan",
  "Sumaiya Akter",
  "Arif Chowdhury",
  "Farzana Rahman",
  "Imran Hossain",
  "Mehnaz Kabir",
  "Sabbir Ahmed",
  "Tasnim Ferdous",
  "Rakib Islam",
  "Jannatul Mawa",
  "Shakil Mahmud",
  "Anika Tabassum",
  "Naimur Rahman",
  "Lamia Siddique",
  "Fahim Shahriar",
  "Riya Das",
  "Ashik Billah",
  "Mim Chowdhury",
  "Zarif Hasan",
  "Priyanka Saha",
  "Omar Faruk",
  "Tahmina Sultana",
];

const TEAMS: Team[] = [
  { id: "t1", name: "Team Falcon", description: "Morning batch — software engineers" },
  { id: "t2", name: "Team Orion", description: "Evening batch — QA & support" },
  { id: "t3", name: "Team Nova", description: "New joiners, first 3 months" },
];

function q3(subject: string): string[] {
  return [`Tell me about ${subject}.`, `Why is ${subject} important to you?`, `Give an example related to ${subject}.`];
}

const topic = (id: string, title: string, questions?: string[]) => ({
  id,
  title,
  questions: questions ?? q3(title.toLowerCase()),
});

function buildCourses(now: number): Course[] {
  return [
    {
      id: "c1",
      name: "Job Interview Essentials",
      description: "Answer the most common interview questions clearly and confidently.",
      createdAt: daysAgo(60, now),
      builtWith: "ai",
      assignedUserIds: [],
      assignedTeamIds: ["t1"],
      lessons: [
        {
          id: "c1l1",
          title: "Introducing yourself",
          video: { youtubeId: "03S22a4K18I", title: "‘Every Time’ and the Simple Present" },
          topics: [
            topic("c1t1", "Tell me about yourself", [
              "Can you briefly introduce yourself?",
              "What do you do in your current role?",
              "What are you looking for in your next job?",
            ]),
            topic("c1t2", "Strengths and weaknesses", [
              "What is your greatest strength?",
              "Tell me about a weakness you are working on.",
              "How would your colleagues describe you?",
            ]),
          ],
        },
        {
          id: "c1l2",
          title: "Talking about experience",
          video: { youtubeId: "EYi-RNiaZxw", title: "Simple Past vs Present Perfect" },
          topics: [
            topic("c1t3", "A project you're proud of", [
              "Describe a project you are proud of.",
              "What was your role in that project?",
              "What would you do differently next time?",
            ]),
            topic("c1t4", "Working in a team", [
              "How do you usually work with a team?",
              "Describe a time you helped a teammate.",
              "How do you deal with a difficult colleague?",
            ]),
          ],
        },
        {
          id: "c1l3",
          title: "Closing the interview",
          video: { youtubeId: "WJoeq-qJ_X4", title: "Common Structures for Future Plans" },
          topics: [
            topic("c1t5", "Questions for the interviewer", [
              "What questions would you ask the interviewer?",
              "Why is it important to ask questions?",
              "How would you end the interview politely?",
            ]),
            topic("c1t6", "Salary and expectations", [
              "What are your salary expectations?",
              "When would you be able to start?",
              "Where do you see yourself in five years?",
            ]),
          ],
        },
      ],
    },
    {
      id: "c2",
      name: "Everyday Conversations",
      description: "Small talk, shopping and getting around — the English you use every day.",
      createdAt: daysAgo(45, now),
      builtWith: "composed",
      assignedUserIds: ["u1"],
      assignedTeamIds: [],
      lessons: [
        {
          id: "c2l1",
          title: "Small talk",
          topics: [topic("c2t1", "Weather and weekends"), topic("c2t2", "Hobbies and free time")],
        },
        {
          id: "c2l2",
          title: "Out and about",
          topics: [topic("c2t3", "Shopping for clothes"), topic("c2t4", "Asking for directions")],
        },
        {
          id: "c2l3",
          title: "Food and dining",
          topics: [topic("c2t5", "Ordering food"), topic("c2t6", "Cooking at home")],
        },
      ],
    },
    {
      id: "c3",
      name: "IELTS Speaking Part 2 Booster",
      description: "Structure a 2-minute long turn with confidence.",
      createdAt: daysAgo(20, now),
      builtWith: "ai",
      assignedUserIds: [],
      assignedTeamIds: ["t2"],
      lessons: [
        {
          id: "c3l1",
          title: "Describing people",
          topics: [topic("c3t1", "A person who inspired you"), topic("c3t2", "A good friend")],
        },
        {
          id: "c3l2",
          title: "Describing places",
          topics: [topic("c3t3", "A place you want to visit"), topic("c3t4", "Your favourite room")],
        },
      ],
    },
    ...grammarCourses(daysAgo(30, now)),
    ...vocabularyCourses(daysAgo(30, now)),
  ];
}

function userReports(
  rng: Rng,
  user: User,
  count: number,
  start: number,
  end: number,
  now: number,
  startIdx: number,
): Report[] {
  const reports: Report[] = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 1 : i / (count - 1);
    const band = start + (end - start) * t;
    const age = Math.round(85 - t * 83 + between(rng, -1, 1));
    const isRole = rng() < 0.35;
    if (isRole) {
      const s = pick(rng, ROLEPLAY_SCENARIOS);
      reports.push(
        makeReport({
          rng,
          id: `r${startIdx + i}`,
          userId: user.id,
          type: "roleplay",
          topic: s.scenario,
          date: daysAgo(age, now),
          band,
          questions: s.questions,
          answered: s.questions.map(() => true),
          templates: s.answers,
          samples: s.samples,
        }),
      );
    } else {
      const s = pick(rng, SPEECH_TOPICS);
      reports.push(
        makeReport({
          rng,
          id: `r${startIdx + i}`,
          userId: user.id,
          type: "speech",
          topic: s.topic,
          date: daysAgo(age, now),
          band,
          questions: s.questions,
          answered: s.questions.map(() => true),
          templates: s.answers,
        }),
      );
    }
  }
  return reports;
}

function chatFromScenario(
  id: string,
  userId: string,
  s: (typeof ROLEPLAY_SCENARIOS)[number],
  answered: number,
  ended: boolean,
  createdAt: string,
  reportId?: string,
): RoleplayChat {
  const messages: RoleplayChat["messages"] = [];
  for (let i = 0; i < s.questions.length; i++) {
    if (i > answered) break;
    const prefix = i > 0 ? `${AI_ACKS[i % AI_ACKS.length]} ` : "";
    messages.push({ id: `${id}_ai${i}`, from: "ai", text: prefix + s.questions[i], questionIndex: i });
    if (i < answered) {
      messages.push({
        id: `${id}_u${i}`,
        from: "user",
        audioUrl: null,
        durationSec: 18 + ((i * 7) % 20),
        transcript: templateToText(s.answers[i % s.answers.length]),
        questionIndex: i,
      });
    }
  }
  if (ended && answered === s.questions.length) {
    messages.push({ id: `${id}_end`, from: "ai", text: "Thank you — that's all my questions! Here's your feedback." });
  }
  return {
    id,
    userId,
    scenario: s.scenario,
    createdAt,
    questions: s.questions,
    sampleAnswers: s.samples,
    answeredCount: answered,
    messages,
    ended,
    reportId,
  };
}

export function buildSeed(): Db {
  const rng = mulberry32(20261207);
  const now = Date.now();
  const teams = TEAMS.map((t) => ({ ...t }));
  const courses = buildCourses(now);

  const users: User[] = NAMES.map((name, i) => {
    const [first, last] = name.toLowerCase().split(" ");
    return {
      id: `u${i + 1}`,
      name,
      email: i === 0 ? DEMO_USER_EMAIL : `${first}.${last}@example.com`,
      role: "user",
      teamId: i === 0 ? "t1" : i % 7 === 6 ? null : teams[i % 3].id,
      joinedAt: daysAgo(90 + Math.round(rng() * 40), now),
      avatarColor: PALETTE[i % PALETTE.length],
    };
  });
  users.push({
    id: "a1",
    name: "Farhan Kabir",
    email: DEMO_ADMIN_EMAIL,
    role: "admin",
    teamId: null,
    joinedAt: daysAgo(200, now),
    avatarColor: "#17142e",
  });

  let reports: Report[] = [];
  let idx = 1;
  users.forEach((u, i) => {
    if (u.role !== "user" || i === 0) return;
    const count = 2 + Math.floor(rng() * 10);
    const start = roundHalf(between(rng, 3.5, 5.5));
    const end = roundHalf(Math.min(8, start + between(rng, -0.5, 2)));
    reports = reports.concat(userReports(rng, u, count, start, end, now, idx));
    idx += count;
  });

  // ---- Demo user (u1): richer, hand-shaped history ----
  const demo = users[0];
  const demoReports = userReports(rng, demo, 6, 4.5, 5.5, now, 900).map((r) => ({ ...r }));
  // Course sessions
  const c1 = courses[0];
  const c2 = courses[1];
  const courseReport = (
    id: string,
    courseId: string,
    t: { id: string; title: string; questions: string[] },
    band: number,
    age: number,
  ) =>
    makeReport({
      rng,
      id,
      userId: demo.id,
      type: "course",
      topic: t.title,
      date: daysAgo(age, now),
      band,
      questions: t.questions,
      answered: t.questions.map(() => true),
      templates: ALL_ANSWER_TEMPLATES.slice(age % 6),
      courseId,
      topicId: t.id,
    });
  demoReports.push(courseReport("r950", "c1", c1.lessons[0].topics[0], 5.0, 12));
  demoReports.push(courseReport("r951", "c1", c1.lessons[0].topics[1], 5.5, 9));
  demoReports.push(courseReport("r952", "c1", c1.lessons[1].topics[0], 5.5, 6));
  demoReports.push(courseReport("r953", "c2", c2.lessons[0].topics[0], 6.0, 4));

  // Role Play: one complete, one ended early (incomplete), one still open
  const [job, restaurant, airport] = ROLEPLAY_SCENARIOS;
  demoReports.push(
    makeReport({
      rng,
      id: "r960",
      userId: demo.id,
      type: "roleplay",
      topic: job.scenario,
      date: daysAgo(2, now),
      band: 6.0,
      questions: job.questions,
      answered: job.questions.map(() => true),
      templates: job.answers,
      samples: job.samples,
    }),
  );
  demoReports.push(
    makeReport({
      rng,
      id: "r961",
      userId: demo.id,
      type: "roleplay",
      topic: restaurant.scenario,
      date: daysAgo(1, now),
      band: 6.0,
      questions: restaurant.questions,
      answered: [true, true, false, false],
      templates: restaurant.answers,
      samples: restaurant.samples,
    }),
  );
  demoReports.sort((a, b) => a.date.localeCompare(b.date));
  reports = reports.concat(demoReports);

  const chats: RoleplayChat[] = [
    chatFromScenario("ch1", demo.id, job, job.questions.length, true, daysAgo(2, now), "r960"),
    chatFromScenario("ch2", demo.id, restaurant, 2, true, daysAgo(1, now), "r961"),
    chatFromScenario("ch3", demo.id, airport, 1, false, new Date(now - 3 * 3_600_000).toISOString()),
  ];

  return { users, teams, courses, reports, chats };
}

function roundHalf(x: number) {
  return Math.round(x * 2) / 2;
}
