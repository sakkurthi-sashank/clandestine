# CLAUDE.md

Clandestine: Next.js 15 (App Router) · tRPC v11 · Prisma 7 · Better Auth 1.6 · shadcn/ui on Tailwind v4 · Resend · pnpm.

## Commands

- `pnpm typecheck` · `pnpm lint` · `pnpm format:write` must all pass before you call anything done.
- `pnpm db:generate` after schema changes (client goes to `src/generated/prisma`, gitignored).
- The pre-push hook runs `format:check`, `lint` and `build`. The build overwrites `.next`, so the running dev server needs a restart afterwards.

## Ground rules

- Simplest fix that solves the actual problem. Fix the root cause, prefer config over code, and don't build infrastructure nobody asked for.
- Recommend one option instead of surveying many. Do the work, then report briefly.
- The database is a remote Neon instance. Never migrate, write to it, send real emails or restart the user's dev server without asking. Generate migrations with `prisma migrate diff`; test against a throwaway local Postgres.
- Commit or push only when asked. Conventional messages (`feat:`, `fix:`, `style:`, `chore:`), and no Claude co-author or "generated with" lines.

## Code

- No comments in code.
- Match the surrounding code: naming, file layout, idioms. Read neighbouring files first.
- Use shadcn primitives from `@/components/ui` and `cn()`. Don't restyle primitives when a `className` will do.
- Forms use react-hook-form + zod + the `Field*` components. Errors go through `getErrorMessage`, feedback through `sonner` toasts.
- Data goes through tRPC (`api` from `@/trpc/react`). Invalidate with `api.useUtils()` after mutations.
- Better Auth calls go through `auth.api.*` inside tRPC procedures, wrapped in `callAuth`. Enforce permissions on the server, then mirror them in the UI (`src/lib/workspace.ts`).
- Strict types, no `any`, and current APIs (`React.SubmitEvent`, zod 4's `z.email()` / `z.url()`).
- If the editor shows "error typed" ESLint warnings but `npx eslint src` is clean, the editor cache is stale. Restart the ESLint server; don't change the code.

## UI / UX

- Benchmark against Linear, Vercel and Notion. Follow the established pattern rather than inventing one.
- Dark is the default theme. Colours come only from the oklch tokens in `src/styles/globals.css`: untinted neutral grays, teal primary. Never hardcode colours, and check both themes.
- Elevation means small lightness steps: sidebar < panel < popover < hover. Hover and selected states must be visibly different from their surface.
- Density: 13px medium labels, 16px icons with `strokeWidth={1.75}`, 32px rows, `rounded-md`, 150ms colour transitions.
- Nothing moves when state changes. Keep row heights fixed and centre icons, avatars and logos on the same column in both collapsed and expanded sidebar states. Measure it; don't eyeball it.
- Everything interactive gets `cursor-pointer`, a visible hover state, a focus ring and keyboard support.
- Destructive actions need a confirm dialog. Deleting asks you to type the name. The danger zone uses a dashed red border.
- Copy is sentence case, plain and specific. Say "workspace", never "organization". Never report success that didn't happen.
- Every view handles loading (skeletons), empty, error and 390px mobile.
- Verify UI changes visually before calling them done: render in headless Chrome, look at the screenshots, check both themes.
