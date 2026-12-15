"""Convert uploaded audio to the format speech models expect."""

import subprocess
from pathlib import Path

SAMPLE_RATE = 16_000
FFMPEG_TIMEOUT_SECONDS = 120


class AudioConversionError(Exception):
    """The input could not be decoded as audio."""


def to_wav_16k_mono(source: Path, target: Path) -> Path:
    """Convert any audio file to 16 kHz mono PCM wav.

    Silence is kept on purpose: fluency scoring needs the pauses.
    """
    command = [
        "ffmpeg",
        "-nostdin",
        "-y",
        "-i",
        str(source),
        "-vn",
        "-ac",
        "1",
        "-ar",
        str(SAMPLE_RATE),
        "-c:a",
        "pcm_s16le",
        str(target),
    ]
    try:
        subprocess.run(
            command,
            check=True,
            capture_output=True,
            timeout=FFMPEG_TIMEOUT_SECONDS,
        )
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as error:
        raise AudioConversionError("Could not read the audio file.") from error
    return target
