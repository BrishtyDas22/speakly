/*
 * Vocabulary topics of "My role": every role group practises the same 20 themes, asked about its own work.
 */
import type { RoleGroup } from "../job-roles";

/** The words of one role group's work, put into the questions below. */
export interface RoleWords {
  work: string;
  product: string;
  problem: string;
  tool: string;
  meeting: string;
  message: string;
  customer: string;
  colleague: string;
  risk: string;
  skill: string;
}

export const ROLE_WORDS: Record<RoleGroup, RoleWords> = {
  engineering: {
    work: "writing software",
    product: "your application",
    problem: "a difficult bug",
    tool: "development tools",
    meeting: "a daily standup",
    message: "a code review comment",
    customer: "a product owner",
    colleague: "another developer",
    risk: "a system failure",
    skill: "a new programming skill",
  },
  quality: {
    work: "testing software",
    product: "the product you test",
    problem: "a serious defect",
    tool: "testing tools",
    meeting: "a release meeting",
    message: "a bug report",
    customer: "a release manager",
    colleague: "a developer",
    risk: "a bad release",
    skill: "a new testing skill",
  },
  business: {
    work: "working with clients",
    product: "the solution you offer",
    problem: "an unclear requirement",
    tool: "business tools",
    meeting: "a client meeting",
    message: "a proposal email",
    customer: "a client",
    colleague: "a teammate in another department",
    risk: "losing a deal",
    skill: "a new business skill",
  },
  leadership: {
    work: "leading a team",
    product: "the projects you lead",
    problem: "a delayed project",
    tool: "planning tools",
    meeting: "a review meeting",
    message: "a message to your team",
    customer: "a senior stakeholder",
    colleague: "a team lead",
    risk: "a project failing",
    skill: "a new leadership skill",
  },
  security: {
    work: "protecting systems",
    product: "the systems you protect",
    problem: "a security incident",
    tool: "security tools",
    meeting: "an incident meeting",
    message: "a warning email",
    customer: "a system owner",
    colleague: "an analyst",
    risk: "a data leak",
    skill: "a new security skill",
  },
  design: {
    work: "designing screens",
    product: "your latest design",
    problem: "a confusing screen",
    tool: "design tools",
    meeting: "a design review",
    message: "design feedback",
    customer: "a user",
    colleague: "a developer",
    risk: "users giving up",
    skill: "a new design skill",
  },
  people: {
    work: "supporting employees",
    product: "the programmes you run",
    problem: "an unhappy employee",
    tool: "people tools",
    meeting: "an interview",
    message: "an email to all staff",
    customer: "a new joiner",
    colleague: "a manager",
    risk: "good people leaving",
    skill: "a new people skill",
  },
  operations: {
    work: "running the office",
    product: "the services you provide",
    problem: "a late payment",
    tool: "office tools",
    meeting: "a monthly meeting",
    message: "a request email",
    customer: "a vendor",
    colleague: "a colleague from accounts",
    risk: "a costly mistake",
    skill: "a new office skill",
  },
};

