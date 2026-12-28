"""Wrapper around the pretrained (frozen) wav2vec2 phoneme model. Needs torch and transformers."""

import json
from pathlib import Path

import numpy as np

from .gop import phone_emissions

MODEL_NAME = "facebook/wav2vec2-lv-60-espeak-cv-ft"


def load_audio(path, target_rate=16000):
    import soundfile as sf
    from scipy.signal import resample_poly

    audio, rate = sf.read(str(path), dtype="float32", always_2d=True)
    audio = audio.mean(axis=1)
    if rate != target_rate:
        audio = resample_poly(audio, target_rate, rate).astype("float32")
    return audio


class AcousticModel:
    def __init__(self, source=MODEL_NAME, device=None):
        import torch
        from transformers import Wav2Vec2FeatureExtractor, Wav2Vec2ForCTC

        self.torch = torch
        self.device = device or ("cuda" if torch.cuda.is_available() else "cpu")
        local = Path(source)
        if local.is_dir():
            vocab_path = local / "vocab.json"
        else:
            from huggingface_hub import hf_hub_download

            vocab_path = Path(hf_hub_download(source, "vocab.json"))
        # vocab.json is read directly, so the espeak / phonemizer tools are not needed.
        self.vocab = json.loads(vocab_path.read_text(encoding="utf-8"))
        self.extractor = Wav2Vec2FeatureExtractor.from_pretrained(source)
        self.model = Wav2Vec2ForCTC.from_pretrained(source).to(self.device).eval()

    def emissions(self, audio):
        inputs = self.extractor(audio, sampling_rate=16000, return_tensors="pt")
        with self.torch.inference_mode():
            logits = self.model(inputs.input_values.to(self.device)).logits[0]
            log_probs = self.torch.log_softmax(logits.float(), dim=-1).cpu().numpy()
        return phone_emissions(log_probs.astype(np.float64), self.vocab)

    def save(self, out_dir):
        """Save a local copy so the laptop or server can run without internet."""
        out = Path(out_dir)
        out.mkdir(parents=True, exist_ok=True)
        self.model.save_pretrained(out)
        self.extractor.save_pretrained(out)
        (out / "vocab.json").write_text(json.dumps(self.vocab, ensure_ascii=False), encoding="utf-8")
