FROM node:22-alpine AS build
ENV HUSKY=0
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
RUN corepack enable
WORKDIR /repo
COPY . .
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile
RUN pnpm --filter @whk/db generate
RUN pnpm --filter @whk/worker build

FROM node:22-alpine AS runtime
# Default is production. docker-compose overrides this for the local stack.
ENV NODE_ENV=production
WORKDIR /repo
COPY --from=build --chown=node:node /repo ./
WORKDIR /repo/apps/worker
USER node
CMD ["node", "dist/main.js", "--role=all"]