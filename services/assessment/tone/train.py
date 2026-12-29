"""Fine-tune a small speech encoder to guess the tone of voice (angry, happy, neutral, sad) from CREMA-D.

CREMA-D: 7,442 clips of 91 actors saying 12 fixed sentences (Open Database License). Whole actors are held out, so
the test result is for voices the model never heard. The best epoch is chosen on validation actors; test actors are
scored once. This learns ACTED emotion in American English: the score on test actors says nothing about how well it
judges real office speech.

Example (Kaggle, GPU): python train.py --data /kaggle/input --out /kaggle/working/tone_out
"""

import argparse
import json
import random
import re
import shutil
from pathlib import Path

import numpy as np

BASE_MODEL = "facebook/wav2vec2-base"  # Apache-2.0
SEED = 42
RATE = 16000
MAX_SECONDS = 4.0
LABELS = ["angry", "happy", "neutral", "sad"]
CODES = {"ANG": "angry", "HAP": "happy", "NEU": "neutral", "SAD": "sad"}  # disgust and fear are left out
NAME = re.compile(r"^(\d{4})_[A-Z]{3}_(ANG|HAP|NEU|SAD)_[A-Z]{1,2}\.wav$", re.IGNORECASE)


def find_clips(folder):
    """(path, actor, label) for every usable file; the folder layout does not matter."""
    clips = {}
    for path in sorted(Path(folder).rglob("*.wav")):
        found = NAME.match(path.name)
        if found:
            clips[path.name] = (
                str(path),
                int(found[1]),
                CODES[found[2].upper()],
            )  # same file in two folders counts once
    return list(clips.values())


def split_by_actor(clips, seed=SEED):
    """About two thirds of the actors for training and a sixth each for validation and testing."""
    actors = sorted({actor for _, actor, _ in clips})
    if len(actors) < 3:
        raise ValueError("Need clips from at least three actors.")
    random.Random(seed).shuffle(actors)
    held = max(1, round(len(actors) / 6))
    groups = {"test": set(actors[:held]), "validation": set(actors[held : 2 * held]), "train": set(actors[2 * held :])}
    return {name: [c for c in clips if c[1] in group] for name, group in groups.items()}


def load_audio(path):
    import soundfile as sf
    from scipy.signal import resample_poly

    audio, rate = sf.read(path, dtype="float32", always_2d=True)
    audio = audio.mean(axis=1)
    if rate != RATE:
        audio = resample_poly(audio, RATE, rate).astype("float32")
    return audio[: int(MAX_SECONDS * RATE)]


def augment(audio, rng):
    """Other microphones and rooms: change the volume and add a little noise."""
    audio = audio * rng.uniform(0.3, 1.5)
    return (audio + rng.standard_normal(len(audio)) * rng.uniform(0, 0.005)).astype("float32")


def predict(model, extractor, audios, device, batch_size=16):
    """Probability of each label for each clip."""
    import torch

    model.eval()
    out = []
    with torch.inference_mode():
        for start in range(0, len(audios), batch_size):
            batch = extractor(
                audios[start : start + batch_size],
                sampling_rate=RATE,
                padding=True,
                return_attention_mask=True,
                return_tensors="pt",
            ).to(device)
            out.extend(torch.softmax(model(**batch).logits.float(), dim=-1).cpu().numpy())
    return np.array(out)


def evaluate(truth, guessed):
    """Accuracy, accuracy averaged over the labels, and which label gets mistaken for which."""
    table = np.zeros((len(LABELS), len(LABELS)), dtype=int)
    for t, g in zip(truth, guessed, strict=False):
        table[t, g] += 1
    recall = [table[i, i] / table[i].sum() for i in range(len(LABELS)) if table[i].sum()]
    return {
        "n": int(len(truth)),
        "accuracy": float(np.mean(np.asarray(truth) == np.asarray(guessed))),
        "balanced_accuracy": float(np.mean(recall)),
        "confusion": table.tolist(),
    }


def baseline(train_audio, train_labels, test_audio):
    """Loudness per frequency band with a linear model: the bar the encoder has to beat."""
    from sklearn.linear_model import LogisticRegression
    from sklearn.pipeline import make_pipeline
    from sklearn.preprocessing import StandardScaler

    def features(audio):
        frames = np.lib.stride_tricks.sliding_window_view(np.pad(audio, (0, 512)), 512)[::256]
        power = np.abs(np.fft.rfft(frames * np.hanning(512))) ** 2
        bands = np.log(np.array([b.sum(axis=1) for b in np.array_split(power, 24, axis=1)]) + 1e-8)
        return np.concatenate([bands.mean(axis=1), bands.std(axis=1)])

    model = make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000))
    model.fit([features(a) for a in train_audio], train_labels)
    return model.predict([features(a) for a in test_audio])


