# Getting started

## Prerequisites

- Node.js 24 (the version the Dockerfile uses)
- pnpm 10 (pinned in `package.json` through `packageManager`)
- Docker or Podman, if you want a local Postgres
- A Resend account and a Google OAuth client for email and Google sign-in

## Environment variables

Copy `.env.example` to `.env`. `src/env.js` validates every variable at build and dev time and treats empty strings as missing.

| Variable               | Required                         | Purpose                                                                                                                                                     |
| ---------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`         | Yes                              | Postgres connection string. Used by the app and by `prisma.config.ts`.                                                                                      |
| `NEXT_PUBLIC_BASE_URL` | No, defaults to `localhost:3000` | Public origin. Used for auth callbacks, email links and Better Auth's trusted origins.                                                                      |
| `BETTER_AUTH_SECRET`   | Yes                              | Signs sessions and tokens. Better Auth reads it straight from `process.env`, so `src/env.js` doesn't check it. Generate one with `openssl rand -base64 32`. |
| `GOOGLE_CLIENT_ID`     | Yes                              | Google OAuth client. Add `<base url>/api/auth/callback/google` as a redirect URI.                                                                           |
| `GOOGLE_CLIENT_SECRET` | Yes                              | Google OAuth secret.                                                                                                                                        |
| `RESEND_API_KEY`       | Yes                              | Sends verification, password reset, magic link and invitation emails.                                                                                       |
| `RESEND_FROM_EMAIL`    | Yes                              | Sender address. It must be on a domain you verified in Resend.                                                                                              |

Set `SKIP_ENV_VALIDATION=1` to skip validation, for example in a container build.

## Local database

The shared database is a remote Neon instance. Don't run migrations or write test data against it. For local work, start a throwaway Postgres:

```bash
./start-database.sh
```

This starts a `pgvector/pgvector:pg17` container called `postgres-server` on port 5432. Point `DATABASE_URL` at `postgresql://postgres:password@localhost:5432/postgres` and apply the migrations:

```bash
pnpm db:migrate
```

## First run

```bash
pnpm install
pnpm db:generate     # generates the Prisma client into src/generated/prisma (gitignored)
pnpm hooks:install   # turns on the pre-push hook
pnpm dev
```

Open http://localhost:3000. Any route that needs a session sends you to `/signin`. After you sign up and verify your email, you're asked to create your first workspace.

## Scripts

| Script                               | What it does                                                                |
| ------------------------------------ | --------------------------------------------------------------------------- |
| `pnpm dev`                           | Starts the Next.js dev server.                                              |
| `pnpm build` / `pnpm start`          | Builds and serves the production app (standalone output).                   |
| `pnpm preview`                       | Builds, then starts.                                                        |
| `pnpm typecheck`                     | Runs `tsc --noEmit`.                                                        |
| `pnpm lint` / `pnpm lint:fix`        | Runs ESLint with type-aware rules.                                          |
| `pnpm format:check` / `format:write` | Runs Prettier with the Tailwind class sorter.                               |
| `pnpm check`                         | Runs lint, then typecheck.                                                  |
| `pnpm db:generate`                   | Regenerates the Prisma client. Run it after every schema change.            |
| `pnpm db:migrate`                    | Applies pending migrations (`prisma migrate deploy`).                       |
| `pnpm db:push`                       | Pushes the schema without a migration. Use it only on a throwaway database. |
| `pnpm db:studio`                     | Opens Prisma Studio.                                                        |

## Before you push

`typecheck`, `lint` and `format:write` must all pass. The pre-push hook (`.githooks/pre-push`) runs `format:check`, `lint` and `build`. The build overwrites `.next`, so restart a running dev server afterwards.
