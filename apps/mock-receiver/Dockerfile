FROM node:22-alpine AS build
ENV HUSKY=0
# Only used so prisma.config.ts resolves during generate. Not used at runtime.
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
RUN corepack enable
WORKDIR /repo
COPY . .
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile
RUN pnpm --filter @whk/db generate
RUN pnpm --filter @whk/api build

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /repo
# Copy the full workspace so every symlinked pnpm dependency resolves.
COPY --from=build --chown=node:node /repo ./
WORKDIR /repo/apps/api
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/livez || exit 1
CMD ["node", "dist/main.js"]