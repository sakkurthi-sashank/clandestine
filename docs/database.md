# Database

PostgreSQL through Prisma 7. The schema is in `prisma/schema.prisma`, and the generated client goes to `src/generated/prisma`, which is gitignored. Run `pnpm db:generate` after cloning and after every schema change.

## Models

| Model                                        | Owner       | Purpose                                                                                                                                 |
| -------------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `User`, `Session`, `Account`, `Verification` | Better Auth | Identity, sessions, linked providers and passwords, email and reset tokens. `Session.activeOrganizationId` tracks the active workspace. |
| `Organization`, `Member`, `Invitation`       | Better Auth | Workspaces, memberships with a `role`, and pending invites. A user can be a member of a workspace only once.                            |
| `Prompt`                                     | App         | Personal prompt library. Each prompt belongs to a user, not a workspace. Name up to 120 characters, content up to 8,000.                |
| `Feedback`                                   | App         | Feedback with a category (`BUG`, `FEATURE`, `IMPROVEMENT`, `OTHER`), an optional 1–5 rating, and a contact opt-in.                      |
| `SupportRequest`                             | App         | Support tickets with a topic, a priority (`LOW` to `URGENT`) and a status (`OPEN`, `RESOLVED`).                                         |

Every app model cascades on user delete. Membership and invitation rows cascade on workspace delete.

Naming: Better Auth tables keep camelCase columns because the adapter expects them. App tables use snake_case columns through `@map` and singular table names through `@@map`.

Better Auth owns the shape of its tables. If you upgrade Better Auth or add a plugin, compare its expected schema against `schema.prisma` before you migrate.

## Clients

There are two Prisma client instances. Both use `@prisma/adapter-pg` and are cached on `globalThis` in development:

- `db` from `src/server/db.ts` is what tRPC procedures get as `ctx.db`.
- `prisma` from `src/services/db` is what the Better Auth adapter and its session hook use.

App code should use `ctx.db`.

## Migrations

The migrations in `prisma/migrations/` are hand-reviewed SQL. The shared database is a remote Neon instance, so **never run `migrate dev`, `db push` or `migrate deploy` against it without the owner's sign-off.**

To add a migration:

```bash
# 1. Point DATABASE_URL at a throwaway local database (./start-database.sh) and bring it up to date
pnpm db:migrate

# 2. Edit prisma/schema.prisma, then generate the SQL diff
mkdir prisma/migrations/<yyyymmddhhmmss>_<name>
pnpm prisma migrate diff \
  --from-config-datasource \
  --to-schema prisma/schema.prisma \
  --script -o prisma/migrations/<yyyymmddhhmmss>_<name>/migration.sql

# 3. Apply it locally, regenerate the client and test
pnpm db:migrate
pnpm db:generate
```

Read the generated SQL before you commit it, especially any drops or type changes.

Migration history, for context:

| Migration                                                             | Change                                                                 |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `20251018094059_auth_table`                                           | Better Auth core tables                                                |
| `20260531120000_create_prompt_library`                                | `prompt`                                                               |
| `20260604163232_create_assets`, `20260607120000_add_asset_preview_id` | Asset tables, since removed                                            |
| `20261026120000_drop_assets`                                          | Drops the asset tables                                                 |
| `20261027120000_create_feedback_and_support_request`                  | `feedback`, `support_request` and their enums                          |
| `20261028120000_create_workspaces`                                    | `organization`, `member`, `invitation`, `session.activeOrganizationId` |
