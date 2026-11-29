<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/light-logo.svg">
    <img alt="Clandestine" src="public/light-logo.svg" width="280">
  </picture>
</p>

<p align="center">
  <strong>An agent workspace for turning messages and repository events into focused engineering sessions.</strong>
</p>

---

Clandestine connects developer workflows, coding agents, and execution sandboxes in one workspace. Team members can start work from Linear, GitHub, or Slack, then review activity, sessions, memory, and provider configuration from a shared dashboard.

## Features

- **Workspace-native agent sessions** — Queue, run, resume, and review coding tasks across Claude Code and Codex.
- **Team triggers** — Define when and how incoming connector events start agent sessions.
- **Multi-platform connectors** — Connect Linear, GitHub, and Slack with OAuth and webhook handling.
- **Isolated execution** — Run agents in E2B sandboxes with repository setup, turn limits, and resumable sessions.
- **Provider flexibility** — Configure Anthropic, OpenAI, Amazon Bedrock, Google Vertex, Microsoft Foundry, Azure OpenAI, and compatible gateways.
- **Persistent memory** — Store workspace knowledge and associate it with the sessions that created or used it.
- **Activity feed** — Follow trigger runs, agent progress, memories, and failures in one timeline.
- **Workspace administration** — Manage members, invitations, roles, connections, feedback, and support requests.

## How it works

```text
Linear / GitHub / Slack
          |
          v
    Connector webhooks
          |
          v
  Trigger evaluation
          |
          v
    Agent session
          |
          v
  E2B sandbox + provider
          |
          v
 Activity, results, and memory
```

The application stores authentication, workspaces, connections, triggers, provider credentials, sessions, activity, and memory in PostgreSQL through Prisma.

## Stack

- **Application:** Next.js App Router, React, TypeScript
- **API:** tRPC
- **Database:** PostgreSQL, Prisma
- **Authentication:** Better Auth
- **UI:** Tailwind CSS, shadcn/ui, Radix primitives
- **Execution:** E2B sandboxes
- **Agents:** Claude Code and Codex
- **Email:** Resend
- **Testing:** Vitest

## Primitives

| Area       | Purpose                                                                    |
| ---------- | -------------------------------------------------------------------------- |
| Workspaces | Separate members, connections, providers, triggers, sessions, and memory   |
| Connectors | Receive and authenticate events from external platforms                    |
| Triggers   | Route external events into agent sessions with repository and run settings |
| Providers  | Store and verify credentials for supported model runtimes                  |
| Sessions   | Track prompts, turns, sandbox state, usage, results, and failures          |
| Memory     | Preserve reusable workspace context across sessions                        |
| Activity   | Record a unified history of runs and outcomes                              |

## Prerequisites

- Node.js 24 or newer
- pnpm 10.28.2 or newer
- PostgreSQL 17 (Docker or Podman can provide a local instance)
- Credentials for the integrations you intend to enable
- An E2B API key for isolated agent sessions

## Local development

### 1. Install dependencies

```bash
corepack enable
pnpm install
```

### 2. Start a local PostgreSQL instance

```bash
./start-database.sh
```

This script starts a local PostgreSQL container on port `5432` with the database connection:

```text
postgresql://postgres:password@localhost:5432/postgres
```

Docker or Podman is required.

### 3. Configure environment variables

Create an environment file:

```bash
cp .env.example .env
```

Set the required values documented in `.env.example`. The environment contract is validated in [`src/env.js`](src/env.js).

At minimum, application startup requires:

- `DATABASE_URL`
- `BETTER_AUTH_SECRET`
- `NEXT_PUBLIC_BASE_URL`
- Google OAuth credentials
- Resend credentials
- Integration credentials for each enabled connector

Generate an authentication secret with:

```bash
openssl rand -hex 32
```

Use a public HTTPS URL for connector callbacks and webhooks. The local development details are documented in [`docs/Connector.md`](docs/Connector.md).

### 4. Prepare the database

Generate the Prisma client and apply migrations to a development database:

```bash
pnpm db:generate
pnpm db:migrate
```

Do not run migrations against a remote production database without a reviewed migration plan.

### 5. Start the application

```bash
pnpm dev
```

Open `http://localhost:3000`, or the public base URL configured for your local tunnel.

## Environment

