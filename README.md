# Clandestine

A multi-workspace web app built with Next.js 16, tRPC, Prisma, Better Auth and shadcn/ui.

Users sign in with a password, a magic link or Google, belong to one or more workspaces with owner, admin and member roles, and invite others by email. Inside a workspace they keep a personal prompt library and can send feedback and support requests.

## Quick start

```bash
pnpm install
cp .env.example .env      # fill in the values, see docs/getting-started.md
pnpm db:generate
pnpm hooks:install
pnpm dev
```

## Documentation

| Doc                                                | Covers                                                        |
| -------------------------------------------------- | ------------------------------------------------------------- |
| [Getting started](docs/getting-started.md)         | Prerequisites, environment variables, local database, scripts |
| [Architecture](docs/architecture.md)               | Stack, folder layout, request flow, tRPC conventions          |
| [Auth and workspaces](docs/auth-and-workspaces.md) | Sign-in flows, sessions, roles, permissions, invitations      |
| [Database](docs/database.md)                       | Data model, Prisma clients, migration workflow                |
| [UI](docs/ui.md)                                   | Theme tokens, layout shell, shared components, page patterns  |
| [Deployment](docs/deployment.md)                   | Production build, Docker, migrations in production            |

Contribution rules for humans and agents live in [CLAUDE.md](CLAUDE.md).
