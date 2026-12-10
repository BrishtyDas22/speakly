# AI routers

One file per part, for example `speech_analyzer.py`, `roleplay.py`, `voice_assessment.py`.
Each file defines `router = APIRouter()` and is registered in `app/main.py`.

Rules:
- Pretrained models only. Load a model once at startup, not on every request.
- Model files are downloaded into `MODEL_CACHE_DIR` (a Docker volume). Never commit model files.
- Every new endpoint gets at least one test in `tests/`.
- Shared helpers (audio conversion with ffmpeg, model loading) go in `app/core/`; tell the repo owner before changing them.
