# Build context: the repo root (see docker-compose.yml).
FROM node:22-bookworm-slim AS build
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 NEXT_TELEMETRY_DISABLED=1
RUN corepack enable

WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile --filter @speakly/web...

COPY apps/web apps/web
# Next reads the rewrite addresses at build time, so they are build arguments.
ARG API_URL=http://api:4000
ENV API_URL=$API_URL ROLEPLAY_API_URL=$API_URL
ARG NEXT_PUBLIC_COURSES_API NEXT_PUBLIC_SPEECH_API NEXT_PUBLIC_ROLEPLAY_API
ENV NEXT_PUBLIC_COURSES_API=$NEXT_PUBLIC_COURSES_API NEXT_PUBLIC_SPEECH_API=$NEXT_PUBLIC_SPEECH_API NEXT_PUBLIC_ROLEPLAY_API=$NEXT_PUBLIC_ROLEPLAY_API
RUN pnpm --filter @speakly/web build

FROM node:22-bookworm-slim
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /repo
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /repo/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
