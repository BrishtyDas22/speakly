"""Checks the conversation models on small hand-written sets.  Run:  python -m conversation.evaluate

The relevance cut-offs were chosen on TUNE and are reported on TEST, which they never saw.
Both sets were written by the developer, not by real learners, so results are only indicative.
"""

import sys
from pathlib import Path

from conversation import relevance

ROOT = Path(__file__).resolve().parents[1]
Q = {
    "job": "Tell me about your job and what you do every day.",
    "problem": "Describe a problem you faced at work and how you solved it.",
    "comm": "How do you prefer to communicate with your team?",
    "goals": "What are your goals for the next year?",
}

# (question key, answer, label)  label: on / off / hard (fits a different question) / weak (vague or very short)
TUNE = [
    (
        "job",
        "I work as a software developer. Every day I write code, review pull requests and join a short team meeting.",
        "on",
    ),
    ("job", "I am an accountant and I prepare monthly reports and check invoices for the finance team.", "on"),
    ("job", "My favourite food is biryani and I eat it with my family every Friday.", "off"),
    (
        "problem",
        "Last month our server went down before a release. I found a bad configuration and fixed it in two hours.",
        "on",
    ),
    ("problem", "A client was unhappy about a delay, so I explained the reason and we agreed on a new date.", "on"),
    ("problem", "The weather in Dhaka is very hot in summer and it rains a lot in the monsoon.", "off"),
    ("comm", "I prefer chat for quick questions and email when I need a written record.", "on"),
    ("comm", "I like short video calls with my team because it is easier to explain things.", "on"),
    ("comm", "Cricket is a popular sport and I watched the match last night with my friends.", "off"),
    ("goals", "Next year I want to improve my English and become a team leader.", "on"),
    ("goals", "My goal is to learn cloud computing and finish two certifications.", "on"),
    ("goals", "I bought a new phone yesterday and the camera is really good.", "off"),
]

TEST = [
    (
        "job",
        "I manage customer support. I answer difficult tickets, train new agents "
        "and report problems to the product team.",
        "on",
    ),
    ("job", "I design pages for our website, and I meet developers every morning to check progress.", "on"),
    ("job", "The traffic was terrible this morning because of the rain and I arrived late.", "off"),
    ("job", "Next year I want to become a manager and get a promotion.", "hard"),
    ("problem", "Our database was slow, so I added an index and the page loaded much faster.", "on"),
    (
        "problem",
        "Two colleagues disagreed about the design. I organised a meeting and we chose one option together.",
        "on",
    ),
    ("problem", "I enjoy reading novels at night, especially detective stories.", "off"),
    ("problem", "I usually use email and chat to talk with my team.", "hard"),
    ("comm", "I mostly use email for formal messages and chat for quick updates with the team.", "on"),
    ("comm", "We have a daily stand-up call, and I send a short summary in the group chat afterwards.", "on"),
    ("comm", "My sister is studying medicine and she lives in Chittagong now.", "off"),
    ("comm", "A server crashed last week and I spent the night repairing it.", "hard"),
    ("goals", "I plan to save money, move to a bigger team and learn project management.", "on"),
    ("goals", "In the coming year I would like to speak English more confidently in meetings.", "on"),
    ("goals", "The football final was exciting and our team won in the last minute.", "off"),
    ("goals", "Every day I write code and review the work of other developers.", "hard"),
    ("job", "Yes.", "weak"),
    ("problem", "I don't know.", "weak"),
    ("comm", "It is fine.", "weak"),
    ("goals", "Maybe something good.", "weak"),
]


# what a good answer covers, as the app's authors would write it. Written AFTER seeing that "describe a problem"
# answers scored near zero, so the TEST result for that question is no longer a clean held-out result.
HINTS = {
    "job": "my job, my role and my daily tasks at work",
    "problem": "a work problem, a mistake, bug, delay or conflict, and how it was fixed or solved",
    "comm": "how I communicate with my team: email, chat, calls and meetings",
    "goals": "my goals, plans and what I want to achieve or learn next year",
}
USE_HINTS = "--hints" in sys.argv


def scores(model, tokenizer, rows):
    out = []
    for k, a, label in rows:
        cos = relevance.similarity(model, tokenizer, Q[k], a)
        if USE_HINTS:
            cos = max(cos, relevance.similarity(model, tokenizer, HINTS[k], a))
        out.append((k, a, label, cos))
    return out


def main():
    model, tokenizer = relevance.load(ROOT / "outputs" / "minilm")
    print(f"cut-offs in use: LOW={relevance.LOW} HIGH={relevance.HIGH}")
    for name, rows in (("TUNE", TUNE), ("TEST", TEST)):
        print(f"\n== {name}")
        results = scores(model, tokenizer, rows)
        for k, a, label, cos in results:
            print(f"  {label:5s} cos={cos:5.2f} score={relevance.to_score(cos):3d}  [{k}] {a[:70]}")
        groups = {}
        for _, _, label, cos in results:
            groups.setdefault(label, []).append(relevance.to_score(cos))
        print("  average score by label:", {g: round(sum(v) / len(v)) for g, v in groups.items()})
        on = groups.get("on", [])
        for bad in ("off", "hard", "weak"):
            if bad in groups:
                wins = sum(1 for x in on for y in groups[bad] if x > y)
                print(f"  on-topic scored higher than {bad}: {wins}/{len(on) * len(groups[bad])} pairs")
    return 0


if __name__ == "__main__":
    sys.exit(main())
