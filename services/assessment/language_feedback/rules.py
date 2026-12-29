"""Checks done in plain code, so they give the same answer every time."""

import re

# FR-C-07 / FR-D-42: the audience sets the expected register.
EXPECTED_REGISTER = {"client": "Formal", "manager": "Formal", "colleague": "Neutral", "friend": "Informal"}

# How strongly to advise softening a plain command, by listener. None = do not flag.
COMMAND_ADVICE = {"client": "recommended", "manager": "recommended", "colleague": "optional", "friend": None}

# FR-D-43: informal wording, with a plainer replacement.
INFORMAL = {
    "gonna": "going to",
    "gunna": "going to",
    "wanna": "want to",
    "lemme": "let me",
    "gimme": "give me",
    "dunno": "do not know",
    "gotta": "have to",
    "kinda": "somewhat",
    "sorta": "somewhat",
    "ain't": "is not",
    "yeah": "yes",
    "nope": "no",
    "hey guys": "hello everyone",
    "no worries": "you're welcome",
}

# FR-D-52: politeness markers.
POLITE_MARKERS = (
    "please",
    "thank you",
    "thanks",
    "would you mind",
    "could you possibly",
    "could you",
    "would you",
    "i would appreciate",
    "perhaps",
    "a bit",
    "if possible",
    "i'm afraid",
    "sorry",
)


# FR-D-53: plain commands. The politeness model rates some of these as polite, so code checks them too.
COMMAND_VERBS = (
    "add",
    "bring",
    "call",
    "change",
    "check",
    "close",
    "do",
    "email",
    "explain",
    "finish",
    "fix",
    "get",
    "give",
    "join",
    "listen",
    "make",
    "open",
    "redo",
    "remove",
    "reply",
    "review",
    "send",
    "share",
    "show",
    "stop",
    "submit",
    "tell",
    "update",
    "wait",
)
# many of these verbs are also nouns ("call went well"), so an object must follow
OBJECT_STARTS = (
    "me",
    "us",
    "him",
    "her",
    "them",
    "it",
    "this",
    "that",
    "these",
    "those",
    "the",
    "a",
    "an",
    "your",
    "my",
    "our",
    "his",
    "their",
    "all",
)
ALONE = ("stop", "wait", "listen")  # commands with or without an object
COMMAND_STARTS = ("you have to ", "you need to ", "you must ", "i want you to ")
NEED_STARTS = ("i need this", "i need that", "i need it")
SOFTENERS = ("please", "kindly", "could you", "would you", "can you", "will you", "if possible", "thank you", "thanks")
LEAD_INS = ("hey", "ok", "okay", "so", "and", "also", "now", "just")


# A greeting in front made the politeness model score a blunt order as polite ("Hi, do your job." got 97 of 100),
# and hid the order from the command check. Both now look at what follows the greeting.
GREETING = re.compile(
    r"^\s*(?i:hi|hello|hey|dear|good (?:morning|afternoon|evening))\b"
    r"(?:[ ]+(?:(?i:sir|madam|ma'am|there|team|all|everyone|guys)\b"
    # or a name: a capitalised word that does not itself start a request
    r"|(?!(?:Please|Kindly|Could|Would|Can|Will|Do|Don|You|We|The|This|That|Thank|Thanks|Add|Bring|Call|Change|Check"
    r"|Close|Email|Explain|Finish|Fix|Get|Give|Join|Listen|Make|Open|Redo|Remove|Reply|Review|Send|Share|Show|Stop"
    r"|Submit|Tell|Update|Wait)\b)[A-Z][a-z]+\b))?"
    r"\s*[,;:\-]*\s*"
)


def without_greeting(sentence):
    """The sentence after any opening greeting; unchanged when there is nothing else in it."""
    rest = GREETING.sub("", sentence)
    if rest == sentence or not normalise(rest):
        return sentence
    return rest[0].upper() + rest[1:]


def _command_rewrite(sentence):
    """A softer wording when the sentence is a plain command, otherwise None."""
    sentence = without_greeting(sentence)
    if sentence.rstrip().endswith("?") or any(contains(sentence, s) for s in SOFTENERS):
        return None
    words = normalise(sentence).split()
    while words and words[0] in LEAD_INS:
        words = words[1:]
    if not words:
        return None
    text = " ".join(words)
    for start in COMMAND_STARTS:
        if text.startswith(start):
            return f"Could you please {text[len(start) :]}?"
    for start in NEED_STARTS:
        if f"{text} ".startswith(f"{start} "):
            return f"Could I please have {text[len('i need ') :]}?"
    if words[0] == "don't" or words[:2] == ["do", "not"]:
        return f"Please {text}."
    if words[0] in COMMAND_VERBS and (words[0] in ALONE or (words[1:] and words[1] in OBJECT_STARTS)):
        return f"Could you please {text}?"
    return None


def direct_commands(transcript, audience="client"):
    """Sentences that give an order without any softener, each with a suggested rewrite.

    How much it matters depends on the listener: a plain command between friends is normal speech.
    """
    advice = COMMAND_ADVICE[audience]
    if advice is None:
        return []
    sentences = [s.strip() for s in re.findall(r"[^.!?]+[.!?]*", transcript.replace("’", "'"))]
    return [{"text": s, "suggestion": better, "advice": advice} for s in sentences if (better := _command_rewrite(s))]


REQUEST_PHRASES = (
    "could you",
    "can you",
    "would you",
    "will you",
    "please",
    "kindly",
    "i need you to",
    "i would like you to",
    "i want you to",
    "let me know",
    "do you mind",
    "i would appreciate",
    "i'd appreciate",
)


def has_request(sentence):
    """True when a sentence asks or tells someone to do something, so politeness applies to it.

    The politeness model was trained on requests; on plain statements or opinions its score means nothing.
    """
    return any(contains(sentence, p) for p in REQUEST_PHRASES) or _command_rewrite(sentence) is not None


def normalise(text):
    """Lower case, straight apostrophes, no punctuation: for matching quotes against a transcript."""
    text = text.lower().replace("’", "'")
    return " ".join(re.findall(r"[a-z0-9']+", text))


def contains(transcript, phrase):
    """True when the phrase appears in the transcript as whole words."""
    phrase = normalise(phrase)
    return bool(phrase) and f" {phrase} " in f" {normalise(transcript)} "


def informal_wording(transcript, audience):
    if EXPECTED_REGISTER[audience] == "Informal":
        return []
    return [{"text": word, "suggestion": better} for word, better in INFORMAL.items() if contains(transcript, word)]


def politeness_markers(transcript):
    found = [m for m in POLITE_MARKERS if contains(transcript, m)]
    # keep "could you possibly" and drop the shorter "could you" inside it
    return [m for m in found if not any(m != other and f" {m} " in f" {other} " for other in found)]
