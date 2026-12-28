"""How well an answer matches the question, using sentence embeddings (all-MiniLM-L6-v2, Apache-2.0).

This is a rough signal, not understanding: it compares meaning between the question and the answer.
Very short answers, and answers that borrow the question's words, can fool it.
The two cut-offs in `to_score` were set on a small tuning set and checked on a separate one
(`python -m conversation.evaluate`). Both sets were written by the developer, so results are indicative only.
Known weak spot: technical answers to abstract questions ("describe a problem") can score near zero.
"""

from pathlib import Path

import numpy as np

# cosine similarity at or below LOW counts as off-topic (0); at or above HIGH counts as clearly on-topic (100)
LOW, HIGH = 0.10, 0.45


def load(model_dir):
    from transformers import AutoModel, AutoTokenizer

    tokenizer = AutoTokenizer.from_pretrained(str(model_dir))
    model = AutoModel.from_pretrained(str(model_dir)).eval()
    return model, tokenizer


def embed(model, tokenizer, texts):
    import torch

    batch = tokenizer(texts, padding=True, truncation=True, max_length=256, return_tensors="pt")
    with torch.no_grad():  # per call: gradient mode is thread-local and the server runs each request in a new thread
        hidden = model(**batch).last_hidden_state
    mask = batch["attention_mask"].unsqueeze(-1).float()
    pooled = (hidden * mask).sum(1) / mask.sum(1).clamp(min=1e-9)
    return torch.nn.functional.normalize(pooled, dim=1).numpy()


def similarity(model, tokenizer, question, answer):
    q, a = embed(model, tokenizer, [question, answer])
    return float(np.dot(q, a))


def to_score(cosine):
    return int(round(100 * min(1.0, max(0.0, (cosine - LOW) / (HIGH - LOW)))))


# Answer-in-topic check with a natural-language-inference model (cross-encoder/nli-MiniLM2-L6-H768, Apache-2.0).
# It asks "does the answer imply: the speaker is talking about <hint>?". Unlike embedding similarity it separates
# an answer from text in the same topic area that does not answer the question (an evening routine for "how do you
# start your working day"). On 80 hand-written items: AUC 0.90 on a fresh set of 30 (embeddings 0.57), and 0.85 on
# the same-topic non-answers (embeddings 0.33). The anchors below were set on all 80 items, so they are indicative.
# python -m conversation.evaluate_hard reproduces the comparison.
NLI_ANCHORS = ((0.0003, 0), (0.01, 30), (0.03, 60), (0.4, 100))  # entailment probability -> score


def load_nli(model_dir):
    from transformers import AutoModelForSequenceClassification, AutoTokenizer

    tokenizer = AutoTokenizer.from_pretrained(str(model_dir))
    model = AutoModelForSequenceClassification.from_pretrained(str(model_dir)).eval()
    return model, tokenizer


def entailment(model, tokenizer, answer, hint):
    """Probability that the answer implies 'The speaker is talking about <hint>.'"""
    import torch

    batch = tokenizer(
        answer,
        f"The speaker is talking about {hint.strip().rstrip('.')}.",
        truncation=True,
        max_length=256,
        return_tensors="pt",
    )
    with torch.no_grad():
        probs = torch.softmax(model(**batch).logits, dim=1)[0]
    return float(probs[model.config.label2id["entailment"]])


def to_nli_score(probability):
    xs, ys = zip(*NLI_ANCHORS, strict=False)
    return int(round(float(np.interp(np.log10(max(probability, 1e-9)), np.log10(xs), ys))))


def label_for(score):
    return "on topic" if score >= 60 else "partly on topic" if score >= 30 else "off topic"


def check(model, tokenizer, question, answer, hint="", nli=None):
    """`hint` is an optional short description of what a good answer covers.

    With a hint and an NLI model the entailment check decides the score; otherwise the better embedding match of
    question and hint is used.
    """
    words = len(answer.split())
    cosine = similarity(model, tokenizer, question, answer)
    if hint.strip():
        cosine = max(cosine, similarity(model, tokenizer, hint, answer))
    result = {"similarity": round(cosine, 3), "words": words, "short": words < 5}
    if nli is not None and hint.strip():
        probability = entailment(*nli, answer, hint)
        score = to_nli_score(probability)
        result.update(method="entailment", entailment=round(probability, 4))
    else:
        score = to_score(cosine)
        result.update(method="similarity")
    return {"score": score, "label": label_for(score), **result}


def default_dir(root):
    return Path(root) / "outputs" / "minilm"


def nli_dir(root):
    return Path(root) / "outputs" / "xenc_nli"
