FROM node:24.24.0-bookworm-slim AS base
WORKDIR /app
RUN npm install -g pnpm@10.34.5
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/

FROM base AS build
RUN pnpm install --frozen-lockfile
COPY apps/ apps/
COPY packages/ packages/
COPY tsconfig.json ./
COPY tests/ tests/
RUN pnpm build

FROM base AS production
RUN pnpm --filter @vela/server... install --prod --frozen-lockfile

FROM node:24.24.0-bookworm-slim
ENV NODE_ENV=production HOST=0.0.0.0 VELA_DATA=/data
WORKDIR /app
RUN useradd -m -u 10001 vela && install -d -o vela -g vela -m 700 /data
COPY --from=production /app/ ./
COPY apps/server/ apps/server/
COPY packages/shared/ packages/shared/
COPY --from=build /app/apps/web/dist/ apps/web/dist/
USER vela
EXPOSE 8000
CMD ["node", "apps/server/src/index.ts"]
