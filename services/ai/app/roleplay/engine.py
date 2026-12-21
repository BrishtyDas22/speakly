"""Conversation engine: topic start, and the per-answer decision (nudge / next / complete).

Numeric rules (speaking time, nudge cap, stage, turn end) are decided in code.
The LLM only judges "answer + reason", and writes the wording.
"""

from __future__ import annotations

import logging
import random

from . import fallbacks, prompts
from .config import Settings
from .llm.providers import AllProvidersFailed, LLMRouter
from .schemas import (
    LISTENERS,
    AnswerQuality,
    Depth,
    LLMNext,
    LLMStartCustom,
    LLMStartSurprise,
    Meta,
    NextRequest,
    NextResponse,
    Question,
    QuestionType,
    Scenario,
    Stage,
    StartAccepted,
    StartNeedsClarification,
    StartRejected,
    StartRequest,
)
from .topics import TopicPool, TopicSeed

log = logging.getLogger("engine")

WARM_UP_QUESTIONS = 2  # main questions 1-2 are easy warm-ups
MAX_QUESTION_WORDS = 40  # prompt asks for 30; allow a little slack before falling back


class EngineError(Exception):
    def __init__(self, code: str, message: str, status: int = 400):
        super().__init__(message)
        self.code, self.message, self.status = code, message, status


def stage_for(position: int, total: int) -> Stage:
    """Stage of main question `position` (1-based) in a session of `total` questions."""
    if position <= WARM_UP_QUESTIONS:
        return "warm_up"
    if position > total:
        return "extra"  # bonus questions after the learner chose to continue
    if position == total:
        return "ending"
    return "explanation"


def type_for(stage: Stage) -> QuestionType:
    """Only explanation questions need the depth rule (answer + reason + speaking time)."""
    return "explain" if stage == "explanation" else "short"


def word_count(text: str) -> int:
    return len((text or "").split())


def _good_question(text: str | None) -> bool:
    return bool(text and text.strip() and word_count(text) <= MAX_QUESTION_WORDS)


