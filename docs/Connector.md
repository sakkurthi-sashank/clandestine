# Connectors

How to create the OAuth app for each connector, which boxes to tick, and which `.env` variable each value goes in.

## Before you start

Every connector uses the same two URLs. `<BASE>` is `NEXT_PUBLIC_BASE_URL`, with no trailing slash.

| URL      | Value                                 |
| -------- | ------------------------------------- |
| Callback | `<BASE>/api/connectors/<id>/callback` |
| Webhook  | `<BASE>/api/connectors/<id>/webhook`  |

`<id>` is `linear`, `github` or `slack`.

- The callback URL you register must match `<BASE>` exactly (scheme, host, port, path). Otherwise the provider rejects the redirect.
- Webhooks need a public HTTPS URL. Slack also needs HTTPS for the callback. For local work, run a tunnel (`cloudflared tunnel --url http://localhost:3000`), set `NEXT_PUBLIC_BASE_URL` to the tunnel URL, and open the app through that URL too. If you don't, the callback can't read the sign-in and state cookies and shows "expired".
- Every variable in `src/env.js` is required. Restart the dev server after editing `.env`.
- To generate a secret yourself, run `openssl rand -hex 32`.
- Scopes are requested by the code (`src/lib/connectors.ts`). Where a provider makes you pick them in its console, they have to match that file.

## Linear

