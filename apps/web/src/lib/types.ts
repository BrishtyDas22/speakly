import type { GrammarCheck } from "./grammar-check";
import type { VocabularyCheck } from "./vocabulary-check";
// Shared data shapes. These double as the future backend API contract.

import type { RoleTarget } from "./job-roles";

export type Role = "user" | "admin";
export type Cefr = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export type SessionType = "speech" | "roleplay" | "course";

export type SpeechCategory = "fluency" | "grammar" | "vocabulary" | "pronunciation" | "coherence" | "idioms";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  teamId: string | null;
  joinedAt: string; // ISO date
  avatarColor: string; // hex
  /** Job role id (lib/job-roles.ts). Picks the "My role" speech topics. */
  jobRole?: string | null;
}

export interface Team {
  id: string;
  name: string;
  description: string;
}

export interface IeltsCriteria {
  fluency: number; // Fluency & Coherence (0–9)
  lexical: number; // Lexical Resource
  grammar: number; // Grammatical Range & Accuracy
  pronunciation: number; // Pronunciation
}

export type SkillKey =
  | "tune"
  | "fluency"
  | "relevance"
  | "pronunciation"
  | "grammar"
  | "vocabulary"
  | "politeness"
  | "confidence";

export interface SkillScore {
  score: number; // 0–100
  reason: string;
}

/** One word (or phrase) of a transcript. Plain words have no `kind`. */
export interface Token {
  text: string;
  kind?: "pron" | "grammar";
  ipa?: string; // pron: correct pronunciation
  said?: string; // pron: what the user said
  correction?: string; // grammar: corrected sentence / phrase
}

export interface QuestionResult {
  question: string;
  answered: boolean;
  audioUrl: string | null;
  durationSec: number;
  transcript: Token[];
  sampleAnswer?: string; // Role Play only
}

/** One word of a real transcript, with the time it was spoken. */
export interface TimedWord {
  word: string;
  start: number; // seconds from the start of the recording
  end: number; // seconds
  prob: number; // 0–1 confidence
}

export interface FluencyMeasures {
  wpm: number;
  fillers: { total: number; counts: Record<string, number> };
  repetitions: { total: number; examples: string[] };
  selfCorrections: { total: number; examples: string[] };
  linkers: {
    strong: Record<string, number>;
    weak: Record<string, number>;
    total_strong: number;
    total_weak: number;
  };
  pauses: {
    total: number;
    long_total: number;
    total_sec: number;
    longest: number;
    per_minute: number;
    examples: { after: string; sec: number }[];
    all: { at: number; after: string; sec: number }[];
  };
  band: { band: number; reasons: string[]; too_short: boolean };
  /** The words behind the counts (missing in old reports). */
  details?: FluencyDetails;
  feedback?: {
    band_range: [number, number];
    cefr: string | null;
    summary: string;
    strengths: string[];
    weaknesses: string[];
    tips: string[];
    evidence: {
      type: string;
      at: number;
      text: string;
    }[];
  };
}

export interface FluencyDetails {
  repetitions: { phrase: string; times: number; at: number[] }[];
  fillers: { word: string; times: number; at: number[] }[];
  selfCorrections: { marker: string; at: number; context: string }[];
  longPauses: { at: number; sec: number; before: string; after: string }[];
}

/** Personal fluency coaching written by the LLM (Speech Analyzer, fluency only). */
export interface FluencyCoaching {
  /** One entry per question: did the learner answer it? Null when it could not be checked. */
  answered?: boolean[] | null;
  tips: { quote: string; better: string; explain: string; practice: string }[] | null;
  /** The learner's own answer and a fluent version of it; `add` says what would make it stronger. */
  answers: { question: string; answered: boolean; said: string; better: string; add: string[] }[] | null;
}