def fine_tune(model, extractor, train, validation, device, epochs, batch_size, lr):
    """Keep the weights of the epoch with the best balanced accuracy on the validation actors."""
    import torch

    (audios, labels), (val_audio, val_labels) = train, validation
    model.to(device)
    optimizer = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=lr, weight_decay=0.01)
    steps = epochs * int(np.ceil(len(audios) / batch_size))
    schedule = torch.optim.lr_scheduler.OneCycleLR(optimizer, max_lr=lr, total_steps=steps, pct_start=0.1)
    scaler = torch.amp.GradScaler(device, enabled=device == "cuda")
    rng = np.random.default_rng(SEED)
    best, best_state, history = -1.0, None, []
    for epoch in range(1, epochs + 1):
        model.train()
        order = rng.permutation(len(audios))
        total = 0.0
        for start in range(0, len(audios), batch_size):
            index = order[start : start + batch_size]
            batch = extractor(
                [augment(audios[i], rng) for i in index],
                sampling_rate=RATE,
                padding=True,
                return_attention_mask=True,
                return_tensors="pt",
            ).to(device)
            target = torch.tensor([labels[i] for i in index], device=device)
            with torch.autocast(device, enabled=device == "cuda"):
                loss = torch.nn.functional.cross_entropy(model(**batch).logits, target)
            optimizer.zero_grad()
            scaler.scale(loss).backward()
            scaler.unscale_(optimizer)
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            scaler.step(optimizer)
            scaler.update()
            schedule.step()
            total += loss.item() * len(index)
        guessed = predict(model, extractor, val_audio, device).argmax(axis=1)
        score = evaluate(val_labels, guessed)["balanced_accuracy"]
        history.append({"epoch": epoch, "train_loss": total / len(audios), "validation_balanced_accuracy": score})
        print(
            f"  epoch {epoch}: train loss {total / len(audios):.3f}  validation balanced accuracy {score:.3f}",
            flush=True,
        )
        if score > best:
            best, best_state = score, {k: v.detach().cpu().clone() for k, v in model.state_dict().items()}
    model.load_state_dict(best_state)
    return history


def report_text(metrics):
    lines = [
        "# Tone training report",
        "",
        "## Results on actors not used for training",
        "",
        "| model | clips | accuracy | balanced accuracy |",
        "| --- | --- | --- | --- |",
    ]
    for name, m in metrics["test"].items():
        lines.append(f"| {name} | {m['n']} | {m['accuracy']:.3f} | {m['balanced_accuracy']:.3f} |")
    lines += [
        "",
        "Guessing at random scores about 0.25.",
        "",
        "## Fine-tuned model: true tone (rows) against guess (columns)",
        "",
        "| | " + " | ".join(LABELS) + " |",
        "|" + " --- |" * (len(LABELS) + 1),
    ]
    for label, row in zip(LABELS, metrics["test"]["fine-tuned encoder"]["confusion"], strict=False):
        lines.append(f"| {label} | " + " | ".join(str(v) for v in row) + " |")
    lines += [
        "",
        "## Limits",
        "",
        "Acted emotion, 12 fixed English sentences, mostly American speakers. These numbers do not show how well "
        "the model judges the tone of employees speaking. Test it on consented recordings of your own before use.",
        "",
    ]
    return "\n".join(lines)


def run(clips, model, extractor, out_dir, device, epochs=6, batch_size=16, lr=3e-5, base_model=BASE_MODEL):
    out = Path(out_dir)
    (out / "model").mkdir(parents=True, exist_ok=True)
    (out / "report").mkdir(parents=True, exist_ok=True)
    split = split_by_actor(clips)
    print(
        ", ".join(f"{name}: {len(part)} clips from {len({c[1] for c in part})} actors" for name, part in split.items())
    )
    data = {
        name: ([load_audio(c[0]) for c in part], [LABELS.index(c[2]) for c in part]) for name, part in split.items()
    }
    test_audio, test_labels = data["test"]

    base_guess = baseline(*data["train"], test_audio)
    history = fine_tune(model, extractor, data["train"], data["validation"], device, epochs, batch_size, lr)
    guessed = predict(model, extractor, test_audio, device).argmax(axis=1)
    metrics = {
        "history": history,
        "test_actors": sorted({c[1] for c in split["test"]}),
        "test": {
            "band-loudness baseline": evaluate(test_labels, base_guess),
            "fine-tuned encoder": evaluate(test_labels, guessed),
        },
    }

    model.save_pretrained(out / "model", safe_serialization=True)
    extractor.save_pretrained(out / "model")
    (out / "model" / "info.json").write_text(json.dumps({"base_model": base_model, "labels": LABELS}))
    (out / "report" / "metrics.json").write_text(json.dumps(metrics, indent=2))
    (out / "report" / "report.md").write_text(report_text(metrics), encoding="utf-8")
    return metrics


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", default="/kaggle/input", help="folder holding the CREMA-D .wav files")
    parser.add_argument("--out", default="outputs/tone")
    parser.add_argument("--epochs", type=int, default=6)
    args = parser.parse_args(argv)

    import torch
    from transformers import AutoFeatureExtractor, AutoModelForAudioClassification

    random.seed(SEED)
    torch.manual_seed(SEED)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print("Running on", device)
    clips = find_clips(args.data)
    if len(clips) < 4000:
        raise SystemExit(
            f"Found {len(clips)} usable clips, expected about 4,900. Add the CREMA-D dataset with Add Input."
        )
    extractor = AutoFeatureExtractor.from_pretrained(BASE_MODEL)
    model = AutoModelForAudioClassification.from_pretrained(
        BASE_MODEL,
        num_labels=len(LABELS),
        id2label=dict(enumerate(LABELS)),
        label2id={label: i for i, label in enumerate(LABELS)},
    )
    model.freeze_feature_encoder()
    run(clips, model, extractor, args.out, device, args.epochs)

    out = Path(args.out)
    for name in ("model", "report"):
        shutil.make_archive(str(out / f"tone_{name}_download"), "zip", out / name)
    print((out / "report" / "report.md").read_text(encoding="utf-8"))
    print("Download the tone_*_download.zip files from", out.resolve())


if __name__ == "__main__":
    main()
