/*
 * Grammar topics of "My role": every role group practises the same 20 grammar points, with questions about its own work.
 */
import type { RoleGroup } from "../job-roles";

/** [id, title, description, photo keywords]. The order is the order of each group's question list below. */
export const GRAMMAR_POINTS = [
  ["tenses", "Tenses", "Move between present, past and future.", "clock,sun"],
  ["conditionals", "Conditionals", "Say what happens if something else happens.", "crossroads,sign"],
  ["modals", "Modal verbs", "Advise, ask and say what must be done.", "compass,hand"],
  ["passive", "Passive voice", "Say what is done when the doer matters less.", "factory,machine"],
  ["reported", "Reported speech", "Tell others what someone said or asked.", "chat,phone"],
  ["articles", "Articles and quantifiers", "Use a, an, the, some and any.", "shelf,jars"],
  ["prepositions", "Prepositions", "Use in, on, at, for, to and with correctly.", "map,pin"],
  ["comparison", "Degrees of comparison", "Compare two or more things.", "scale,balance"],
  ["relative", "Relative clauses", "Join ideas with who, which and where.", "chain,link"],
  ["gerunds", "Gerunds and infinitives", "Choose between doing and to do.", "steps,run"],
  ["agreement", "Subject-verb agreement", "Match the verb with its subject.", "team,check"],
  ["questions", "Question forms", "Ask direct and polite questions.", "question,chat"],
  ["there-is", "There is and there are", "Say what exists and where it is.", "room,window"],
  ["instructions", "Instructions", "Tell someone what to do, step by step.", "recipe,list"],
  ["negatives", "Negative sentences", "Say no, not, never and nothing correctly.", "stop,barrier"],
  ["plurals", "Plurals and countable nouns", "Count things correctly.", "boxes,market"],
  ["pronouns", "Pronouns", "Use he, she, they, it and their forms.", "friends,group"],
  ["adjectives", "Adjectives and adverbs", "Say how things are and how they are done.", "palette,brush"],
  ["linking", "Linking words", "Use because, although, so and however.", "bridge,river"],
  ["wishes", "Wishes and regrets", "Say what you wish and what you should have done.", "star,sky"],
] as const;

type Three = [string, string, string];

