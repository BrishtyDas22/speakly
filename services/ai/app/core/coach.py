"""Personal fluency coaching: how to improve, and a better way to say the learner's own answer.

Scores, bands and counts stay rule-based, and so does the advice on what to practise. A small
local model is only asked to rewrite the learner's words, and a rewrite that adds new things
is thrown away. It runs as a background job, because the model is slower than the web proxy.
"""

import json
import logging
import os
import re
import time
import uuid
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor

import httpx

from app.core.fluency import FILLER_SOUND, count_fillers, count_repetitions, count_self_corrections
from app.core.transcribe import Word

logger = logging.getLogger(__name__)

DEFAULT_BASE_URL = "http://127.0.0.1:11434/v1"  # Ollama
DEFAULT_MODEL = "qwen2.5:7b"
LLM_TIMEOUT_SECONDS = 180
MATCH_TIMEOUT_SECONDS = 120  # the report waits for this check, so it gives up sooner
MAX_TIPS = 4
MAX_QUOTE_WORDS = 30
MAX_SENTENCE_WORDS = 25  # used to cut a transcript that has no punctuation
MIN_SENTENCE_WORDS = 4  # a shorter piece ("No wait.") belongs to the sentence before it
MAX_NEW_WORDS = 0.35  # a rewrite with a bigger share of new words is not the learner's answer any more
MAX_JOBS = 50  # finished jobs kept in memory
REWRITE_RULES = (
    "Keep the learner's ideas, facts and order. Add NO new facts, places, people or feelings. "
    "Remove um, uh and repeated words, and fix grammar. "
)

TIPS_PROMPT = (
    "You get numbered sentences that an English learner said aloud. Rewrite each one so it sounds fluent. "
    + REWRITE_RULES
    + 'Reply with JSON only: {"tips": [{"number": 1, "better": "..."}]}'
)

BETTER_PROMPT = (
    "Rewrite what an English learner said so it sounds fluent. "
    + REWRITE_RULES
    + "Join short sentences with words like and then, also, because, but only where the meaning allows it. "
    'Reply with JSON only: {"better": "..."}'
)

MATCH_PROMPT = (
    "You match sentences to interview questions. For each question list the numbers of the sentences that answer it. "
    "A sentence belongs to at most one question. If no sentence answers a question, give an empty list. "
    'Do not guess. Reply with JSON only: {"Q1": [1], "Q2": [], "Q3": []}'
)

ONE_QUESTION_PROMPT = (
    "Which of these numbered sentences answer the question? Choose only sentences that are really about what the "
    'question asks. Reply with JSON only: {"sentences": [1, 2]}. Use [] if none.'
)

# How to work on each problem: (what happened, what to do, practice). {words} is what the learner said.
ADVICE = {
    "filler": (
        "You said {words} while thinking.",
        "Close your mouth and stay silent for one second instead.",
        "Say it 3 times with a silent stop and no filler",
    ),
    "repeated": (
        "You said {words} more than once.",
        "Decide your first three words before you start, then say them only once.",
        "Say it 3 times in one go, without going back",
    ),
    "self-correction": (
        "You changed your sentence in the middle ({words}).",
        "Think of the whole idea for two seconds, then start. If you slip, keep going.",
        "Say it 3 times without stopping to correct yourself",
    ),
    "long pause": (
        "You stopped for a long time here.",
        'While you think, use a short phrase such as "Let me think" or "Well".',
        "Say it again, and use one of those phrases instead of a silent stop",
    ),
    "not linked": (
        "This idea stands alone.",
        'Join it to the next idea with "and then", "also" or "because".',
        "Say it and add one more sentence with a linking word",
    ),
}


class CoachError(Exception):
    """The LLM is off, too slow, or gave a reply we cannot use. The message is shown to the user."""


