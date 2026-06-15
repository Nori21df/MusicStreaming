# syntax=docker/dockerfile:1

FROM node:20-alpine AS base
WORKDIR /app
# libc6-compat helps some native deps run on alpine.
RUN apk add --no-cache libc6-compat

# ---- Dependencies + build --------------------------------------------------
FROM base AS build
COPY package.json package-lock.json* ./
# Install everything (incl. dev deps) so we can build, generate Prisma client,
# and run the TypeScript scan script at runtime.
RUN npm install
COPY . .
RUN npx prisma generate
RUN npm run build

# ---- Runner ----------------------------------------------------------------
FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000

# Copy the fully-built app with all node_modules (needed for `next start`,
# `prisma migrate deploy`, and the `tsx` scan script).
COPY --from=build /app ./

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs \
  && chown -R nextjs:nodejs /app
USER nextjs

EXPOSE 3000

# Invoke via `sh` so an unset executable bit (e.g. Windows checkout) is harmless.
ENTRYPOINT ["sh", "./docker-entrypoint.sh"]
