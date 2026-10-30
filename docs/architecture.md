# Architecture

## Stack

| Layer     | Choice                                                                           |
| --------- | -------------------------------------------------------------------------------- |
| Framework | Next.js 16 (App Router, `output: "standalone"`), React 19, TypeScript 6 (strict) |
| API       | tRPC 11 with superjson, TanStack Query 5                                         |
| Data      | Prisma 7 with the `pg` driver adapter, PostgreSQL                                |
| Auth      | Better Auth 1.7 with the `magicLink`, `organization` and `nextCookies` plugins   |
| Email     | Resend                                                                           |
| UI        | shadcn/ui (Radix), Tailwind CSS v4, lucide icons, sonner toasts, next-themes     |
| Forms     | react-hook-form, zod 4                                                           |

## Layout

```
prisma/
  schema.prisma          Data model
  migrations/            SQL migrations, applied in order
src/
  app/
    (auth)/              Public auth pages: signin, signup, verify-email, check-inbox,
                         forgot-password, reset-password, invite/[id]
    (dashboard)/         Signed-in app: home, prompts, integrations, help, feedback, settings
      _components/       Sidebar, page header, workspace gate and onboarding
    api/auth/[...all]/   Better Auth handler
    api/trpc/[trpc]/     tRPC handler
    auth/error/          Shared page for OAuth and magic-link errors
  components/            App-level components (brand logo, empty and error states, avatars)
  components/ui/         shadcn primitives. Add new ones with the shadcn CLI.
  hooks/                 useIsMobile, useModKey
  lib/
    auth.ts              Better Auth server config
    auth-client.tsx      Better Auth React client
    auth-errors.ts       Error codes mapped to user-facing copy
    errors.ts            getErrorMessage for tRPC client errors
    workspace.ts         Roles and permission helpers, shared by server and UI
    schemas/             Zod schemas shared by forms and procedures
  server/
    api/trpc.ts          Context, procedures, error formatter
    api/root.ts          Root router
    api/routers/         One file per domain
    api/better-auth.ts   callAuth: maps Better Auth errors to TRPCError
    db.ts                Prisma client used by tRPC
  services/db/           Prisma client used by Better Auth
  trpc/                  React provider (react.tsx), RSC caller (server.ts), query client
  styles/globals.css     Tailwind setup and theme tokens
  env.js                 Typed, validated environment variables
  proxy.ts               Session check on every page request
```

Route folders keep their private components in `_components/` next to the page that uses them.

## Request flow

1. **Proxy.** `src/proxy.ts` is Next 16's replacement for `middleware.ts`. It runs on every page except `/api`, static assets and the public auth routes. A request with no session is redirected to `/signin`. A request with an `?error=` query is sent to `/auth/error`.
2. **Dashboard shell.** `(dashboard)/layout.tsx` is a client component. It waits for `authClient.useSession()` and then renders `WorkspaceGate`. The gate loads `workspace.list`, activates the first workspace if the session has none, and shows onboarding when the user has no workspaces at all.
3. **Data.** Pages call tRPC hooks (`api.<router>.<procedure>.useQuery()`). Requests are batched and streamed to `/api/trpc` through `httpBatchStreamLink`.
4. **Context.** Each request reads the Better Auth session from the headers and exposes `{ session, db, headers }` to procedures.

Server components can call procedures directly through `api` from `@/trpc/server`, and pass prefetched data down with `HydrateClient`. The current pages fetch on the client.

## tRPC

### Routers

| Router       | Procedures                                                                                                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `health`     | `check` (public)                                                                                                                                                                |
| `prompts`    | `list`, `create`, `update`, `delete`. Scoped to the signed-in user.                                                                                                             |
| `feedback`   | `create`                                                                                                                                                                        |
| `support`    | `create`                                                                                                                                                                        |
| `workspace`  | `list`, `current`, `create`, `setActive`, `update`, `leave`, `delete`, `members.updateRole`, `members.remove`, `invitations.create`, `invitations.resend`, `invitations.cancel` |
| `invitation` | `get` (public), `listMine`, `accept`, `decline`                                                                                                                                 |

### Procedures

- `publicProcedure` has no auth requirement.
- `privateProcedure` throws `UNAUTHORIZED` when there is no session and narrows `ctx.session.user` to non-null.
- Both log how long each call took. In development they also add 100 to 500 ms of random latency, so loading states actually show up.

### Errors

- The error formatter replaces the message of every `INTERNAL_SERVER_ERROR` with "Something went wrong. Please try again." and attaches flattened zod errors as `data.zodError`.
- Throw a `TRPCError` with a code and a user-facing message for expected failures.
- Wrap every Better Auth call in `callAuth()`. It maps `APIError` statuses to tRPC codes, swaps known error codes for friendlier copy, and replaces "organization" with "workspace" in the rest.
- On the client, `getErrorMessage(error, fallback)` returns the server message only when it's safe to show: not an internal error and not a validation error. Otherwise it returns the fallback. Show the result in a `sonner` toast or a `FieldError`.

### Adding a feature

1. Add the model to `prisma/schema.prisma`, write the migration (see [database.md](database.md)) and run `pnpm db:generate`.
2. Put the zod input schema in `src/lib/schemas/<domain>.ts` so the form and the procedure share it.
3. Create `src/server/api/routers/<domain>.ts` with `privateProcedure` and register it in `root.ts`.
4. Use it from the page with `api.<domain>.*`. After a mutation, invalidate with `api.useUtils()`.