def call_llm(
    system: str, user: str, max_tokens: int, temperature: float = 0.4, timeout: int = LLM_TIMEOUT_SECONDS
) -> str:
    """The one place that talks to the LLM (OpenAI-compatible chat completions)."""
    base_url = (os.getenv("LLM_BASE_URL") or DEFAULT_BASE_URL).rstrip("/")
    api_key = os.getenv("LLM_API_KEY", "")
    try:
        response = httpx.post(
            f"{base_url}/chat/completions",
            headers={"Authorization": f"Bearer {api_key}"} if api_key else {},
            json={
                "model": os.getenv("LLM_MODEL") or DEFAULT_MODEL,
                "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
                "temperature": temperature,
                "max_tokens": max_tokens,
                "response_format": {"type": "json_object"},
            },
            timeout=timeout,
        )
        response.raise_for_status()
        return response.json()["choices"][0]["message"]["content"]
    except httpx.TimeoutException as error:
        raise CoachError("The coach took too long to reply.") from error
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as error:
        logger.warning("LLM call failed: %s", error)
        raise CoachError("The coach is not available right now.") from error


def _json_object(reply: str) -> dict:
    try:
        data = json.loads(reply)
    except (ValueError, TypeError) as error:
        raise CoachError("The coach sent an unreadable reply.") from error
    if not isinstance(data, dict):
        raise CoachError("The coach sent an unreadable reply.")
    return data


def _words(text: str) -> str:
    """Lowercase words with single spaces and no punctuation, padded so whole words match."""
    return f" {' '.join(re.findall(r'[a-z0-9]+', text.lower().replace(chr(39), '')))} "


def quote_in_transcript(quote: str, transcript: str) -> bool:
    """Were these words really said, in this order?"""
    needle = _words(quote)
    return bool(needle.strip()) and needle in _words(transcript)


def _text(item: dict, key: str) -> str:
    value = item.get(key)
    return value.strip() if isinstance(value, str) else ""


def split_sentences(transcript: str) -> list[str]:
    """The learner's own words, cut at new lines (the web sends one line per pause) and at . ? !
    Very long pieces are cut every few words, very short ones join the sentence before."""
    sentences: list[str] = []
    for part in re.split(r"\n+|(?<=[.?!])\s+", transcript.strip()):
        tokens = part.split()
        if not tokens:
            continue
        if sentences and len(tokens) < MIN_SENTENCE_WORDS:
            sentences[-1] = f"{sentences[-1]} {' '.join(tokens)}"
            continue
        for start in range(0, len(tokens), MAX_SENTENCE_WORDS):
            sentences.append(" ".join(tokens[start : start + MAX_SENTENCE_WORDS]))
    return sentences


def _problems(sentence: str, details: dict) -> list[tuple[str, list[str]]]:
    """[("filler", ["umm"]), ("repeated", ["i"])] for one sentence."""
    words = [Word(token, float(i), i + 0.5, 1.0) for i, token in enumerate(sentence.split())]
    found = []
    for kind, items in (
        ("filler", list(count_fillers(words).counts)),
        ("repeated", count_repetitions(words).examples),
        ("self-correction", count_self_corrections(words).examples),
    ):
        if items:
            found.append((kind, list(dict.fromkeys(items))))
    for pause in details.get("longPauses", []):
        before = _words(str(pause.get("before", "")))
        if before.strip() and before in _words(sentence):
            found.append(("long pause", []))
            break
    return found


def pick_targets(transcript: str, details: dict) -> list[tuple[str, list[tuple[str, list[str]]]]]:
    """Up to MAX_TIPS sentences to work on, most problems first, then the longest clean ones."""
    sentences = [(sentence, _problems(sentence, details)) for sentence in split_sentences(transcript)]
    ranked = sorted(range(len(sentences)), key=lambda i: (-len(sentences[i][1]), -len(sentences[i][0].split())))
    with_problems = [i for i in ranked if sentences[i][1]]
    chosen = (with_problems if len(with_problems) >= 2 else ranked[:2])[:MAX_TIPS]
    return [
        (" ".join(sentences[i][0].split()[:MAX_QUOTE_WORDS]), sentences[i][1] or [("not linked", [])])
        for i in sorted(chosen)
    ]


def clean_speech(text: str) -> str:
    """The same words without fillers and doubled words. Used when the model's rewrite cannot be trusted."""
    kept: list[str] = []
    for token in text.split():
        bare = re.sub(r"[^a-z0-9]", "", token.lower())
        if FILLER_SOUND.match(bare):
            continue
        if kept and bare == re.sub(r"[^a-z0-9]", "", kept[-1].lower()):
            kept[-1] = token
            continue
        kept.append(token)
    result = " ".join(kept)
    return result[:1].upper() + result[1:]


