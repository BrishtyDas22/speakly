// Demo courses for YOUR OWN LOCAL database only (same ids as the web mock data, so the web demo
// login works against the real API). It deletes and recreates the demo users, teams and courses,
// so NEVER run it on the shared Neon database. Run from apps/api:
//   pnpm build && ALLOW_DEV_SEED=1 node dist/modules/courses/dev-seed.js
import { PrismaService } from "../../prisma/prisma.service";
import { videoUrlFor } from "./course-shapes";
import { grammarCourses } from "./grammar-library";
import { vocabularyCourses } from "./vocabulary-library";

const TEAMS = [
  { id: "t1", name: "Team Falcon", description: "Morning batch — software engineers" },
  { id: "t2", name: "Team Orion", description: "Evening batch — QA & support" },
  { id: "t3", name: "Team Nova", description: "New joiners, first 3 months" },
];

const USERS = [
  { id: "u1", name: "Nusrat Jahan", email: "user@demo.com", teamId: "t1", role: "user" as const },
  { id: "u2", name: "Rahim Uddin", email: "rahim.uddin@example.com", teamId: "t2", role: "user" as const },
  { id: "u3", name: "Tanvir Hasan", email: "tanvir.hasan@example.com", teamId: "t3", role: "user" as const },
  { id: "a1", name: "Farhan Kabir", email: "admin@demo.com", teamId: null, role: "admin" as const },
];

interface SeedTopic {
  id: string;
  title: string;
  questions: string[];
}
interface SeedLesson {
  id: string;
  title: string;
  video?: { youtubeId: string; title: string };
  notes?: string;
  topics: SeedTopic[];
  gapExercise?: string;
  words?: string[];
}

const about = (subject: string) => [
  `Tell me about ${subject}.`,
  `Why is ${subject} important to you?`,
  `Give an example related to ${subject}.`,
];
const topic = (id: string, title: string, questions?: string[]): SeedTopic => ({
  id,
  title,
  questions: questions ?? about(title.toLowerCase()),
});

const COURSES: {
  id: string;
  name: string;
  description: string;
  source: "ai" | "composed";
  userIds: string[];
  teamIds: string[];
  lessons: SeedLesson[];
}[] = [
  {
    id: "c1",
    name: "Job Interview Essentials",
    description: "Answer the most common interview questions clearly and confidently.",
    source: "ai",
    userIds: [],
    teamIds: ["t1"],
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
    source: "composed",
    userIds: ["u1"],
    teamIds: [],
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
    source: "ai",
    userIds: [],
    teamIds: ["t2"],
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
  ...grammarCourses(),
  ...vocabularyCourses(),
];

async function seed(prisma: PrismaService): Promise<void> {
  // Only what this script made, found by its fixed ids. Re-running starts from the same demo data.
  await prisma.course.deleteMany({ where: { id: { in: COURSES.map((c) => c.id) } } });
  await prisma.user.deleteMany({ where: { id: { in: USERS.map((u) => u.id) } } });
  await prisma.team.deleteMany({ where: { id: { in: TEAMS.map((t) => t.id) } } });

  await prisma.team.createMany({ data: TEAMS });
  for (const u of USERS) {
    await prisma.user.create({ data: u }); // no AuthAccount, so it cannot be used to log in
  }
  for (const c of COURSES) {
    await prisma.course.create({
      data: {
        id: c.id,
        name: c.name,
        description: c.description,
        source: c.source,
        userAssignments: { create: c.userIds.map((userId) => ({ userId })) },
        teamAssignments: { create: c.teamIds.map((teamId) => ({ teamId })) },
        lessons: {
          create: c.lessons.map((l, position) => ({
            id: l.id,
            position,
            title: l.title,
            videoUrl: l.video ? videoUrlFor(l.video.youtubeId) : null,
            videoTitle: l.video?.title ?? null,
            notes: l.notes ?? null,
            topics: {
              create: l.topics.map((t, tPosition) => ({
                id: t.id,
                position: tPosition,
                title: t.title,
                questions: t.questions,
              })),
            },
            gapExercise: l.gapExercise ? { create: { text: l.gapExercise } } : undefined,
            wordPractice: l.words?.length ? { create: { words: l.words } } : undefined,
          })),
        },
      },
    });
  }
  process.stdout.write(
    `Seeded ${TEAMS.length} teams, ${USERS.length} users (user@demo.com, admin@demo.com) and ${COURSES.length} courses.\n`,
  );
}

async function main(): Promise<void> {
  if (process.env.ALLOW_DEV_SEED !== "1") throw new Error("Refusing to seed: set ALLOW_DEV_SEED=1.");
  const prisma = new PrismaService();
  try {
    await seed(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

void main();
