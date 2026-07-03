FROM node:24-slim AS base
COPY --from=oven/bun:1 /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app
ENV SKIP_ENV_VALIDATION=1

COPY . .
RUN --mount=type=cache,target=/root/.bun/install/cache bun install

ENV NODE_ENV=production
RUN cd apps/server && bun run build
ENV SKIP_ENV_VALIDATION=

EXPOSE 3000

# Apply the canonical prod-migrations to this container's DATABASE_URL, then start
# the server. A failed migration fails the deploy loudly instead of booting against
# a stale schema. Same image works for staging and prod (each has its own DATABASE_URL).
WORKDIR /app
CMD ["sh", "-c", "cd packages/db && bun run db:migrate:deploy && cd /app/apps/server && bun dist/index.mjs"]