def faithful(better: str, said: str) -> bool:
    """Is this still the learner's answer? Few new words, not much longer, no fillers left."""
    new, old = _words(better).split(), set(_words(said).split())
    if not new or len(new) > len(said.split()) * 1.3 + 3:
        return False
    if any(FILLER_SOUND.match(word) for word in new):
        return False
    # A changed ending ("visit" -> "visited") is a grammar fix, not a new idea.
    stems = {word[:4] for word in old}
    return sum(word not in old and word[:4] not in stems for word in new) / len(new) <= MAX_NEW_WORDS


def advice(quote: str, better: str, problems: list[tuple[str, list[str]]]) -> dict:
    """One "how to improve" tip about a real sentence of the learner."""
    explain = []
    for kind, items in problems:
        happened, todo, _ = ADVICE[kind]
        said = " and ".join(f'"{item}"' for item in items)
        explain.append(f"{happened.format(words=said)} {todo}")
    changed = _words(better) != _words(quote)
    practice = f'{ADVICE[problems[0][0]][2]}: "{better if changed else quote}"'
    return {"quote": quote, "better": better if changed else "", "explain": " ".join(explain), "practice": practice}


def _role_note(details: dict) -> str:
    """One more line for the prompt when the learner practises for a job role. Only a plain role name is used."""
    role = details.get("role")
    if not isinstance(role, str) or not re.fullmatch(r"[A-Za-z&/() -]{2,60}", role):
        return ""
    return f"\nThe learner works as: {role}. Prefer wording that suits that job, but add no new ideas."


def make_tips(transcript: str, details: dict) -> list[dict]:
    targets = pick_targets(transcript, details)
    user = "\n".join(f"{n}. {quote}" for n, (quote, _) in enumerate(targets, start=1))
    items = _json_object(call_llm(TIPS_PROMPT + _role_note(details), user, max_tokens=500, temperature=0)).get("tips")
    rewrites = {
        item.get("number"): _text(item, "better")
        for item in (items if isinstance(items, list) else [])
        if isinstance(item, dict) and isinstance(item.get("number"), int)
    }
    tips = []
    for number, (quote, problems) in enumerate(targets, start=1):
        if not quote_in_transcript(quote, transcript):
            continue
        better = rewrites.get(number, "")
        tips.append(advice(quote, better if faithful(better, quote) else clean_speech(quote), problems))
    return tips


def matched_sentences(reply: str, questions: int, sentences: list[str]) -> list[list[int]]:
    """For each question, the numbers of the sentences that answer it (empty = not answered)."""
    data = _json_object(reply)
    used: set[int] = set()
    matches = []
    for question in range(1, questions + 1):
        numbers = data.get(f"Q{question}")
        if not isinstance(numbers, list):
            raise CoachError("The coach sent an unreadable reply.")
        picked = [n for n in numbers if isinstance(n, int) and 1 <= n <= len(sentences) and n not in used]
        used.update(picked)
        matches.append(sorted(picked))
    return matches


def answer_starts(matched: list[list[int]], single: list[list[int]]) -> list[int | None]:
    """Where each answer starts (sentence number), or None when the question was not answered.

    `matched` comes from one call about all questions, `single` from a call about one question. A small
    model misses answers, so a question counts as answered when either call finds it.
    A sentence that `matched` gave to another question is not enough on its own.
    """
    starts: list[int | None] = []
    for index, own in enumerate(matched):
        others = {n for i, numbers in enumerate(matched) if i != index for n in numbers}
        found = [n for n in single[index] if n not in others] or own
        free = [n for n in found if n not in starts]
        starts.append(min(free) if free else None)
    return starts


def split_answers(starts: list[int | None], sentences: list[str]) -> list[list[str]]:
    """Each answer runs until the next one starts. Words before the first answer belong to it."""
    ordered = sorted((start, index) for index, start in enumerate(starts) if start is not None)
    answers: list[list[str]] = [[] for _ in starts]
    for position, (start, index) in enumerate(ordered):
        first = 1 if position == 0 else start
        end = ordered[position + 1][0] if position + 1 < len(ordered) else len(sentences) + 1
        answers[index] = sentences[first - 1 : end - 1]
    return answers


