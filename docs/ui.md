# UI

The design rules (density, spacing, motion, copy) are in [CLAUDE.md](../CLAUDE.md#ui--ux). This page covers where things live and how to use them.

## Theme

- `next-themes` runs with `defaultTheme="dark"` and `enableSystem`, and toggles the `.dark` class on `<html>`.
- Every colour is an oklch token in `src/styles/globals.css`. There are `:root` (light) and `.dark` sets, and Tailwind exposes them as `bg-*`, `text-*` and `border-*` utilities.
- Neutrals are untinted grays and the primary colour is teal. Never hardcode colours. The one exception is `WorkspaceAvatar`, which builds a hue from the workspace id.
- Surfaces from back to front: `sidebar` < `layout` (the main panel) < `card` < `popover`. Hover states use `accent`, or `sidebar-accent` inside the sidebar.
- The font is Geist, with Geist Mono for code (`src/lib/fonts.ts`). The base radius is `0.625rem`.

## Layout shell

- **Auth pages** (`(auth)/layout.tsx`) use a two-column layout: a decorative `FlickeringGrid` on large screens, and the logo and form on the other side. Forms sit in a `max-w-sm` column.
- **The dashboard** (`(dashboard)/layout.tsx`) uses the shadcn `Sidebar` with `collapsible="icon"`. Collapse state is stored in the `sidebar_state` cookie. On mobile, the sidebar becomes a sheet opened by a trigger at the top of the page.
  - The header has the workspace switcher, a collapse toggle and search (⌘K or Ctrl K). Search jumps to any page, including Members.
  - The main nav has Dashboard, Prompts and Connectors (`/integrations`).
  - The footer has Help, Feedback, Settings and the user menu.
- **Settings** (`settings/layout.tsx`) adds a `PageHeader` and line tabs for General and Members.

## Pages

| Route               | Status                                                                              |
| ------------------- | ----------------------------------------------------------------------------------- |
| `/`                 | Placeholder, empty for now                                                          |
| `/prompts`          | Prompt library: search, create, edit and delete in a dialog, skeleton while loading |
| `/integrations`     | Placeholder                                                                         |
| `/help`             | Support request form, with a success state after sending                            |
| `/feedback`         | Feedback form with a category and an optional rating                                |
| `/settings`         | Workspace name, and a danger zone to leave or delete the workspace                  |
| `/settings/members` | Member search, role changes, removal, and invitations (send, resend, cancel)        |

## Building blocks

| Component                                | Use it for                                                                                                                          |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `@/components/ui/*`                      | shadcn primitives. Add more with `pnpm dlx shadcn@latest add <name>`. Style them with `className`, not by editing the file.         |
| `PageHeader` (`(dashboard)/_components`) | Page title and description                                                                                                          |
| `SettingsSection`, `SettingsCard`        | Titled sections with an optional actions slot, plus the card surface underneath                                                     |
| `ErrorState`                             | Full-page error with an icon, copy, actions and an optional reference code. Used by `error.tsx`, `/auth/error` and `WorkspaceGate`. |
| `SuccessState`                           | Animated confirmation after a form is sent. Respects reduced motion.                                                                |
| `FieldLabelWithCount`                    | Field label with a character counter for length-limited inputs                                                                      |
| `WorkspaceAvatar`, `BrandLogo`           | Workspace initial tile, and the logo that switches with the theme                                                                   |
| `Spinner`, `Skeleton`, `Empty`           | Loading and empty states                                                                                                            |

## Patterns

- **Forms.** Use react-hook-form with `zodResolver(schema)`, where the schema comes from `src/lib/schemas`. Lay them out with the `Field*` components. Show errors with `FieldError`, or with a toast through `getErrorMessage`.
- **Mutations.** Call `api.useUtils()` and then invalidate the affected query, or everything with `utils.invalidate()` when the active workspace changes. Toast only after the server confirms.
- **Permissions in the UI.** Read `currentMember.role` from `workspace.current` and gate controls with the helpers in `src/lib/workspace.ts`.
- **Destructive actions.** Use an `AlertDialog`. Deleting a workspace makes you type its name. The danger zone uses a dashed `border-destructive` card.
- **States.** Every page needs a skeleton or spinner, an empty state and an error state, and has to work at 390px wide.