**Create:** [linear.app/settings/api/applications/new](https://linear.app/settings/api/applications/new) (Settings → API → OAuth applications).

| Field            | Value                                                      |
| ---------------- | ---------------------------------------------------------- |
| Application name | `Clandestine`. This is the name people assign and mention. |
| Callback URLs    | `<BASE>/api/connectors/linear/callback`                    |
| Webhooks         | On                                                         |
| Webhook URL      | `<BASE>/api/connectors/linear/webhook`                     |

The app installs as its own user in the Linear workspace (`actor=app`), so only a Linear workspace admin can connect it. People then assign issues to it or @mention it, and Linear opens an agent session that the app receives on the webhook. It acknowledges the session, and when an issue is assigned to it, it moves the issue to the team's first "started" status.

**Webhook events to tick:** only the ones about the app's own user, so nothing arrives until someone involves it.

- [x] Agent session events. **Required**. Sent when someone assigns or mentions the app.
- [x] Inbox notifications. Sent for anything else that involves the app user, such as new comments on its issues, status changes, reactions or being unassigned.
- [x] Permission changes. Sent when the app gains or loses access to a team.
- [x] OAuth app revoked (tick it if it's listed). This is how the app finds out it was disconnected from Linear.
- [ ] Issues, Comments, Projects, Cycles and the other data change events. Leave them unticked. They fire for every change in every team the app can see.

**Env:**

| Variable                | Where                                |
| ----------------------- | ------------------------------------ |
| `LINEAR_CLIENT_ID`      | App page → Client ID                 |
| `LINEAR_CLIENT_SECRET`  | App page → Client secret             |
| `LINEAR_WEBHOOK_SECRET` | App page → Webhooks → Signing secret |

You don't need to configure scopes. The app asks for `read`, `write`, `app:assignable` and `app:mentionable`.

## GitHub

This is a **GitHub App**, not an OAuth App. It works as its own bot user, `<slug>[bot]`, so its comments, commits and pull requests show up under the app rather than the person who installed it.

People trigger it by mentioning `@<slug>` in an issue or pull request (the description when it's opened, a comment, or an inline review comment), for example `@<slug> review this`. GitHub doesn't let third-party apps be requested as reviewers or assigned issues, so a mention is the only trigger. GitHub sends every comment in the installed repositories, and the app ignores the ones that don't mention it. When one does, it reacts with 👀 straight away.

**Create:** [github.com/settings/apps/new](https://github.com/settings/apps/new). For an organisation, use `github.com/organizations/<org>/settings/apps/new`.

| Field                                                  | Value                                             |
| ------------------------------------------------------ | ------------------------------------------------- |
| GitHub App name                                        | Anything. It sets the slug.                       |
| Homepage URL                                           | `<BASE>`                                          |
| Callback URL                                           | `<BASE>/api/connectors/github/callback`           |
| Expire user authorization tokens                       | ☑ On                                              |
| Request user authorization (OAuth) during installation | ☑ On. **Required**, or the callback gets no code. |
| Enable Device Flow                                     | ☐ Off                                             |
| Setup URL                                              | Leave empty                                       |
| Redirect on update                                     | ☐ Off                                             |
| Webhook → Active                                       | ☑ On                                              |
| Webhook URL                                            | `<BASE>/api/connectors/github/webhook`            |
| Webhook secret                                         | Generate one. It goes in `GITHUB_WEBHOOK_SECRET`. |
| Where can this GitHub App be installed?                | Any account                                       |

**Repository permissions:**

| Permission    | Access                        |
| ------------- | ----------------------------- |
| Contents      | Read and write                |
| Issues        | Read and write                |
| Pull requests | Read and write                |
| Metadata      | Read-only (set automatically) |

Leave everything else at "No access". Without Workflows, the app can't change files in `.github/workflows`.

If you change permissions on an app that's already installed, each account that installed it has to accept the new permissions before they apply.

**Events to tick:**

- [x] Issues
- [x] Issue comment
- [x] Pull request
- [x] Pull request review comment

GitHub always sends `installation` events, so there's nothing to tick for them. The app uses them to spot an uninstall or suspension.

**Env:**

| Variable                | Where                                                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `GITHUB_APP_SLUG`       | The `<slug>` in `github.com/apps/<slug>`                                                                                             |
| `GITHUB_CLIENT_ID`      | App settings → General → Client ID                                                                                                   |
| `GITHUB_CLIENT_SECRET`  | App settings → General → Generate a new client secret                                                                                |
| `GITHUB_WEBHOOK_SECRET` | The secret you generated above                                                                                                       |
| `GITHUB_PRIVATE_KEY`    | App settings → General → Private keys → Generate a private key. Paste the whole `.pem` in double quotes; `\n` line breaks also work. |

The private key is how the app gets its own installation tokens. They last an hour, and the app renews them as needed.

## Slack

**Create:** [api.slack.com/apps](https://api.slack.com/apps) → Create New App → From scratch.

Installing the app adds its bot user to the Slack workspace. Its display name (App Home → App Display Name) is the name people @mention. When someone mentions it in a channel it's been added to, Slack sends an `app_mention` event to the webhook. The app reacts with 👀 straight away. Slack redelivers an event if it doesn't get a reply within 3 seconds, and the app doesn't react to those redeliveries.

**OAuth & Permissions:**

- Redirect URLs: `<BASE>/api/connectors/slack/callback`. It must be HTTPS.
- Bot Token Scopes:
  - [x] `team:read`
  - [x] `channels:read`
  - [x] `app_mentions:read`
  - [x] `chat:write`
  - [x] `reactions:write`

**Event Subscriptions:**

- Enable Events: ☑ On
- Request URL: `<BASE>/api/connectors/slack/webhook`. Slack sends a challenge to this URL straight away, so the app has to be running and reachable before you save.
- Subscribe to bot events:
  - [x] `app_mention`
  - [x] `app_uninstalled`
  - [x] `tokens_revoked`

**Manage Distribution:** Activate Public Distribution. Without it, only your own Slack workspace can install the app.

**Env** (Basic Information → App Credentials):

| Variable               | Where          |
| ---------------------- | -------------- |
| `SLACK_CLIENT_ID`      | Client ID      |
| `SLACK_CLIENT_SECRET`  | Client Secret  |
| `SLACK_SIGNING_SECRET` | Signing Secret |

## Checklist

- [ ] `NEXT_PUBLIC_BASE_URL` matches the host in every callback and webhook URL
- [ ] Linear: callback, webhook URL, only the 4 app events ticked (no data change events), 3 env vars
- [ ] GitHub: "Request user authorization during installation" on, webhook secret set, read and write permissions, 4 events, private key generated, 5 env vars
- [ ] Slack: HTTPS redirect URL, 5 bot scopes, Request URL verified, 3 bot events, public distribution, 3 env vars
- [ ] Dev server restarted
