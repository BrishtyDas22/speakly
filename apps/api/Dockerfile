# Build context: the repo root (see docker-compose.yml).
FROM node:22-bookworm-slim

# openssl for Prisma, ffmpeg for Role Play recordings.
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ffmpeg \
    && rm -rf /var/lib/apt/lists/*
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable

WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @speakly/api...

COPY apps/api apps/api
RUN pnpm --filter @speakly/api build

WORKDIR /repo/apps/api
EXPOSE 4000
# Applies new migrations first, so a pull with a schema change needs no extra step.
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && node dist/main.js"]
