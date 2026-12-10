import { ieltsToCefr, ieltsToToefl, roundBand, SKILL_ORDER } from "../level";
import type { IeltsCriteria, Report, SessionType, SkillKey, SkillScore, Token } from "../types";
import { SKILL_REASONS, SKILL_TIPS } from "./content";
import { buildCefr, buildFeedback, buildFixes, buildToefl } from "./feedback";

export type Rng = () => number;

/** Small deterministic PRNG so seed data is the same on every load. */
export function mulberry32(seed: number): Rng {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = <T>(rng: Rng, arr: T[]): T => arr[Math.floor(rng() * arr.length)];
export const between = (rng: Rng, min: number, max: number) => min + rng() * (max - min);
export const uid = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 9)}`;

const TEMPLATE_RE = /\{(p|g):([^|}]+)\|([^|}]+)(?:\|([^}]+))?\}/g;

export function parseTemplate(template: string): Token[] {
  const tokens: Token[] = [];
  const pushPlain = (s: string) =>
    s
      .split(/(\s+)/)
      .filter(Boolean)
      .forEach((text) => tokens.push({ text }));
  let last = 0;
  let m: RegExpExecArray | null;
  TEMPLATE_RE.lastIndex = 0;
  while ((m = TEMPLATE_RE.exec(template))) {
    pushPlain(template.slice(last, m.index));
    if (m[1] === "p") tokens.push({ text: m[2], kind: "pron", ipa: m[3], said: m[4] ?? m[2] });
    else tokens.push({ text: m[2], kind: "grammar", correction: m[3] });
    last = TEMPLATE_RE.lastIndex;
  }
  pushPlain(template.slice(last));
  return tokens;
}

/** Template → plain text of what the user actually said. */
export function templateToText(template: string): string {
  return template.replace(TEMPLATE_RE, (_all, _k, word) => word);
}

export interface MakeReportOptions {
  rng: Rng;
  id: string;
  userId: string;
  type: SessionType;
  topic: string;
  date: string;
  band: number; // the "true" level the mock should hover around
  questions: string[];
  answered: boolean[];
  templates: string[];
  audio?: { url: string | null; durationSec: number }[];
  /** single recording for the whole session (Speech Analyzer / Course) */
  fullAudio?: { url: string | null; durationSec: number };
  samples?: string[];
  courseId?: string;
  topicId?: string;
}

export function makeReport(o: MakeReportOptions): Report {
  const { rng } = o;
  const answeredCount = o.answered.filter(Boolean).length;
  const questions = o.questions.map((q, i) => {
    const answered = o.answered[i];
    const template = o.templates[i % o.templates.length];
    return {
      question: q,
      answered,
      audioUrl: answered ? (o.audio?.[i]?.url ?? null) : null,
      durationSec: answered ? Math.round(o.audio?.[i]?.durationSec ?? between(rng, 22, 68)) : 0,
      transcript: answered ? parseTemplate(template) : [],
      ...(o.samples ? { sampleAnswer: o.samples[i] } : {}),
    };
  });
  const single = o.type !== "roleplay";
  if (single) {
    // one recording: split its length across the answers so the transcript still lines up per question
    const total = o.fullAudio?.durationSec ?? questions.reduce((s, q) => s + q.durationSec, 0);
    questions.forEach((q) => {
      q.audioUrl = null;
      q.durationSec = q.answered ? total / Math.max(1, answeredCount) : 0;
    });
  }
  const audio = single
    ? { url: o.fullAudio?.url ?? null, durationSec: Math.round(questions.reduce((s, q) => s + q.durationSec, 0)) }
    : undefined;
  const durationSec = single
    ? audio!.durationSec
    : questions.reduce((s, q) => s + q.durationSec, 0) + answeredCount * 6;
  const xp = answeredCount * 20 + (answeredCount === o.questions.length && answeredCount > 0 ? 50 : 0);

  if (answeredCount === 0) {
    return {
      id: o.id,
      userId: o.userId,
      type: o.type,
      topic: o.topic,
      date: o.date,
      durationSec,
      xp,
      audio,
      level: null,
      ielts: null,
      toefl: null,
      criteria: null,
      skills: null,
      questions,
      tips: ["Record an answer for each question to get scores — start with the sample answers below."],
      courseId: o.courseId,
      topicId: o.topicId,
    };
  }

  const jitter = () => roundBand(Math.max(2, Math.min(9, o.band + (rng() - 0.5) * 1.4)));
  const criteria: IeltsCriteria = { fluency: jitter(), lexical: jitter(), grammar: jitter(), pronunciation: jitter() };
  const ielts = roundBand((criteria.fluency + criteria.lexical + criteria.grammar + criteria.pronunciation) / 4);

  const base = (ielts / 9) * 100;
  const skills = {} as Record<SkillKey, SkillScore>;
  for (const k of SKILL_ORDER) {
    const score = Math.round(Math.max(18, Math.min(98, base + (rng() - 0.5) * 28)));
    const [good, ok, weak] = SKILL_REASONS[k];
    skills[k] = { score, reason: score >= 75 ? good : score >= 55 ? ok : weak };
  }
  const tips = [...SKILL_ORDER]
    .sort((a, b) => skills[a].score - skills[b].score)
    .slice(0, 4)
    .map((k) => SKILL_TIPS[k]);

  const allTokens: Token[] = [];
  for (const q of questions) {
    if (!q.answered) continue;
    if (allTokens.length) allTokens.push({ text: " " });
    allTokens.push(...q.transcript);
  }
  const level = ieltsToCefr(ielts);
  const toefl = ieltsToToefl(ielts);
  const fixes = buildFixes(allTokens, rng, criteria.fluency);
  const feedback = buildFeedback({ ielts, level, toefl, criteria, questions }, fixes, allTokens);

  return {
    id: o.id,
    userId: o.userId,
    type: o.type,
    topic: o.topic,
    date: o.date,
    durationSec,
    xp,
    audio,
    level,
    ielts,
    toefl,
    criteria,
    skills,
    questions,
    tips,
    courseId: o.courseId,
    topicId: o.topicId,
    toeflDetail: buildToefl(criteria, rng),
    cefrDetail: buildCefr(criteria, rng),
    fixes,
    feedback,
  };
}
