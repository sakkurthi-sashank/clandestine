# Auth and workspaces

Better Auth handles authentication and workspaces. The server config is in `src/lib/auth.ts`, the React client is in `src/lib/auth-client.tsx`, and every auth endpoint is served from `/api/auth/*`.

## Sign-in methods

| Method           | Pages                                           | Notes                                                                                                    |
| ---------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Email + password | `/signup` → `/verify-email`, `/signin`          | Email verification is required. Clicking the verification link signs the user in.                        |
| Magic link       | `/signin/link` → `/check-inbox`                 | Creates the account on first use. `/signin/email` redirects to `/signin/link`.                           |
| Google           | Button on `/signin`, `/signup` and invite pages | Uses `accessType: "offline"` and `prompt: "select_account"`, and refreshes the profile on every sign-in. |
| Password reset   | `/forgot-password` → `/reset-password`          |                                                                                                          |

All four emails (verification, magic link, reset, invitation) go out through Resend from `RESEND_FROM_EMAIL`. The templates are inline HTML strings in `auth.ts`. Values that come from users are escaped with `escapeHtml`.

Session cookies use the `auth-token` prefix.

## Route protection

- `src/proxy.ts` redirects to `/signin` when a page request has no session. Auth pages, `/invite/*`, `/auth/error`, `/api/*` and static files are excluded.
- The dashboard layout checks the session again on the client.
- `privateProcedure` enforces auth for API calls. Never rely on the proxy for data access.

## Auth errors

Better Auth redirects OAuth and magic-link failures to `/auth/error`. The proxy also sends any page request with an `?error=` query there. `src/lib/auth-errors.ts` maps error codes such as `state_mismatch` or `expired_token` to a title and description. Unknown codes get a generic message. Add a mapping whenever you find a new code.

## Workspaces

In the UI and in all copy, a workspace is a Better Auth **organization**. The database tables are `organization`, `member` and `invitation`. Everything else says "workspace", and `callAuth` rewrites "organization" in Better Auth error messages.

### Active workspace

- The session stores `activeOrganizationId`.
- When a session is created, a database hook sets it to the user's oldest membership.
- If it's empty or stale, `WorkspaceGate` activates the first workspace in the list.
- The workspace switcher in the sidebar calls `workspace.setActive`, then invalidates every query.
- `workspace.current` always returns the active workspace with its members, its pending invitations (managers only) and the owner count.
- When the user leaves or deletes the active workspace, the server switches to the next one, or to none.

A user with no workspaces sees `WorkspaceOnboarding`. They can join any pending invitation sent to their email (`invitation.listMine`) or create a workspace. The person who creates a workspace becomes its owner, and the new workspace becomes active. Names are 2–48 characters. The slug comes from the name plus a random suffix and is never shown. Anyone can create more workspaces later from the sidebar switcher.

### Memberships

A membership is a `member` row that links one user to one workspace with one role. A user can be in many workspaces, but can be a member of each one only once. Members are managed in **Settings → Members**, which reads everything from `workspace.current`.

- **Members list.** Shows every member's avatar, name, email, join date and role, sorted by name, and marks your own row "(you)". The search box filters by name or email on the client. Everyone can see the list, but only owners and admins get controls.
- **Changing a role.** Use the role picker on a member's row (`workspace.members.updateRole`). It only offers the roles you're allowed to assign, each with a short description. If you can't edit a row, its role shows as plain text.
- **Removing a member.** Choose **Remove from workspace** in the row menu and confirm (`workspace.members.remove`). The person loses access immediately and can be invited again later. You can't remove yourself; you leave instead.
- **Leaving.** Choose **Leave workspace** in your own row menu or in the danger zone on **Settings → General** (`workspace.leave`). The last owner can't leave, and the UI explains why. After leaving, the next workspace becomes active, or onboarding appears if there are none.
- **Deleting.** Only owners can delete a workspace, and they must type its name to confirm (`workspace.delete`). Every membership and invitation is deleted with it.

**Owner protection.** Better Auth makes sure a workspace always has at least one owner:

- Only an owner can remove another owner, and never the last one.
- The last owner can't be demoted or leave. Promote someone else to owner first.

The UI uses `ownerCount` from `workspace.current` to show the same limits before any request is sent.

### Roles and permissions

