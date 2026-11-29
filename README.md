<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/light-logo.svg">
  <source media="(prefers-color-scheme: light)" srcset="public/dark-logo.svg">
  <img alt="Clandestine" src="public/dark-logo.svg" width="240">
</picture>

### The coding agent that works where your team already talks.

Mention Clandestine on a pull request, a Linear issue or a Slack thread. It picks up the task in an isolated sandbox,<br>runs Claude Code or Codex on your workspace's own model access, and replies in the same thread.

<br>

<img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-0d9488?style=flat-square&logo=nextdotjs&logoColor=white&labelColor=0a0a0a">
<img alt="React 19" src="https://img.shields.io/badge/React-19-0d9488?style=flat-square&logo=react&logoColor=white&labelColor=0a0a0a">
<img alt="tRPC 11" src="https://img.shields.io/badge/tRPC-11-0d9488?style=flat-square&logo=trpc&logoColor=white&labelColor=0a0a0a">
<img alt="Prisma 7" src="https://img.shields.io/badge/Prisma-7-0d9488?style=flat-square&logo=prisma&logoColor=white&labelColor=0a0a0a">
<img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-0d9488?style=flat-square&logo=typescript&logoColor=white&labelColor=0a0a0a">

[Features](#features) · [How it works](#how-it-works) · [Quick start](#quick-start) · [Configuration](#configuration) · [Architecture](#architecture)

<br>

<img alt="A tour of Clandestine: dashboard, sessions, activity, triggers, memory and connectors" src="public/demo/clandestine-demo.webp" width="100%">

</div>

<br>

## Features

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Triggers</h3>
      Decide when Clandestine starts and what it does. Built-ins cover pull request reviews, GitHub mentions, Linear delegation and Slack mentions. Add your own with an event, “only if” conditions, instructions, an agent, a GitHub access level and a 15, 30 or 60 minute limit.
    </td>
    <td width="50%" valign="top">
      <h3>Sessions</h3>
      Every task runs in its own E2B sandbox with the repository already cloned. Replies in the same thread continue the same session. Each one records the request, the result, the cost and the tokens used.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Memory</h3>
      “Remember …” and “forget …” take effect immediately. What the agent learns on its own arrives as a suggestion that someone approves first. Anything that looks like a key or token is refused.
    </td>
    <td width="50%" valign="top">
      <h3>Activity</h3>
      A live, threaded log of every event from Linear, GitHub and Slack, with what happened after it nested underneath. Secrets are redacted from excerpts.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Dashboard</h3>
      Sessions, success rate, spend and median time to result over 7, 30 or 90 days. It also shows what needs attention and how each trigger and connector is performing.
    </td>
    <td width="50%" valign="top">
      <h3>Providers</h3>
      Bring your own model access per workspace: Anthropic, OpenAI, Bedrock, Vertex AI, Foundry, Azure OpenAI or a custom gateway. Credentials are encrypted at rest and checked before use.
    </td>
  </tr>
</table>

### In practice

| Where           | You                                               | Clandestine                                                        |
| --------------- | ------------------------------------------------- | ------------------------------------------------------------------ |
| GitHub PR       | Comment `@clandestine review`                     | Reviews the change and posts findings ordered by severity          |
| GitHub issue    | `@clandestine fix the flaky receipt test`         | Reacts with 👀, does the work, then pushes a branch and opens a PR |
| Linear          | Assign the issue to Clandestine, or mention it    | Acknowledges, moves an assigned issue to started and replies there |
| Slack           | `@Clandestine why did checkout latency spike?`    | Answers in the thread                                              |
| Any of them     | `@clandestine remember we squash-merge into main` | Saves it right away, without starting a sandbox                    |
| The same thread | Reply with a follow-up                            | Continues the same session with its full context                   |

On GitHub, `@clandestine` is your GitHub App's slug. What the agent may do on GitHub (read only, comment, or push and open pull requests) is set per trigger.

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/how-it-works-dark.svg">
  <img alt="How Clandestine handles a request: receive, match, run and reply" src="docs/images/how-it-works-light.svg" width="100%">
</picture>

1. **Receive.** Each connector verifies the webhook signature and claims the delivery ID once, so retries never start duplicate work.
2. **Match.** A direct ask (a mention, a review request or a Linear delegation) gets exactly one answer, and your first matching custom trigger wins over the built-in. Ambient events, such as a pull request being opened, run every trigger that matches.
3. **Run.** The session starts an E2B sandbox from the `clandestine-agent` template, clones the repository and runs Claude Code or Codex. Its prompt carries the trigger's instructions, the workspace's memories and the GitHub access the trigger allows.
4. **Reply.** The agent's final message is posted back where the request came from. The sandbox is paused for follow-ups and cleaned up after three idle days.

### Agents and providers

| Agent       | Provider options                                                                            |
| ----------- | ------------------------------------------------------------------------------------------- |
| Claude Code | Anthropic API key · Amazon Bedrock · Google Vertex AI · Microsoft Foundry · Custom endpoint |
| Codex       | OpenAI API key · ChatGPT access token · Azure OpenAI · Custom endpoint                      |

Claude and ChatGPT consumer subscription sign-in isn't offered, because both vendors' terms don't allow third parties to store those credentials.

## Quick start

**Prerequisites:** Node.js 24+, pnpm 10.28+, Docker or Podman, an [E2B](https://e2b.dev) API key, and a public HTTPS URL so GitHub, Linear and Slack can reach your webhooks.

**1. Install**

```bash
git clone https://github.com/sakkurthi-sashank/r3.git clandestine
cd clandestine
corepack enable
pnpm install
```

**2. Start Postgres and configure the environment**

```bash
./start-database.sh
cp .env.example .env
```

The script starts Postgres on `localhost:5432`. Set `DATABASE_URL` to `postgresql://postgres:password@localhost:5432/postgres`, then fill in the rest of `.env` ([Configuration](#configuration)).

**3. Expose the app**

```bash
cloudflared tunnel --url http://localhost:3000
```

Set `NEXT_PUBLIC_BASE_URL` to the tunnel URL and open the app through it, not through `localhost`. Otherwise the connector callbacks can't read the sign-in cookies.

**4. Prepare the database and the sandbox template**

```bash
pnpm db:generate
pnpm db:migrate
pnpm sandbox:build
```

`sandbox:build` builds the E2B template with Claude Code and Codex preinstalled. You only need to run it once, and again after changing [`scripts/build-sandbox.ts`](scripts/build-sandbox.ts).

**5. Run**

```bash
pnpm dev
```

Sign up, create a workspace, connect GitHub, Linear or Slack under **Connectors** and add a provider under **Providers**. Then mention Clandestine.

## Configuration

Copy [`.env.example`](.env.example) to `.env`. [`src/env.js`](src/env.js) validates everything at startup. You can leave `E2B_API_KEY` empty and the app still runs, but sessions won't start.

| Variable                                                              | Purpose                                                                                                                          |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                        | PostgreSQL connection string                                                                                                     |
| `NEXT_PUBLIC_BASE_URL`                                                | Public URL of the app, with no trailing slash                                                                                    |
| `BETTER_AUTH_SECRET`                                                  | At least 32 characters (`openssl rand -hex 32`). Also encrypts provider credentials, so rotating it means reconnecting providers |
| `GOOGLE_CLIENT_ID` · `GOOGLE_CLIENT_SECRET`                           | Google sign-in                                                                                                                   |
| `RESEND_API_KEY` · `RESEND_FROM_EMAIL`                                | Verification, magic link, password reset and invitation emails                                                                   |
| `GITHUB_APP_SLUG` · `GITHUB_CLIENT_ID` · `GITHUB_CLIENT_SECRET`       | GitHub App identity and user authorization                                                                                       |
| `GITHUB_WEBHOOK_SECRET` · `GITHUB_PRIVATE_KEY`                        | GitHub webhook verification and installation tokens                                                                              |
| `LINEAR_CLIENT_ID` · `LINEAR_CLIENT_SECRET` · `LINEAR_WEBHOOK_SECRET` | Linear OAuth app and agent session webhooks                                                                                      |
| `SLACK_CLIENT_ID` · `SLACK_CLIENT_SECRET` · `SLACK_SIGNING_SECRET`    | Slack OAuth and request signing                                                                                                  |
| `E2B_API_KEY` · `E2B_TEMPLATE`                                        | Sandboxes. The template defaults to `clandestine-agent`                                                                          |

The callback and webhook URLs, permissions, scopes and events for each connector are in [`docs/Connector.md`](docs/Connector.md). Restart the dev server after editing `.env`.

## Architecture

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/architecture-dark.svg">
  <img alt="Clandestine architecture: GitHub, Linear and Slack, the Next.js app, E2B sandboxes, PostgreSQL, Resend and model providers" src="docs/images/architecture-light.svg" width="100%">
</picture>

| Layer        | Built with                                                                  |
| ------------ | --------------------------------------------------------------------------- |
| App          | Next.js 16 App Router, React 19, TypeScript                                 |
| API          | tRPC 11, TanStack Query, Zod 4                                              |
| Data         | PostgreSQL, Prisma 7                                                        |
| Auth         | Better Auth: email and password, magic links, Google, workspaces with roles |
| UI           | Tailwind CSS 4, shadcn/ui, Radix, Recharts                                  |
| Agents       | Claude Code and Codex in E2B sandboxes                                      |
| Integrations | Octokit, Linear SDK, Slack Web API, Resend                                  |

```text
src/
├── app/
│   ├── (auth)/           Sign in, sign up, invitations, password reset
│   ├── (dashboard)/      Dashboard, sessions, activity, triggers, memory, connectors, providers, settings
│   └── api/              Auth, tRPC, connector OAuth and webhooks, sandbox callbacks
├── components/           Shared UI built on shadcn/ui
├── lib/                  Shared definitions: triggers, providers, connectors, roles, secret patterns
└── server/
    ├── api/              tRPC routers and procedures
    ├── connectors/       GitHub, Linear and Slack: OAuth, webhook parsing and replies
    ├── providers/        Credential checks for each provider
    ├── sessions/         Dispatch, sandbox lifecycle, prompts and agent runners
    ├── triggers.ts       Trigger matching and selection
    ├── memory.ts         Remember and forget commands, suggestions, prompt budget
    └── activity.ts       Threaded activity log
prisma/                   Schema and migrations
scripts/build-sandbox.ts  E2B template definition
docs/Connector.md         Connector setup guide
```

## Scripts

| Command                                   | What it does                                             |
| ----------------------------------------- | -------------------------------------------------------- |
| `pnpm dev`                                | Start the dev server                                     |
| `pnpm build` · `pnpm start`               | Build and serve for production                           |
| `pnpm typecheck` · `pnpm lint`            | Type-check and lint                                      |
| `pnpm format:check` · `pnpm format:write` | Check or apply Prettier formatting                       |
| `pnpm db:generate`                        | Generate the Prisma client into `src/generated/prisma`   |
| `pnpm db:migrate`                         | Apply migrations                                         |
| `pnpm db:push` · `pnpm db:studio`         | Push the schema to a dev database, or browse it          |
| `pnpm sandbox:build`                      | Build the E2B sandbox template                           |
| `pnpm hooks:install`                      | Turn on the pre-push hook (format check, lint and build) |

## Deployment

The app builds as a standalone Next.js server, and the included [`Dockerfile`](Dockerfile) packages it.

```bash
docker build -t clandestine .
docker run --env-file .env -p 3000:3000 clandestine
```

- `NEXT_PUBLIC_BASE_URL` is inlined at build time, so build with your production values.
- Run `pnpm db:migrate` against the production database before starting a new version.
- Point every connector's callback and webhook URLs at the production domain.

## Security

- **Signed webhooks.** GitHub, Linear and Slack payloads are verified against their signing secrets, and each delivery is processed once.
- **Encrypted credentials.** Provider keys and tokens are encrypted before they're stored and are never sent back to the browser.
- **Scoped agents.** Each trigger sets what the agent may do on GitHub, and every session runs in its own sandbox with a time limit.
- **Untrusted input stays untrusted.** Issue bodies and threads can't write memories directly. Agent suggestions wait for approval, and memories are framed as guidance, never as permissions.
- **Server-side permissions.** Owner, admin and member roles are enforced in tRPC procedures, and the UI mirrors them.

## Contributing

```bash
pnpm hooks:install
pnpm typecheck && pnpm lint && pnpm format:check
```

Keep changes focused and follow the patterns in the surrounding code. Use conventional commit messages (`feat:`, `fix:`, `chore:`). For UI changes, check light and dark themes and a 390px viewport. Note any new environment variables or migrations in your pull request.

<div align="center">
<br>
<sub><a href="#">Back to top</a></sub>
</div>
