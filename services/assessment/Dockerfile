# Models are not in the image: they are mounted at /app/outputs (see README, "Docker").
FROM python:3.13-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    HOME=/home/app

# Non-root user
RUN useradd --create-home --uid 1000 app

WORKDIR /app

# Dependencies first, so code changes do not reinstall them
COPY requirements.txt .
# The CPU build of torch: the default Linux one brings several GB of GPU libraries.
RUN pip install torch==2.15.0 --index-url https://download.pytorch.org/whl/cpu \
    && pip install -r requirements.txt

COPY . .
RUN mkdir -p outputs && chown app:app outputs

USER app

# Listens on 127.0.0.1:8770 only, so it must share the API's network (docker-compose.yml).
CMD ["python", "-m", "service.app"]