class Engine:
    def __init__(
        self, router: LLMRouter, settings: Settings, topics: TopicPool | None = None, rng: random.Random | None = None
    ):
        self.router, self.settings = router, settings
        self.topics = topics or TopicPool()
        self.rng = rng or random.Random()

    # ------------------------------------------------------------------ start
    async def start(self, req: StartRequest):
        if req.mode == "surprise":
            return await self._start_surprise(req)
        return await self._start_custom(req)

    def _question(self, text: str, stage: Stage, hint: str, listener: str) -> Question:
        qtype = type_for(stage)  # decided by code from the position, never by the LLM
        return Question(
            text=text.strip(),
            type=qtype,
            hint=(hint or "").strip(),
            listener=listener,
            min_seconds=self.settings.min_explain_seconds if qtype == "explain" else None,
        )

    async def _start_surprise(self, req: StartRequest) -> StartAccepted:
        if req.seed:
            seed = TopicSeed(**req.seed.model_dump())
        elif req.seed_id:
            seed = self.topics.get(req.seed_id)
            if not seed:
                raise EngineError("INVALID_REQUEST", f"unknown seed_id: {req.seed_id}")
        else:
            seed = self.topics.pick(req.exclude_topic_ids, req.level, self.rng)

        try:
            out, provider = await self.router.generate(
                prompts.SYSTEM,
                prompts.start_surprise(seed, req.level, self.rng.choice(prompts.ANGLES)),
                LLMStartSurprise,
                max_tokens=500,
            )
            fallback = False
            scenario = Scenario(
                setting=out.scenario.setting or seed.situation,
                ai_role=seed.ai_role,
                user_role=seed.user_role,  # roles come from the seed
                goal=out.scenario.goal or f"Talk about: {seed.title}",
                level=req.level,
                listener=seed.listener,
            )
            if _good_question(out.first_question.text):
                q = self._question(out.first_question.text, "warm_up", out.first_question.hint, seed.listener)
            else:
                q, fallback = self._fallback_opening(seed), True
        except AllProvidersFailed:
            provider, fallback = "static", True
            scenario = Scenario(
                setting=seed.situation,
                ai_role=seed.ai_role,
                user_role=seed.user_role,
                goal=f"Talk about: {seed.title}",
                level=req.level,
                listener=seed.listener,
            )
            q = self._fallback_opening(seed)

        return StartAccepted(
            topic_id=seed.id,
            topic_title=seed.title,
            scenario=scenario,
            first_question=q,
            total_turns=req.total_turns,
            meta=Meta(provider=provider, fallback=fallback),
        )

    def _fallback_opening(self, seed: TopicSeed) -> Question:
        return self._question(
            f'Hi! Let\'s talk about "{seed.title.lower()}". How do you feel about it?',
            "warm_up",
            f"the learner's experience or opinion about {seed.title.lower()}",
            seed.listener,
        )

    async def _start_custom(self, req: StartRequest):
        topic = (req.topic or "").strip()
        s = self.settings
        if not (s.topic_min_chars <= len(topic) <= s.topic_max_chars):
            raise EngineError("INVALID_REQUEST", f"topic must be {s.topic_min_chars}-{s.topic_max_chars} characters")

        try:
            out, provider = await self.router.generate(
                prompts.SYSTEM, prompts.start_custom(topic, req.level), LLMStartCustom, max_tokens=600
            )
        except AllProvidersFailed:
            return self._custom_fallback(topic, req)

        meta = Meta(provider=provider, fallback=False)
        if out.status == "rejected":
            return StartRejected(
                reason_code=out.reason_code or "UNSAFE_TOPIC",
                meta=meta,
                message=out.message or "Let's choose a different topic.",
            )
        if out.status == "needs_clarification":
            return StartNeedsClarification(
                message=out.message or "Could you be more specific about the topic?",
                suggestions=out.suggestions[:3],
                meta=meta,
            )

        if not (out.scenario and out.first_question and _good_question(out.first_question.text)):
            return self._custom_fallback(topic, req)  # accepted but unusable output
        listener = out.listener if out.listener in LISTENERS else "friend"
        scenario = Scenario(
            setting=out.scenario.setting or f"A conversation about {topic}",
            ai_role=out.scenario.ai_role or "Friendly conversation partner",
            user_role=out.scenario.user_role or "Learner",
            goal=out.scenario.goal or f"Talk about {topic}",
            level=req.level,
            listener=listener,
        )
        q = self._question(out.first_question.text, "warm_up", out.first_question.hint, listener)
        return StartAccepted(
            topic_id="custom",
            topic_title=(out.normalized_topic or topic)[:120],
            scenario=scenario,
            first_question=q,
            total_turns=req.total_turns,
            meta=meta,
        )

    def _custom_fallback(self, topic: str, req: StartRequest):
        meta = Meta(provider="static", fallback=True)
        if fallbacks.looks_unsafe(topic):
            return StartRejected(reason_code="UNSAFE_TOPIC", message="Let's choose a different topic.", meta=meta)
        scenario = Scenario(
            setting=f"A friendly conversation about {topic}",
            ai_role="Friendly conversation partner",
            user_role="Learner",
            goal=f"Talk about {topic}",
            level=req.level,
            listener="friend",
        )
        q = self._question(
            f'Let\'s talk about "{topic}". How do you feel about it?',
            "warm_up",
            f"the learner's experience or opinion about {topic}",
            "friend",
        )
        return StartAccepted(
            topic_id="custom",
            topic_title=topic[:120],
            scenario=scenario,
            first_question=q,
            total_turns=req.total_turns,
            meta=meta,
        )

    # ---------------------------------------------------------- next question
    async def next_question(self, req: NextRequest) -> NextResponse:
        s = self.settings
        cq = req.current_question
        max_nudges = req.max_nudges if req.max_nudges is not None else s.max_nudges_per_question
        min_seconds = cq.min_seconds if cq.min_seconds is not None else s.min_explain_seconds
        words = word_count(req.answer.transcript)
        needs_depth = cq.type == "explain"
        # "Enough speech" is met by speaking long enough OR by saying enough words (a fast speaker is not penalised).
        # The LLM still judges whether the answer has a reason, so filler words do not pass.
        duration_ok = (not needs_depth) or req.answer.duration_s >= min_seconds or words >= s.min_explain_words

        current_stage = stage_for(req.turn_index, req.total_turns)
        next_stage = None if req.is_last_turn else stage_for(req.turn_index + 1, req.total_turns)
        listener = req.scenario.listener

        llm: LLMNext | None = None
        provider, fallback = "static", True
        try:
            llm, provider = await self.router.generate(
                prompts.SYSTEM,
                prompts.next_question(
                    req,
                    current_stage=current_stage,
                    next_stage=next_stage,
                    duration_ok=duration_ok,
                    min_seconds=min_seconds,
                    min_words=s.min_explain_words,
                    word_count=words,
                    max_nudges=max_nudges,
                ),
                LLMNext,
                max_tokens=450,
            )
            fallback = False
        except AllProvidersFailed:
            log.warning("all providers failed; using static decision")

        # ---- judgement: code overrides the LLM where the facts are exact
        if llm:
            quality: AnswerQuality = llm.answer_quality
            has_reason = llm.has_reason
        else:
            quality = "ok" if words >= s.min_short_words else "too_short"
            has_reason = words >= s.fallback_min_words
        if words == 0:
            quality, has_reason = "unintelligible", False
        elif words < s.min_short_words:
            quality, has_reason = "too_short", False

        content_ok = quality == "ok" and (not needs_depth or has_reason)
        sufficient = content_ok and duration_ok
        if not sufficient and quality == "ok":
            # Content is fine but something is missing: reason or speaking time.
            quality = "no_reason" if (needs_depth and not has_reason) else "too_short"

        can_nudge = req.nudges_used_this_question < max_nudges and not req.force_advance
        depth = Depth(duration_ok=duration_ok, has_reason=has_reason)
        reaction = (llm.reaction.strip() if llm else "")[:120]

        # ---- decide
        if not sufficient and can_nudge:
            text = llm.nudge.text.strip() if llm else ""
            if not _good_question(text):
                text, fallback = fallbacks.NUDGES.get(quality, fallbacks.NUDGES["ok"]), True
            hint = llm.nudge.hint.strip() if llm and llm.nudge.hint else cq.hint
            q = Question(
                text=text, type=cq.type, hint=hint, listener=listener, min_seconds=min_seconds if needs_depth else None
            )
            return NextResponse(
                decision="nudge",
                reaction=reaction,
                question=q,
                stage=current_stage,
                answer_quality=quality,
                depth=depth,
                meta=Meta(provider=provider, fallback=fallback),
            )

        # accepted (sufficient, or forced after the nudge cap)
        if req.is_last_turn:
            return NextResponse(
                decision="complete",
                reaction=reaction or fallbacks.CLOSING,
                question=None,
                stage=None,
                answer_quality=quality,
                depth=depth,
                meta=Meta(provider=provider, fallback=fallback),
            )

        nq = llm.next_question if llm else None
        previous = {h.text.strip().lower() for h in req.history if h.role == "ai"} | {cq.text.strip().lower()}
        if nq and _good_question(nq.text) and nq.text.strip().lower() not in previous:
            question = self._question(nq.text, next_stage or "explanation", nq.hint, listener)
        else:
            fallback = True
            static = (
                fallbacks.extra_question(previous, req.turn_index)
                if next_stage == "extra"
                else fallbacks.NEXT_BY_STAGE[next_stage or "explanation"]
            )
            question = self._question(
                static,
                next_stage or "explanation",
                "an answer with a reason or an example",
                listener,
            )
        return NextResponse(
            decision="next",
            reaction=reaction,
            question=question,
            stage=next_stage,
            answer_quality=quality,
            depth=depth,
            meta=Meta(provider=provider, fallback=fallback),
        )
