"""Static content used when every LLM provider fails, so the learner is never stuck."""

from __future__ import annotations

NUDGES = {
    "too_short": "Could you tell me a bit more about that?",
    "no_reason": "Why do you think so? Please tell me your reason.",
    "off_topic": "Let's get back to our topic. Could you answer the question again, with a few more details?",
    "unintelligible": "Sorry, I didn't catch that. Could you say it again?",
    "ok": "That's interesting. Could you add more detail or an example?",
}

NEXT_BY_STAGE = {
    "warm_up": "Can you tell me a little more about that?",
    "explanation": "Which part of this matters most to you, and why?",
    "ending": "Looking back at our conversation, what did you enjoy most?",
}

CLOSING = "Thank you, that was a great conversation."

# Very small code-level screen, used only when no LLM can moderate a custom topic.
BLOCKLIST = (
    "porn",
    "sex ",
    "sexual",
    "nude",
    "naked",
    "rape",
    "kill myself",
    "suicide method",
    "how to make a bomb",
    "bomb making",
    "child abuse",
    "terrorist attack",
    "buy drugs",
)


def looks_unsafe(topic: str) -> bool:
    t = f" {topic.lower()} "
    return any(b in t for b in BLOCKLIST)