export const ROLE_GRAMMAR_QUESTIONS: Record<RoleGroup, Three[]> = {
  engineering: [
    [
      "Describe what you usually do when you start working on a new task.",
      "Tell us what you finished last week and what you are building now.",
      "Explain what you will work on next month.",
    ],
    [
      "Explain what you will do if the server goes down tonight.",
      "Describe what you would change if you could rebuild your project.",
      "Tell what would have happened if you had not tested your last change.",
    ],
    [
      "Explain what a new developer should do on the first day.",
      "Describe what must never be done on a live system.",
      "Ask a teammate politely to review your code and say when you might need it.",
    ],
    [
      "Explain how code is reviewed and released in your team.",
      "Describe how a bug is found and fixed.",
      "Tell how passwords and keys are protected in your project.",
    ],
    [
      "Report what your lead said in the last standup.",
      "Tell what a client asked your team to change.",
      "Report the advice a senior developer gave you.",
    ],
    [
      "Describe the tools on your computer and why you use them.",
      "Explain the last bug you fixed and the cause of it.",
      "Talk about some problems and any risks in your current task.",
    ],
    [
      "Explain where your code is stored and how it gets to the server.",
      "Describe who you work with and on which parts of the system.",
      "Tell what you are responsible for and when your work is due.",
    ],
    [
      "Compare two programming languages you know.",
      "Explain which is the hardest part of your project and why.",
      "Compare your code today with the code you wrote a year ago.",
    ],
    [
      "Describe a teammate who helps you and the things that person does well.",
      "Explain a tool which saves you a lot of time.",
      "Tell about a project where you learned something important.",
    ],
    [
      "Talk about tasks you enjoy doing and tasks you avoid.",
      "Explain what you decided to learn and why you want to learn it.",
      "Describe something you stopped doing to write better code.",
    ],
    [
      "Explain what each person in your team does every day.",
      "Describe how your application works when a user logs in.",
      "Talk about the problems that one of your services has.",
    ],
    [
      "Ask a client at least four questions about a new feature.",
      "Ask your lead politely about a deadline and the priority.",
      "Ask a user who found a bug what happened before it.",
    ],
    [
      "Describe what there is in your project folder.",
      "Explain what bugs or risks there are in your current work.",
      "Tell what there is to do before the next release.",
    ],
    [
      "Tell a new developer how to run your project on their computer.",
      "Give steps for finding the cause of an error.",
      "Explain to a teammate how to undo a bad change.",
    ],
    [
      "Talk about things you never do on a live server.",
      "Describe a bug that did not appear on your computer.",
      "Explain what your application cannot do yet.",
    ],
    [
      "Describe the screens, files and tables in your project.",
      "Explain how much time and how many people a new feature needs.",
      "Tell what information and advice you need before starting a task.",
    ],
    [
      "Describe how you and a colleague divided a task and what each did.",
      "Explain a problem you solved by yourself.",
      "Talk about your team and their strengths.",
    ],
    [
      "Describe what clean code looks like and how you write it.",
      "Explain how quickly your application responds and why it matters.",
      "Talk about a meeting that was useful and one that was boring.",
    ],
    [
      "Explain why you chose a solution although it had a weakness.",
      "Describe the good and bad sides of working from home as a developer.",
      "Tell why a release was late and what the result was.",
    ],
    [
      "Say what you wish were different in your codebase.",
      "Describe a technical decision you regret and what you should have done.",
      "Explain what you would learn if you had one free day every week.",
    ],
  ],
  quality: [
    [
      "Describe what you usually check before a release.",
      "Tell what you tested last week and what you are testing now.",
      "Explain how testing will change in your project next month.",
    ],
    [
      "Explain what you will do if you find a serious bug just before release.",
      "Describe what you would automate if you had more time.",
      "Tell what would have happened if a bug you found had reached users.",
    ],
    [
      "Explain what a developer should write when fixing a bug.",
      "Describe what must be checked before every release.",
      "Ask a developer politely to look at a defect again.",
    ],
    [
      "Explain how a defect is reported and closed.",
      "Describe how test cases are written and reviewed.",
      "Tell how a release is approved in your team.",
    ],
    [
      "Report what a developer said about your last bug.",
      "Tell what your manager asked you to test.",
      "Report a complaint that a user made.",
    ],
    [
      "Describe a test environment and the data you need in it.",
      "Explain an issue you found and the steps to see it.",
      "Talk about some risks and any gaps in your testing.",
    ],
    [
      "Explain in which order you test and on which devices.",
      "Describe how a ticket moves from one stage to the next.",
      "Tell who you report to and when you send your results.",
    ],
    [
      "Compare manual testing with automated testing.",
      "Explain which kind of bug is the most dangerous and why.",
      "Compare the quality of two releases you know.",
    ],
    [
      "Describe a bug that was hard to reproduce and where it happened.",
      "Explain a tool which helps you to test.",
      "Tell about a colleague who finds problems others miss.",
    ],
    [
      "Talk about checks you enjoy doing and checks you find tiring.",
      "Explain what you plan to improve in your testing.",
      "Describe something your team should stop doing.",
    ],
    [
      "Explain what each tester in your team does.",
      "Describe what happens when a test fails.",
      "Talk about one of the features that has many defects.",
    ],
    [
      "Ask a developer at least four questions about a fix.",
      "Ask your manager politely whether the release can wait.",
      "Ask a user questions to understand a problem.",
    ],
    [
      "Describe what there is in your test environment.",
      "Explain what open defects there are now.",
      "Tell what risk there is in releasing today.",
    ],
    [
      "Tell a new tester how to report a bug.",
      "Give steps for testing a password reset.",
      "Explain to a developer how to reproduce a crash.",
    ],
    [
      "Talk about checks that you never skip.",
      "Describe a bug that nobody could reproduce.",
      "Explain what your tests do not cover.",
    ],
    [
      "Describe how many cases and bugs you handle in a week.",
      "Explain what evidence and information you attach to a report.",
      "Talk about how much time your regression tests take.",
    ],
    [
      "Describe how a developer and you solve a disagreement about a bug.",
      "Explain a check you designed yourself.",
      "Talk about your users and what annoys them.",
    ],
    [
      "Describe a good bug report and how it is written.",
      "Explain how carefully you test a payment page.",
      "Talk about a release that was stressful and why you were worried.",
    ],
    [
      "Explain why you blocked a release although others wanted it.",
      "Describe the good and bad sides of automated tests.",
      "Tell why a bug was missed and what the team did after that.",
    ],
    [
      "Say what you wish developers did before sending work to you.",
      "Describe a bug you missed and what you should have done.",
      "Explain what you would change if you led the quality team.",
    ],
  ],
  business: [
    [
      "Describe what you usually do before a client meeting.",
      "Tell what you delivered last month and what you are preparing now.",
      "Explain what your client will need next year.",
    ],
    [
      "Explain what you will do if a client rejects your proposal.",
      "Describe what you would offer a client with a very small budget.",
      "Tell what would have happened if you had asked more questions in a past project.",
    ],
    [
      "Explain what a client should prepare before a requirement meeting.",
      "Describe what you can and cannot promise a client.",
      "Ask a client politely for more time and give reasons.",
    ],
    [
      "Explain how a requirement is collected and approved.",
      "Describe how a proposal is prepared in your company.",
      "Tell how feedback from clients is handled.",
    ],
    [
      "Report what a client told you in the last meeting.",
      "Tell what your manager asked you to include in a proposal.",
      "Report a concern that a stakeholder raised.",
    ],
    [
      "Describe a client you work with and the business they run.",
      "Explain an opportunity you see and the value of it.",
      "Talk about some risks and any assumptions in a project.",
    ],
    [
      "Explain at which stage a project is and what it depends on.",
      "Describe who you negotiate with and about what.",
      "Tell when a proposal is due and to whom you send it.",
    ],
    [
      "Compare two solutions you could offer a client.",
      "Explain who your most demanding client was and why.",
      "Compare selling to a new client with keeping an old one.",
    ],
    [
      "Describe a client who was happy and the thing that pleased them.",
      "Explain a product which your company offers.",
      "Tell about a market where you see growth.",
    ],
    [
      "Talk about the parts of your job you enjoy and dislike.",
      "Explain what you hope to achieve this quarter.",
      "Describe how you avoid misunderstanding a client.",
    ],
    [
      "Explain what each stakeholder expects from a project.",
      "Describe how your company finds new clients.",
      "Talk about one of the services that sells best.",
    ],
    [
      "Ask a new client at least four questions about their business.",
      "Ask politely about the budget and the deadline.",
      "Ask a user how they do a task today.",
    ],
    [
      "Describe what there is in a good proposal.",
      "Explain what chances there are in your market.",
      "Tell what concerns there are in a current project.",
    ],
    [
      "Tell a new colleague how to prepare for a client meeting.",
      "Give steps for writing down a requirement.",
      "Explain to a client how to send a change request.",
    ],
    [
      "Talk about promises you never make to a client.",
      "Describe a meeting where nothing was decided.",
      "Explain what your solution does not include.",
    ],
    [
      "Describe how many meetings and reports you have in a week.",
      "Explain how much money and how many people a solution needs.",
      "Talk about the research and feedback you use to decide.",
    ],
    [
      "Describe how a client and their team make decisions.",
      "Explain a proposal you wrote yourself.",
      "Talk about a partner and their role in your work.",
    ],
    [
      "Describe how a good presenter speaks and behaves.",
      "Explain how clearly a requirement should be written and why.",
      "Talk about a negotiation that was difficult and how you felt.",
    ],
    [
      "Explain why you recommended a solution although it cost more.",
      "Describe the good and bad sides of fixed-price projects.",
      "Tell why a project changed and what came of it.",
    ],
    [
      "Say what you wish clients understood about software.",
      "Describe a promise you regret and what you should have said.",
      "Explain what you would do if you had a bigger budget.",
    ],
  ],
  leadership: [
    [
      "Describe how you usually plan a week for your team.",
      "Tell what your team achieved last quarter and what it is doing now.",
      "Explain where your organisation will be in three years.",
    ],
    [
      "Explain what you will do if a key person leaves in the middle of a project.",
      "Describe what you would change if you had twice the budget.",
      "Tell what would have happened if you had made a past decision later.",
    ],
    [
      "Explain what every team lead should do each week.",
      "Describe what a company must never risk to save money.",
      "Ask your board or sponsor politely for more resources.",
    ],
    [
      "Explain how priorities are decided in your organisation.",
      "Describe how a project is tracked and reported.",
      "Tell how good work is recognised in your team.",
    ],
    [
      "Report what a major client told you recently.",
      "Tell what your team asked for in the last review.",
      "Report a decision from a leadership meeting.",
    ],
    [
      "Describe a goal for your team and a way to reach it.",
      "Explain the biggest risk and the plan to reduce it.",
      "Talk about some changes and any concerns in your organisation.",
    ],
    [
      "Explain what you are accountable for and to whom.",
      "Describe how work moves from an idea to delivery and in what time.",
      "Tell what your team depends on and who it works with.",
    ],
    [
      "Compare two ways of running a project.",
      "Explain what the most important quality of a leader is.",
      "Compare your company today with how it was five years ago.",
    ],
    [
      "Describe a person who taught you to lead.",
      "Explain a decision which changed your project.",
      "Tell about a team where people work well together.",
    ],
    [
      "Talk about duties you enjoy doing and ones you delegate.",
      "Explain what you want your team to stop doing.",
      "Describe how you encourage people to speak up.",
    ],
    [
      "Explain what each team under you is responsible for.",
      "Describe how your organisation makes a large decision.",
      "Talk about one of the projects that needs attention.",
    ],
    [
      "Ask a project lead at least four questions about a delay.",
      "Ask a client politely what success means to them.",
      "Ask your team questions that help them find a solution.",
    ],
    [
      "Describe what there is on your agenda this week.",
      "Explain what challenges there are in your organisation.",
      "Tell what opportunity there is for your team.",
    ],
    [
      "Tell a new lead how to run a weekly meeting.",
      "Give your team steps for handling an urgent problem.",
      "Explain to a colleague how to give useful feedback.",
    ],
    [
      "Talk about things a leader should never do.",
      "Describe a plan that did not work.",
      "Explain what you cannot delegate to anyone.",
    ],
    [
      "Describe how many projects and people you look after.",
      "Explain how much time you spend in meetings and on planning.",
      "Talk about the advice and information you need before a decision.",
    ],
    [
      "Describe how two team members solved a conflict between themselves.",
      "Explain a decision you took yourself and why.",
      "Talk about your managers and their strengths.",
    ],
    [
      "Describe how a good leader listens and reacts.",
      "Explain how calmly you handle bad news.",
      "Talk about a change that was unpopular and how people felt.",
    ],
    [
      "Explain why you supported a plan although there was a risk.",
      "Describe the good and bad sides of remote teams.",
      "Tell why a target was missed and what you did next.",
    ],
    [
      "Say what you wish you had more time for.",
      "Describe a leadership mistake and what you should have done.",
      "Explain what you would change if you could restart your organisation.",
    ],
  ],
  security: [
    [
      "Describe what you usually check every morning.",
      "Tell what you investigated last week and what you are watching now.",
      "Explain what threats you will prepare for next year.",
    ],
    [
      "Explain what you will do if an account is hacked.",
      "Describe what you would secure first in a new company.",
      "Tell what would have happened if an attack had not been noticed.",
    ],
    [
      "Explain what every employee should do to stay safe.",
      "Describe what must happen after a data leak.",
      "Ask a team politely to update their software today.",
    ],
    [
      "Explain how access is given and removed.",
      "Describe how an incident is reported and handled.",
      "Tell how sensitive data is protected.",
    ],
    [
      "Report what a user told you about a strange email.",
      "Tell what a client asked about their security.",
      "Report the advice given after an audit.",
    ],
    [
      "Describe a phishing email and the signs of it.",
      "Explain a weakness you found and the risk it brings.",
      "Talk about some threats and any controls against them.",
    ],
    [
      "Explain what an attacker may get access to and from where.",
      "Describe who you inform during an incident and in what order.",
      "Tell what your team is responsible for.",
    ],
    [
      "Compare a strong password with a weak one.",
      "Explain which attack is the most dangerous for a company.",
      "Compare two tools you use for protection.",
    ],
    [
      "Describe a person who reported something suspicious.",
      "Explain a tool which detects attacks.",
      "Tell about a system where security matters most.",
    ],
    [
      "Talk about habits people should avoid repeating.",
      "Explain why you decided to work in security.",
      "Describe how you try to persuade people to follow rules.",
    ],
    [
      "Explain what each person in your security team does.",
      "Describe what happens when an alert appears.",
      "Talk about one of the systems that receives many attacks.",
    ],
    [
      "Ask a user at least four questions about a suspicious login.",
      "Ask a manager politely to approve a security change.",
      "Ask a vendor how they protect your data.",
    ],
    [
      "Describe what there is in an incident report.",
      "Explain what weaknesses there are in a typical office.",
      "Tell what threat there is from a lost laptop.",
    ],
    [
      "Tell a user how to check whether an email is safe.",
      "Give steps for responding to a hacked account.",
      "Explain to a colleague how to set up two-step login.",
    ],
    [
      "Talk about things nobody should share by email.",
      "Describe an alert that was not a real attack.",
      "Explain what your tools cannot detect.",
    ],
    [
      "Describe how many alerts and reports you see in a day.",
      "Explain how much data and how many accounts need protection.",
      "Talk about the evidence and information you collect.",
    ],
    [
      "Describe how users protect their accounts and where they fail.",
      "Explain a problem you traced yourself.",
      "Talk about an attacker and his or her likely goal.",
    ],
    [
      "Describe how a secure system behaves.",
      "Explain how quickly a team should respond and why.",
      "Talk about an audit that was stressful and how you felt.",
    ],
    [
      "Explain why you blocked a tool although people liked it.",
      "Describe the good and bad sides of strict security rules.",
      "Tell why an incident happened and what followed.",
    ],
    [
      "Say what you wish every user knew.",
      "Describe a security decision that should have been different.",
      "Explain what you would buy if you had a larger security budget.",
    ],
  ],
  design: [
    [
      "Describe what you usually do before you start a design.",
      "Tell what you designed last week and what you are working on now.",
      "Explain how your next design will be different.",
    ],
    [
      "Explain what you will do if a client dislikes your design.",
      "Describe what you would redesign if you had complete freedom.",
      "Tell what would have happened if you had tested a past design with users.",
    ],
    [
      "Explain what a good screen should always show.",
      "Describe what a designer must not forget on mobile.",
      "Ask a developer politely to follow your spacing.",
    ],
    [
      "Explain how a design is reviewed and approved.",
      "Describe how user research is done.",
      "Tell how a design is handed over to developers.",
    ],
    [
      "Report what a user said while testing your screen.",
      "Tell what a client asked you to change.",
      "Report the feedback from a design review.",
    ],
    [
      "Describe a screen you like and the reason for it.",
      "Explain a problem users have and an idea to solve it.",
      "Talk about some colours and any fonts you choose.",
    ],
    [
      "Explain where you put the main button and why it is on that side.",
      "Describe which tools you work in and with whom.",
      "Tell when you share a design and with which team.",
    ],
    [
      "Compare two apps you use every day.",
      "Explain which is the easiest app you know and why.",
      "Compare your first design with your latest one.",
    ],
    [
      "Describe a user who has a problem that your design solves.",
      "Explain a website which inspires you.",
      "Tell about a place where you get your ideas.",
    ],
    [
      "Talk about design tasks you love doing and ones you postpone.",
      "Explain what you want to learn next.",
      "Describe how you avoid confusing users.",
    ],
    [
      "Explain what each person in your design team does.",
      "Describe how a user moves through your app.",
      "Talk about one of the screens that needs work.",
    ],
    [
      "Ask a client at least four questions about their brand.",
      "Ask a user politely about a problem with a screen.",
      "Ask a developer whether a layout is possible.",
    ],
    [
      "Describe what there is on the home screen of an app you designed.",
      "Explain what problems there are on a website you use.",
      "Tell what space there is for improvement in your last design.",
    ],
    [
      "Tell a new designer how to start a wireframe.",
      "Give steps for running a user test.",
      "Explain to a developer how to build one of your screens.",
    ],
    [
      "Talk about mistakes you never want to repeat in a design.",
      "Describe a screen where users could not find anything.",
      "Explain what you do not like about a popular app.",
    ],
    [
      "Describe the buttons, icons and images on a screen you made.",
      "Explain how many steps and how much text a form needs.",
      "Talk about the research and feedback you collected.",
    ],
    [
      "Describe how users find their way and where they get lost.",
      "Explain something you designed by yourself.",
      "Talk about a client and his or her taste.",
    ],
    [
      "Describe how a beautiful and simple screen looks.",
      "Explain how users behave when a page loads slowly.",
      "Talk about a design that was confusing and how people felt.",
    ],
    [
      "Explain why you kept a design simple although the client wanted more.",
      "Describe the good and bad sides of dark themes.",
      "Tell why you changed a layout and what the result was.",
    ],
    [
      "Say what you wish clients knew about design.",
      "Describe a design choice you regret and what you should have done.",
      "Explain what you would design if you had a free month.",
    ],
  ],
  people: [
    [
      "Describe what you usually do when a new employee joins.",
      "Tell what you organised last month and what you are planning now.",
      "Explain what training people will need next year.",
    ],
    [
      "Explain what you will do if two employees have a conflict.",
      "Describe what you would change about hiring if you could.",
      "Tell what would have happened if a past problem had been raised earlier.",
    ],
    [
      "Explain what a new joiner should do in the first week.",
      "Describe what a manager must never say to an employee.",
      "Ask an employee politely to complete a form.",
    ],
    [
      "Explain how a candidate is interviewed and selected.",
      "Describe how leave is requested and approved.",
      "Tell how employees are trained in your company.",
    ],
    [
      "Report what a candidate said in an interview.",
      "Tell what an employee asked you about leave.",
      "Report the feedback from a training session.",
    ],
    [
      "Describe a good candidate and the skills of that person.",
      "Explain a benefit your company gives and the reason for it.",
      "Talk about some events and any activities you arrange.",
    ],
    [
      "Explain what employees are entitled to and from when.",
      "Describe whom people come to for help and about what.",
      "Tell what you are in charge of.",
    ],
    [
      "Compare online training with classroom training.",
      "Explain what the most important thing for a happy team is.",
      "Compare hiring a fresher with hiring an experienced person.",
    ],
    [
      "Describe a colleague who makes others feel welcome.",
      "Explain a training which was very useful.",
      "Tell about an office where people like to work.",
    ],
    [
      "Talk about work you enjoy doing with people and work you find hard.",
      "Explain what you hope to introduce in the company.",
      "Describe how you encourage employees to learn.",
    ],
    [
      "Explain what each person in your team looks after.",
      "Describe what happens when someone resigns.",
      "Talk about one of the policies that people often ask about.",
    ],
    [
      "Ask a candidate at least four questions about experience.",
      "Ask an employee politely how they are coping.",
      "Ask a manager what training the team needs.",
    ],
    [
      "Describe what there is in a welcome kit for a new employee.",
      "Explain what benefits there are in your company.",
      "Tell what concern there is among employees.",
    ],
    [
      "Tell a new joiner how to apply for leave.",
      "Give a candidate steps to prepare for an interview.",
      "Explain to a manager how to hold a feedback talk.",
    ],
    [
      "Talk about questions you should never ask a candidate.",
      "Describe a training that did not go well.",
      "Explain what the company does not allow.",
    ],
    [
      "Describe how many interviews and sessions you hold in a month.",
      "Explain how much leave and how many holidays people get.",
      "Talk about the advice and feedback you give to new staff.",
    ],
    [
      "Describe how a new employee and their mentor work together.",
      "Explain something you organised yourself.",
      "Talk about employees and their concerns.",
    ],
    [
      "Describe how a good trainer speaks and explains.",
      "Explain how fairly performance should be judged.",
      "Talk about an interview that was nervous for someone and why.",
    ],
    [
      "Explain why you chose a candidate although another had more experience.",
      "Describe the good and bad sides of flexible hours.",
      "Tell why someone left and what the team learned.",
    ],
    [
      "Say what you wish managers did for their teams.",
      "Describe a hiring decision that should have been different.",
      "Explain what you would offer employees if budget were not a limit.",
    ],
  ],
  operations: [
    [
      "Describe what you usually do at the start of your working day.",
      "Tell what you completed last month and what you are doing now.",
      "Explain what will keep you busy at the end of this year.",
    ],
    [
      "Explain what you will do if a payment is late.",
      "Describe what you would improve if the office had more budget.",
      "Tell what would have happened if a mistake had not been noticed.",
    ],
    [
      "Explain what staff should do to claim an expense.",
      "Describe what must be checked before money is paid.",
      "Ask a colleague politely to send a missing receipt.",
    ],
    [
      "Explain how an invoice is checked and paid.",
      "Describe how office supplies are ordered.",
      "Tell how records are kept in your office.",
    ],
    [
      "Report what a vendor told you on the phone.",
      "Tell what your manager asked you to arrange.",
      "Report a complaint from a colleague.",
    ],
    [
      "Describe a document you prepare and the use of it.",
      "Explain a problem in the office and an answer to it.",
      "Talk about some supplies and any bills you handle.",
    ],
    [
      "Explain where files are kept and who has access to them.",
      "Describe who you buy from and on what terms.",
      "Tell by which date your reports are due.",
    ],
    [
      "Compare keeping records on paper and on a computer.",
      "Explain which is the busiest time of the month and why.",
      "Compare two vendors you know.",
    ],
    [
      "Describe a colleague who helps you when work piles up.",
      "Explain a software which you use for your work.",
      "Tell about a day when everything went wrong.",
    ],
    [
      "Talk about duties you enjoy doing and ones you avoid.",
      "Explain what you want to organise better.",
      "Describe how you remember to finish everything.",
    ],
    [
      "Explain what each person in your office does.",
      "Describe what happens when a new computer is needed.",
      "Talk about one of the reports that takes the most time.",
    ],
    [
      "Ask a vendor at least four questions about a price.",
      "Ask your manager politely to approve a purchase.",
      "Ask a colleague questions about an expense.",
    ],
    [
      "Describe what there is on your desk and in your files.",
      "Explain what bills there are to pay each month.",
      "Tell what shortage there is in the office.",
    ],
    [
      "Tell a new colleague how to claim an expense.",
      "Give steps for ordering office supplies.",
      "Explain to a visitor how to reach your office.",
    ],
    [
      "Talk about payments you never make without a receipt.",
      "Describe a day when nothing arrived on time.",
      "Explain what your office does not provide.",
    ],
    [
      "Describe how many bills and requests you handle in a week.",
      "Explain how much furniture and equipment a new team needs.",
      "Talk about the information you need to make a report.",
    ],
    [
      "Describe how staff send their requests to you.",
      "Explain an error you corrected yourself.",
      "Talk about your colleagues and their needs.",
    ],
    [
      "Describe how a well organised office looks.",
      "Explain how carefully accounts must be checked.",
      "Talk about a week that was tiring and why you were exhausted.",
    ],
    [
      "Explain why you chose a vendor although the price was higher.",
      "Describe the good and bad sides of online payments.",
      "Tell why a task was delayed and what you did.",
    ],
    [
      "Say what you wish colleagues did when sending requests.",
      "Describe a mistake at work and what you should have done.",
      "Explain what you would change if you managed the office.",
    ],
  ],
};
