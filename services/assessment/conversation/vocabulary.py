"""Word variety and overused words in a spoken answer. Counting rules, not a model and not a vocabulary level.

Variety is the average number of different words in every stretch of 50 words (moving-average type-token ratio),
which does not drop just because an answer is longer. Word forms are not merged ("meet" and "meeting" differ).
"""

import re
from collections import Counter

WINDOW = 50
MIN_TIMES = 3
SHARE = 0.03  # a repeated word must also be at least this share of all words, so long answers are not flagged
COMMON = set(
    """a about after all also am an and any are as at be because been before being but by can could did do does
doing done for from had has have having he her here him his how i if in into is it its just may me might more most must
my no not now of on one only or other our out over own she should so some such than that the their them then there these
they this those through to too up us was we well were what when where which while who why will with would yes you your
i'm it's we're they're that's don't i've we've i'll we'll can't um uh er erm hmm mm yeah okay ok""".split()
)
BETTER = {
    "good": ["useful", "effective"],
    "nice": ["pleasant", "helpful"],
    "bad": ["poor", "difficult"],
    "big": ["major", "significant"],
    "thing": ["point", "issue"],
    "things": ["points", "issues"],
    "stuff": ["work", "material"],
    "very": ["a stronger word, e.g. 'excellent' for 'very good'"],
    "really": ["a stronger word, or leave it out"],
    "get": ["receive", "obtain"],
    "got": ["received", "obtained"],
    "like": ["such as", "for example"],
    "actually": ["leave it out"],
    "basically": ["leave it out"],
    "lot": ["many", "much"],
}
# common words still worth pointing out when repeated
FLAG_ANYWAY = {"very", "really", "like", "actually", "basically"}


def words_of(text):
    return re.findall(r"[a-z]+(?:'[a-z]+)?", text.lower())


def variety(words, window=WINDOW):
    """Average different words per `window` words, or None when the answer is shorter than the window."""
    if len(words) < window:
        return None
    counts = [len(set(words[i : i + window])) for i in range(len(words) - window + 1)]
    return round(sum(counts) / len(counts), 1)


def check(text, question=""):
    """`question` words are not counted as overused: repeating the topic's own words is natural."""
    words = words_of(text)
    topic = set(words_of(question))
    need = max(MIN_TIMES, round(len(words) * SHARE))
    overused = [
        {"word": w, "count": n, "better": BETTER.get(w, [])}
        for w, n in Counter(words).most_common()
        if n >= need and (w in FLAG_ANYWAY or (w not in COMMON and w not in topic and len(w) > 2))
    ]
    # for showing the speaker what they repeat, leaving out the little grammar words
    own = [w for w in words if len(w) > 1 and (w in FLAG_ANYWAY or w not in COMMON)]
    return {
        "words": len(words),
        "different": len(set(words)),
        "variety_per_50": variety(words),
        "overused": overused[:5],
        "repeated": [{"word": w, "count": n} for w, n in Counter(own).most_common() if n >= 2],
    }