Every member of a workspace has exactly one of three roles. Roles apply per workspace, so the same person can be an owner in one workspace and a member in another.

#### Owner

Full control of the workspace, including its owners and the workspace itself.

- Everything an admin can do.
- Invite people as owners, and promote members or admins to owner.
- Change another owner's role, or remove another owner, as long as at least one owner remains.
- Delete the workspace.
- Whoever creates a workspace becomes its owner. A workspace can have several owners and always has at least one.

#### Admin

Runs the team day to day, but can't touch owners or delete the workspace.

- Rename the workspace.
- Invite people as admins or members, and resend, copy or revoke pending invites.
- Change the role of other admins and members (between admin and member).
- Remove admins and members.
- See pending invites.

#### Member

Uses the workspace without managing it. This is the default role for new invites.

- See the members list, including everyone's role.
- Leave the workspace.
- Can't change settings, invite people, see pending invites, or change or remove anyone.

#### Comparison

| Privilege                            | Owner | Admin              | Member |
| ------------------------------------ | ----- | ------------------ | ------ |
| Use the workspace, see members       | ✓     | ✓                  | ✓      |
| Leave the workspace                  | ✓¹    | ✓                  | ✓      |
| Rename the workspace                 | ✓     | ✓                  |        |
| See pending invites                  | ✓     | ✓                  |        |
| Invite, resend, copy, revoke invites | ✓     | ✓                  |        |
| Roles they can invite as or assign   | All   | Admin, member      |        |
| Change another person's role         | ✓¹    | Admins and members |        |
| Remove another person                | ✓¹    | Admins and members |        |
| Delete the workspace                 | ✓     |                    |        |

¹ Never if it would leave the workspace without an owner.

Nobody can change their own role. Ask another owner or admin. Every user, whatever their role, can create new workspaces of their own, and prompts, feedback and support requests always belong to the user personally, not to a workspace.

In code, roles are the `WORKSPACE_ROLES` constant in `src/lib/workspace.ts`, and their labels and descriptions are in `ROLE_DETAILS`. `toWorkspaceRole` maps whatever Better Auth stores, including comma-separated multi-roles, to one of the three, and falls back to `member`.

Enforcement happens in two places:

- **Server.** Better Auth's organization plugin checks each `auth.api.*` call against its default roles. Owners can update and delete the workspace. Admins can update it. Both can manage members and invitations. Members have no management permissions. On top of that, the plugin only lets owners grant the owner role or modify existing owners, and it keeps the last owner in place. `workspace.members.updateRole` also blocks changes to your own role, and `workspace.current` only returns pending invites to owners and admins.
- **UI.** The helpers in `src/lib/workspace.ts` (`canManageMembers`, `canChangeRole`, `assignableRoles` and the rest) hide or disable controls so they match what the server allows.

When you change a rule, update both places.

### Invitations

1. An owner or admin clicks **Invite**, enters up to 20 email addresses and picks one role for all of them (`workspace.invitations.create`). Addresses can be typed or pasted, separated by commas, spaces or semicolons. Invalid addresses are rejected as you type, and duplicates are dropped.
2. Each address is invited separately. If some fail, for example because the person is already a member or already invited, the rest still go out. The failed addresses stay in the dialog, highlighted, with the reason next to each one.
3. The invitee gets an email linking to `/invite/<id>`. The invitation expires after 7 days (`INVITATION_EXPIRES_IN_DAYS`).
4. `/invite/[id]` is public. `invitation.get` returns the status: `pending`, `accepted`, `rejected`, `canceled` or `expired`. Expired is worked out from `expiresAt`.
5. A signed-out invitee can continue with a magic link to the invited address or with Google. Both return to the invite page. A user signed in with a different email is asked to switch accounts. Invitations also appear on the onboarding screen for users who don't have a workspace yet.
6. Accepting creates the membership with the invited role and makes the workspace active. Declining marks the invitation rejected.

Owners and admins see a **Pending invites** section on **Settings → Members** with each invite's email, role, inviter and time until expiry. Expired invites stay in the list and are marked as expired. From the row menu they can:

- **Copy invite link**, as long as the invite hasn't expired.
- **Resend invite.** This sends the email again with the same role and resets the expiry to 7 days from now.
- **Revoke invite** (`workspace.invitations.cancel`). The link then shows "Invitation revoked".