def _sentence_numbers(reply: str, total: int) -> list[int]:
    try:
        numbers = _json_object(reply).get("sentences")
    except CoachError:
        return []  # this is only a second look, so keep the first call's result
    if not isinstance(numbers, list):
        return []
    return [n for n in numbers if isinstance(n, int) and 1 <= n <= total]


def match_questions(transcript: str, questions: list[str]) -> list[list[str]]:
    """For each question, what the learner said that answers it (empty = not answered)."""
    sentences = split_sentences(transcript)
    asked = "\n".join(f"Q{n}. {q}" for n, q in enumerate(questions, start=1))
    numbered = "\n".join(f"{n}. {s}" for n, s in enumerate(sentences, start=1))

    def ask(system: str, user: str) -> str:
        return call_llm(system, user, max_tokens=300, temperature=0, timeout=MATCH_TIMEOUT_SECONDS)

    reply = ask(MATCH_PROMPT, f"Questions:\n{asked}\n\nSentences:\n{numbered}")
    matched = matched_sentences(reply, len(questions), sentences)
    # A second, one-question call only for the questions the first call found no answer to.
    single = [
        []
        if own
        else _sentence_numbers(ask(ONE_QUESTION_PROMPT, f"Question: {q}\n\nSentences:\n{numbered}"), len(sentences))
        for q, own in zip(questions, matched, strict=True)
    ]
    return split_answers(answer_starts(matched, single), sentences)


def added_ideas(said: str) -> list[str]:
    """What the learner could add to make the answer stronger. Rule-based."""
    text = _words(said)
    ideas = []
    if " because " not in text:
        ideas.append('Give a reason: "... because ..."')
    if " for example " not in text and " such as " not in text:
        ideas.append('Give an example: "For example, ..."')
    if len(said.split()) < 25:
        ideas.append("Say a little more: when, where, or who with.")
    return ideas[:2]


def better_version(said: str) -> str:
    """The learner's own answer, said fluently."""
    reply = call_llm(BETTER_PROMPT, said, max_tokens=500, temperature=0)
    better = _text(_json_object(reply), "better")
    return better if faithful(better, said) else clean_speech(said)


def make_answers(questions: list[str], matches: list[list[str]]) -> list[dict]:
    answers = []
    for question, said_sentences in zip(questions, matches, strict=True):
        said = " ".join(said_sentences)
        answers.append(
            {
                "question": question,
                "answered": bool(said),
                "said": said,
                "better": better_version(said) if said else "",
                "add": added_ideas(said) if said else [],
            }
        )
    return answers


# ── Background jobs (in memory: a restart forgets them and the user presses Retry) ──
_jobs: "OrderedDict[str, dict]" = OrderedDict()
_worker = ThreadPoolExecutor(max_workers=1)  # a local model answers one request at a time


def run_job(job: dict, transcript: str, questions: list[str], details: dict) -> None:
    """First which questions were answered, then tips, then better answers (each shown when ready).

    If no question was answered there is nothing to coach, so the job stops after the check.
    """
    started = time.monotonic()
    matches: list[list[str]] | None = None

    def done(name: str) -> None:
        job["seconds"][name] = round(time.monotonic() - started, 1)

    try:
        try:
            matches = match_questions(transcript, questions)
            job["answered"] = [bool(said) for said in matches]
            done("answered")
            if not any(job["answered"]):
                return
        except CoachError as error:
            job["error"] = str(error)
        try:
            job["tips"] = make_tips(transcript, details)
            done("tips")
            if matches is not None:
                job["answers"] = make_answers(questions, matches)
                done("answers")
        except CoachError as error:
            job["error"] = str(error)
    except Exception:
        logger.exception("Coaching job failed")
        job["error"] = "The coach is not available right now."
    finally:
        job["status"] = "failed" if job["error"] else "done"


def start_job(transcript: str, questions: list[str], details: dict) -> str:
    job_id = uuid.uuid4().hex
    job = {"status": "running", "answered": None, "tips": None, "answers": None, "error": None, "seconds": {}}
    _jobs[job_id] = job
    while len(_jobs) > MAX_JOBS:
        _jobs.popitem(last=False)
    _worker.submit(run_job, job, transcript, questions, details)
    return job_id


def get_job(job_id: str) -> dict | None:
    return _jobs.get(job_id)