| Variable                                                              | Purpose                                            |
| --------------------------------------------------------------------- | -------------------------------------------------- |
| `DATABASE_URL`                                                        | PostgreSQL connection string                       |
| `NEXT_PUBLIC_BASE_URL`                                                | Public application URL                             |
| `BETTER_AUTH_SECRET`                                                  | Better Auth signing secret                         |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`                           | Google sign-in                                     |
| `RESEND_API_KEY` / `RESEND_FROM_EMAIL`                                | Verification, password reset, and workspace emails |
| `LINEAR_CLIENT_ID` / `LINEAR_CLIENT_SECRET` / `LINEAR_WEBHOOK_SECRET` | Linear OAuth and webhooks                          |
| `GITHUB_APP_SLUG` / `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`       | GitHub App identification and OAuth                |
| `GITHUB_WEBHOOK_SECRET` / `GITHUB_PRIVATE_KEY`                        | GitHub webhook verification and App authentication |
| `SLACK_CLIENT_ID` / `SLACK_CLIENT_SECRET` / `SLACK_SIGNING_SECRET`    | Slack OAuth and webhook verification               |
| `E2B_API_KEY` / `E2B_TEMPLATE`                                        | Sandbox execution                                  |

Restart the development server after changing environment variables.

## Connector setup

Clandestine supports:

- **Linear:** assign or mention Clandestine on issues and receive agent session events.
- **GitHub:** mention the Clandestine GitHub App on issues or pull requests.
- **Slack:** mention Clandestine in channels where the app is installed.

Follow [`docs/Connector.md`](docs/Connector.md) for callback URLs, webhook settings, permissions, events, and environment mappings.

## Provider setup

Providers are configured per workspace under **Providers**. The application supports:

- Claude Code
  - Anthropic API
  - Amazon Bedrock
  - Google Vertex
  - Microsoft Foundry
  - Anthropic-compatible gateways
- Codex
  - OpenAI API
  - ChatGPT access tokens
  - Azure OpenAI
  - OpenAI-compatible gateways

Provider secrets are encrypted before storage and can be verified before use.

## Commands

| Command             | Description                                   |
| ------------------- | --------------------------------------------- |
| `pnpm dev`          | Start the development server                  |
| `pnpm build`        | Create a production build                     |
| `pnpm start`        | Serve the production build                    |
| `pnpm test`         | Run the Vitest suite                          |
| `pnpm typecheck`    | Run TypeScript checks                         |
| `pnpm lint`         | Run ESLint                                    |
| `pnpm format:check` | Check formatting                              |
| `pnpm format:write` | Format source and documentation               |
| `pnpm db:generate`  | Generate the Prisma client                    |
| `pnpm db:migrate`   | Deploy migrations                             |
| `pnpm db:push`      | Push schema changes to a development database |
| `pnpm db:studio`    | Open Prisma Studio                            |

Before submitting a change, run:

```bash
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test
```

## Docker

Build the application image:

```bash
docker build -t clandestine .
```

Run it with a production database and environment configuration:

```bash
docker run --env-file .env -p 3000:3000 clandestine
```

The container expects all build-time and runtime environment validation requirements to be satisfied. Use a persistent PostgreSQL instance rather than the local development database script.

## Repository layout

```text
src/app/             Next.js routes and feature components
src/components/      Shared UI and workflow components
src/lib/             Schemas, integrations, and client utilities
src/server/          tRPC routers, connectors, providers, and session services
src/trpc/            tRPC client and server setup
prisma/schema.prisma Database schema
prisma/migrations/   Prisma migration history
docs/                Integration setup guides
scripts/             Build and development utilities
tests/               Test files
```

## Security

- Keep database credentials, webhook secrets, private keys, provider secrets, and auth secrets out of source control.
- Provider credentials are encrypted before they are persisted.
- Connector webhook signatures and Slack signing secrets should always be verified.
- Restrict workspace operations with server-side permissions and review UI permissions in the same context.
- Use HTTPS and exact public callback URLs in deployed environments.

## Contributing

Contributions are welcome. Keep changes focused, follow the existing TypeScript and component patterns, and include tests for behavior that changes or introduces new edge cases.

Before opening a pull request:

1. Run the type checker, linter, formatter check, and test suite.
2. Document environment or migration requirements.
3. Verify UI changes in both light and dark themes where applicable.
