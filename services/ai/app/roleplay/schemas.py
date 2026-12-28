"""Request/response models (the API contract) and LLM output models."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, model_validator

Listener = Literal["client", "manager", "colleague", "friend"]
QuestionType = Literal["explain", "short"]
Stage = Literal["warm_up", "explanation", "ending", "extra"]
AnswerQuality = Literal["ok", "too_short", "no_reason", "off_topic", "unintelligible"]

LISTENERS = ("client", "manager", "colleague", "friend")


# ---------- shared ----------
class Scenario(BaseModel):
    setting: str
    ai_role: str
    user_role: str
    goal: str
    level: str = "B1"
    listener: Listener = "friend"


class Question(BaseModel):
    text: str
    type: QuestionType = "explain"
    hint: str = ""
    listener: Listener = "friend"
    min_seconds: int | None = None


class Meta(BaseModel):
    provider: str
    fallback: bool = False


class HistoryItem(BaseModel):
    role: Literal["ai", "user"]
    text: str


# ---------- /start ----------
class SeedIn(BaseModel):
    """A Surprise Me topic sent by the backend (from the RoleplayTopicSeed table)."""

    id: str
    title: str
    ai_role: str
    user_role: str
    listener: Listener = "friend"
    situation: str
    difficulty: str = "B1"
    category: str = ""


class StartRequest(BaseModel):
    mode: Literal["surprise", "custom"]
    topic: str | None = None
    seed_id: str | None = None
    seed: SeedIn | None = None
    exclude_topic_ids: list[str] = Field(default_factory=list)
    level: str = "B1"
    total_turns: int = Field(default=5, ge=2, le=10)


class StartAccepted(BaseModel):
    status: Literal["accepted"] = "accepted"
    topic_id: str
    topic_title: str
    scenario: Scenario
    first_question: Question
    stage: Stage = "warm_up"
    total_turns: int
    meta: Meta


class StartNeedsClarification(BaseModel):
    status: Literal["needs_clarification"] = "needs_clarification"
    message: str
    suggestions: list[str] = Field(default_factory=list)
    meta: Meta


class StartRejected(BaseModel):
    status: Literal["rejected"] = "rejected"
    reason_code: str = "UNSAFE_TOPIC"
    message: str
    meta: Meta


# ---------- /next-question ----------
class CurrentQuestion(BaseModel):
    text: str
    type: QuestionType = "explain"
    hint: str = ""
    min_seconds: int | None = None


class AnswerIn(BaseModel):
    transcript: str = ""
    duration_s: float = Field(default=0.0, ge=0)


class NextRequest(BaseModel):
    scenario: Scenario
    # The Role Play session id. Keeps one chat on one provider. Without it nothing is remembered.
    session_id: str | None = Field(default=None, max_length=64)
    turn_index: int = Field(ge=1, description="Position of the current main question (1-based)")
    total_turns: int = Field(ge=2, le=10)
    is_last_turn: bool = False
    current_question: CurrentQuestion
    answer: AnswerIn
    nudges_used_this_question: int = Field(default=0, ge=0)
    max_nudges: int | None = None
    force_advance: bool = False
    history: list[HistoryItem] = Field(default_factory=list)


class Depth(BaseModel):
    duration_ok: bool
    has_reason: bool


class NextResponse(BaseModel):
    decision: Literal["nudge", "next", "complete"]
    reaction: str = ""
    question: Question | None = None
    stage: Stage | None = None
    answer_quality: AnswerQuality
    depth: Depth
    meta: Meta


class LLMOut(BaseModel):
    """Base for LLM output: a JSON `null` means "not given", so the field default applies."""

    @model_validator(mode="before")
    @classmethod
    def _drop_nulls(cls, data):
        if isinstance(data, dict):
            return {k: v for k, v in data.items() if v is not None}
        return data


# ---------- LLM output models (lenient on purpose; code validates the rest) ----------
class LLMScenario(LLMOut):
    setting: str = ""
    ai_role: str = ""
    user_role: str = ""
    goal: str = ""


class LLMQuestion(LLMOut):
    text: str
    type: QuestionType = "explain"
    hint: str = ""


class LLMStartSurprise(LLMOut):
    scenario: LLMScenario
    first_question: LLMQuestion


class LLMStartCustom(LLMOut):
    status: Literal["accepted", "needs_clarification", "rejected"]
    normalized_topic: str = ""
    reason_code: str = ""
    message: str = ""
    suggestions: list[str] = Field(default_factory=list)
    listener: str = "friend"
    scenario: LLMScenario | None = None
    first_question: LLMQuestion | None = None


class LLMNudge(LLMOut):
    text: str = ""
    hint: str = ""


class LLMNext(LLMOut):
    answer_quality: AnswerQuality
    has_reason: bool = False
    reaction: str = ""
    nudge: LLMNudge = Field(default_factory=LLMNudge)
    next_question: LLMQuestion | None = None


# ---------- report feedback: one call for a whole session ----------
class AnsweredQuestion(BaseModel):
    position: int = Field(ge=1)
    question: str
    hint: str = ""
    answer: str


class FeedbackRequest(BaseModel):
    answers: list[AnsweredQuestion] = Field(min_length=1, max_length=30)  # 5 required plus bonus questions


class FeedbackItem(LLMOut):
    position: int
    shortfall: str = ""
    improve: str = ""
    example: str = ""


class LLMFeedback(LLMOut):
    items: list[FeedbackItem]


class FeedbackResponse(BaseModel):
    items: list[FeedbackItem]
    provider: str


class Correction(BaseModel):
    id: int
    said: str = Field(min_length=1, max_length=600)
    corrected: str = Field(min_length=1, max_length=600)


class GrammarRequest(BaseModel):
    level: str = Field(default="B1", pattern=r"^[ABC][12]$")
    items: list[Correction] = Field(min_length=1, max_length=12)


class Drill(LLMOut):
    sentence: str
    answer: str
    hint: str = ""


class GrammarLesson(LLMOut):
    id: int
    valid: bool = False
    better: str = ""  # the right correction, when the program's is wrong but there is a real mistake
    note: str = ""  # why there is nothing to learn, when there is no real mistake
    rule: str = ""
    explanation: str = ""
    examples: list[str] = Field(default_factory=list)
    drills: list[Drill] = Field(default_factory=list)


class LLMGrammar(LLMOut):
    items: list[GrammarLesson]


class GrammarResponse(BaseModel):
    items: list[GrammarLesson]
    provider: str


class RepeatedWord(BaseModel):
    word: str = Field(min_length=1, max_length=30)
    sentences: list[str] = Field(max_length=4)


class AlternativesRequest(BaseModel):
    level: str = Field(default="B1", pattern=r"^[ABC][12]$")
    words: list[RepeatedWord] = Field(min_length=1, max_length=18)


class Alternative(LLMOut):
    word: str
    example: str = ""


class WordAlternatives(LLMOut):
    word: str
    alternatives: list[Alternative] = Field(default_factory=list)


class LLMAlternatives(LLMOut):
    items: list[WordAlternatives]


class AlternativesResponse(BaseModel):
    items: list[WordAlternatives]
    provider: str


class WordRequest(BaseModel):
    word: str = Field(min_length=1, max_length=30, pattern=r"^[A-Za-z][A-Za-z'-]*$")


class LLMWord(LLMOut):
    say: str = ""
    meaning: str
    example: str = ""


class WordResponse(BaseModel):
    word: str
    say: str
    meaning: str
    example: str