/** [id, title, description, photo keywords, questions]. */
export const VOCABULARY_THEMES: [string, string, string, string, (w: RoleWords) => [string, string, string]][] = [
  [
    "tasks",
    "Daily tasks",
    "Name what you do all day.",
    "desk,checklist",
    (w) => [
      `Describe a normal day of ${w.work} from start to finish.`,
      `Explain which part of ${w.work} takes most of your time and why.`,
      `Tell what makes a day of ${w.work} a good one.`,
    ],
  ],
  [
    "tools",
    "Tools",
    "Say what you use and what it is good for.",
    "tools,table",
    (w) => [
      `Describe the ${w.tool} you use most and what each one does.`,
      `Compare two ${w.tool} you know.`,
      `Explain which of your ${w.tool} you would replace and why.`,
    ],
  ],
  [
    "problems",
    "Problems and fixes",
    "Describe what went wrong and how it was solved.",
    "puzzle,key",
    (w) => [
      `Describe ${w.problem} you have seen and how it started.`,
      `Explain the steps you take to solve ${w.problem}.`,
      `Tell how you would stop ${w.problem} from happening again.`,
    ],
  ],
  [
    "meetings",
    "Meetings",
    "Use the words of discussion and agreement.",
    "meeting,table",
    (w) => [
      `Describe what happens in ${w.meeting}.`,
      `Explain how you disagree politely in ${w.meeting}.`,
      `Tell what you would change about ${w.meeting}.`,
    ],
  ],
  [
    "messages",
    "Writing to people",
    "Explain a message clearly and politely.",
    "envelope,keyboard",
    (w) => [
      `Say what you would write in ${w.message}.`,
      `Explain how you keep ${w.message} clear and polite.`,
      `Describe ${w.message} that was misunderstood and what happened.`,
    ],
  ],
  [
    "deadlines",
    "Deadlines and time",
    "Talk about delay, speed and priority.",
    "clock,calendar",
    (w) => [
      `Describe a tight deadline you had while ${w.work}.`,
      `Explain how you decide what to do first.`,
      `Tell ${w.customer} that something will be late and why.`,
    ],
  ],
  [
    "teamwork",
    "Teamwork",
    "Say how people work together.",
    "team,hands",
    (w) => [
      `Describe how you work with ${w.colleague}.`,
      `Explain what makes ${w.colleague} easy to work with.`,
      `Tell about a time you helped ${w.colleague}.`,
    ],
  ],
  [
    "feedback",
    "Feedback",
    "Praise and correct with care.",
    "chat,note",
    (w) => [
      `Describe useful feedback you received about ${w.work}.`,
      `Explain how you would give ${w.colleague} difficult feedback.`,
      `Tell how you react when someone criticises ${w.product}.`,
    ],
  ],
  [
    "customers",
    "People you serve",
    "Describe what people need and expect.",
    "handshake,office",
    (w) => [
      `Describe what ${w.customer} usually expects from you.`,
      `Explain how you calm ${w.customer} who is not satisfied.`,
      `Tell what makes ${w.customer} easy or hard to work with.`,
    ],
  ],
  [
    "quality",
    "Quality of work",
    "Say how good something is, and why.",
    "medal,star",
    (w) => [
      `Describe what good ${w.work} looks like.`,
      `Explain the strengths and weaknesses of ${w.product}.`,
      `Tell how you check your own work.`,
    ],
  ],
  [
    "planning",
    "Planning",
    "Talk about goals, steps and order.",
    "map,pencil",
    (w) => [
      `Explain how you plan a week of ${w.work}.`,
      `Describe a goal you have for ${w.product}.`,
      `Tell what you do when a plan changes suddenly.`,
    ],
  ],
  [
    "learning",
    "Learning new things",
    "Describe progress and practice.",
    "books,lamp",
    (w) => [
      `Describe how you learned ${w.skill}.`,
      `Explain which skill you want next and how you will get it.`,
      `Tell how you would teach ${w.skill} to a new person.`,
    ],
  ],
  [
    "changes",
    "Changes",
    "Describe what is new and what is different.",
    "arrows,road",
    (w) => [
      `Describe a change in the way you do ${w.work}.`,
      `Explain who was affected by that change and how.`,
      `Tell what you would improve in ${w.product} now.`,
    ],
  ],
  [
    "decisions",
    "Decisions",
    "Give reasons for a choice.",
    "crossroads,sign",
    (w) => [
      `Describe a decision you made about ${w.product}.`,
      `Explain the options you had and why you chose one.`,
      `Tell how you would defend that choice to ${w.customer}.`,
    ],
  ],
  [
    "risks",
    "Risks and safety",
    "Say what could go wrong.",
    "warning,shield",
    (w) => [
      `Describe how ${w.risk} could happen.`,
      `Explain what you do to prevent ${w.risk}.`,
      `Tell ${w.customer} how serious that risk is.`,
    ],
  ],
  [
    "success",
    "Success stories",
    "Talk about results you are proud of.",
    "trophy,flag",
    (w) => [
      `Describe your best result in ${w.work}.`,
      `Explain what made it difficult and how you managed.`,
      `Tell how ${w.customer} benefited from it.`,
    ],
  ],
  [
    "pressure",
    "Stress and pressure",
    "Name feelings and ways to cope.",
    "storm,sea",
    (w) => [
      `Describe a stressful moment while ${w.work}.`,
      `Explain how you stay calm when ${w.problem} appears.`,
      `Tell how a team can reduce pressure.`,
    ],
  ],
  [
    "explaining",
    "Explaining things simply",
    "Put hard ideas in clear words.",
    "whiteboard,marker",
    (w) => [
      `Explain ${w.work} to someone who has never heard of it.`,
      `Describe ${w.product} in simple words.`,
      `Tell ${w.customer} what ${w.problem} means for them.`,
    ],
  ],
  [
    "resources",
    "Money and resources",
    "Talk about cost, value and need.",
    "coins,chart",
    (w) => [
      `Describe what you need to do ${w.work} well.`,
      `Explain why one of your ${w.tool} is worth its cost.`,
      `Tell how you would save time or money.`,
    ],
  ],
  [
    "future",
    "The future of your work",
    "Predict and hope.",
    "horizon,sunrise",
    (w) => [
      `Describe how ${w.work} may change in ten years.`,
      `Explain which skills will matter most then.`,
      `Tell what you hope ${w.product} will become.`,
    ],
  ],
];