export interface Report {
  id: string;
  userId: string;
  type: SessionType;
  topic: string;
  date: string; // ISO
  durationSec: number;
  xp: number;
  /** Speech Analyzer / Course: one recording that answers every question. Role Play: undefined (one clip per question). */
  audio?: { url: string | null; durationSec: number } | null;
  /** null when nothing was answered (Role Play ended early) */
  level: Cefr | null;
  ielts: number | null;
  toefl: number | null;
  criteria: IeltsCriteria | null;
  skills: Record<SkillKey, SkillScore> | null;
  questions: QuestionResult[];
  tips: string[];
  fluency?: FluencyMeasures;
  /** Saved once, so the LLM is not asked again. */
  coaching?: FluencyCoaching;
  /** TOEFL Speaking (new 1–6 scale) split into its three rubric areas */
  toeflDetail?: ToeflDetail | null;
  /** CEFR level for each aspect of spoken language */
  cefrDetail?: CefrDetail | null;
  /** Concrete things to fix, taken from the transcript */
  fixes?: Fixes | null;
  /** Overall feedback, a few points of 2–3 lines each */
  feedback?: FeedbackPoint[] | null;
  /** Real transcript with per-word timings (Speech Analyzer). */
  timedWords?: TimedWord[] | null;
  /** Grammar tab result. Kept in this browser only: the database has no field for it yet. */
  grammar?: GrammarCheck;
  /** Vocabulary tab result. Kept in this browser only, like grammar. */
  vocabulary?: VocabularyCheck;
  /** Pronunciation analysis result (for pronunciation-topic reports) */
  pronunciation?: {
    score: number;
    band: string;
    cefr: Cefr;
    words: Array<{ word: string; expected: string; said: string; ok: boolean }>;
    errors: Array<{ word: string; expected: string; said: string; tip: string }>;
    summary: string;
    tips: string[];
    transcript: string;
  } | null;
  courseId?: string;
  topicId?: string;
  category?: SpeechCategory;
  /** Set for "My role" practice: what the role needs. */
  roleTarget?: RoleTarget | null;
  /** Could not be saved to the database yet; the next page load tries again. */
  unsaved?: boolean;
}

export interface Topic {
  id: string;
  title: string;
  questions: string[];
}

export interface Lesson {
  id: string;
  title: string;
  /** Optional fill-in-the-gaps exercise. Each gap is [right|wrong|wrong], right answer first */
  gapExercise?: string;
  /** Optional word practice: the learner gives a short speech that uses these words */
  words?: string[];
  topics: Topic[];
  /** Optional video the learner watches before the lesson's topics */
  video?: LessonVideo;
  /** Written explanation shown with the lesson (plain text, a blank line starts a new paragraph) */
  notes?: string;
}

export interface LessonVideo {
  youtubeId: string;
  title: string;
}

export interface Course {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  builtWith: "ai" | "composed";
  lessons: Lesson[];
  assignedUserIds: string[];
  assignedTeamIds: string[];
}

export interface ChatMessage {
  id: string;
  from: "ai" | "user";
  text?: string;
  audioUrl?: string | null;
  durationSec?: number;
  transcript?: string;
  questionIndex?: number;
  /** "choice" = a button press at the checkpoint (shown as plain text, no audio player). */
  kind?: "choice";
  /** Dev only: what the engine decided (shown under AI bubbles while testing). */
  debug?: string;
}

export interface RoleplayChat {
  id: string;
  userId: string;
  scenario: string;
  /** How the chat was started: "Create my own" or "Surprise me". Missing in older chats. */
  mode?: "custom" | "surprise";
  createdAt: string;
  questions: string[];
  sampleAnswers: string[];
  /** index of the question the user is currently answering */
  answeredCount: number;
  messages: ChatMessage[];
  ended: boolean;
  reportId?: string;
  /** Set once the required questions are done: "checkpoint" = waiting for continue/end, "extended" = bonus questions. */
  phase?: "checkpoint" | "extended";
  /** At the checkpoint: may the learner still answer by voice? false = only the buttons are left. */
  checkpointVoice?: boolean;
  /** Which bonus question the learner is on (1, 2, ...). */
  bonusCount?: number;
  /** The chat is over (the learner chose End, or the bonus cap was reached): the page now builds the report. */
  autoEnd?: boolean;
}

export interface Db {
  users: User[];
  teams: Team[];
  courses: Course[];
  reports: Report[];
  chats: RoleplayChat[];
}

/** A finished recording handed from the MicRecorder to a page. */
export interface Recording {
  url: string | null; // null = demo recording without real audio
  durationSec: number;
  /** Live speech-to-text (browser Web Speech API), when the recorder was asked to transcribe. */
  transcript?: string;
}

export interface ToeflDetail {
  delivery: number; // 1–6
  languageUse: number;
  topicDevelopment: number;
}

export interface CefrDetail {
  range: Cefr;
  accuracy: Cefr;
  fluency: Cefr;
  coherence: Cefr;
  phonology: Cefr;
}

export interface PronFix {
  word: string;
  ipa: string;
  said: string;
  sound: string; // expected sound, e.g. "/θ/"
  heard: string; // what we heard, e.g. "/t/"
  tip: string;
}

export interface GrammarFix {
  said: string;
  correct: string;
  why: string;
}

export interface VocabFix {
  word: string;
  count: number;
  better: string[];
}

export interface FluencyStats {
  wpm: number;
  longPauses: number; // pauses over 0.7 s
  fillers: number; // um, uh, like…
  linkers: string[]; // linking words used
}

export interface Fixes {
  pronunciation: PronFix[];
  grammar: GrammarFix[];
  vocabulary: VocabFix[];
  fluency: FluencyStats;
}

export interface FeedbackPoint {
  title: string;
  tone: "good" | "work";
  text: string;
}
