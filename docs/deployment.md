# Deployment

The app builds to a Next.js standalone server (`output: "standalone"`) and needs a Postgres database and the environment variables listed in [getting-started.md](getting-started.md#environment-variables).

## Build requirements

- **Prisma client.** It's gitignored and nothing generates it automatically, so run `pnpm db:generate` before `pnpm build`. `prisma.config.ts` needs `DATABASE_URL` to be set, but generation never connects to it, so a placeholder URL works.
- **Environment variables.** `next.config.js` imports `src/env.js`, so the build fails unless every variable is set. If secrets are only available at runtime, build with `SKIP_ENV_VALIDATION=1`.
- **Public variables.** `NEXT_PUBLIC_BASE_URL` is inlined into the client bundle at build time. Set it to the production origin before you build.

## Docker

The `Dockerfile` has three stages:

1. **deps** installs packages with `pnpm i --frozen-lockfile`.
2. **builder** runs `pnpm run build`.
3. **runner** copies `.next/standalone`, `.next/static` and `public`, then runs `node server.js` on port 3000 as a non-root user.

As written, the builder stage doesn't run `prisma generate` and doesn't set `SKIP_ENV_VALIDATION`, so a clean `docker build` fails. Before you use it, change the build step to:

```dockerfile
ARG NEXT_PUBLIC_BASE_URL
ENV SKIP_ENV_VALIDATION=1
RUN corepack enable pnpm \
  && DATABASE_URL=postgresql://build@localhost:5432/build pnpm db:generate \
  && pnpm run build
```

## Migrations

Apply migrations with `pnpm db:migrate` (`prisma migrate deploy`) as a separate release step, before the new version starts serving traffic. The runner image doesn't include the Prisma CLI.

## Auth checklist

- Set `NEXT_PUBLIC_BASE_URL` to the production origin. Better Auth uses it for callbacks, email links and trusted origins.
- Add `<origin>/api/auth/callback/google` to the Google OAuth client.
- Verify the `RESEND_FROM_EMAIL` domain in Resend.
- Use a unique, strong `BETTER_AUTH_SECRET` for each environment.
