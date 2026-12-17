FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    MODEL_CACHE_DIR=/models \
    HOME=/home/app

# ffmpeg is called by app/core/audio.py
RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# Non-root user. /models is created and owned before the volume is mounted,
# so the named volume inherits this ownership.
RUN useradd --create-home --uid 1000 app \
    && mkdir /models \
    && chown app:app /models

WORKDIR /app

# Dependencies first, so code changes do not reinstall them.
# torch (grammar model) comes from the CPU index: the default build brings about 2 GB of CUDA libraries.
RUN pip install torch==2.16.0 --index-url https://download.pytorch.org/whl/cpu
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY app ./app

USER app
EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]