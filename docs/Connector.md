# Connectors

How to create the OAuth app for each connector, which boxes to tick, and which `.env` variable each value goes in.

## Before you start

Every connector uses the same two URLs. `<BASE>` is `NEXT_PUBLIC_BASE_URL`, with no trailing slash.

| URL      | Value                                 |
| -------- | ------------------------------------- |
| Callback | `<BASE>/api/connectors/<id>/callback` |
| Webhook  | `<BASE>/api/connectors/<id>/webhook`  |

`<id>` is `linear`, `github`, `slack`, `jira` or `sentry`.

- The callback URL you register must match `<BASE>` exactly (scheme, host, port, path). Otherwise the provider rejects the redirect.
- Webhooks need a public HTTPS URL. Slack also needs HTTPS for the callback. For local work, run a tunnel (`cloudflared tunnel --url http://localhost:3000`), set `NEXT_PUBLIC_BASE_URL` to the tunnel URL, and open the app through that URL too. If you don't, the callback can't read the sign-in and state cookies and shows "expired".
- Every variable in `src/env.js` is required. Restart the dev server after editing `.env`.
- To generate a secret yourself, run `openssl rand -hex 32`.
- Scopes are requested by the code (`src/lib/connectors.ts`). Where a provider makes you pick them in its console, they have to match that file.

## Linear

**Create:** [linear.app/settings/api/applications/new](https://linear.app/settings/api/applications/new) (Settings → API → OAuth applications).

| Field         | Value                                   |
| ------------- | --------------------------------------- |
| Callback URLs | `<BASE>/api/connectors/linear/callback` |
| Webhooks      | On                                      |
| Webhook URL   | `<BASE>/api/connectors/linear/webhook`  |

**Webhook events to tick:**

- [x] Issues
- [x] Comments
- [x] Projects
- [x] Cycles
- [x] OAuth app revoked (tick it if it's listed). This is how the app finds out it was disconnected from Linear.

**Env:**

| Variable                | Where                                |
| ----------------------- | ------------------------------------ |
| `LINEAR_CLIENT_ID`      | App page → Client ID                 |
| `LINEAR_CLIENT_SECRET`  | App page → Client secret             |
| `LINEAR_WEBHOOK_SECRET` | App page → Webhooks → Signing secret |

You don't need to configure scopes. The app asks for `read` and `write`.

## GitHub

This is a **GitHub App**, not an OAuth App.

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
| Contents      | Read-only                     |
| Issues        | Read-only                     |
| Pull requests | Read-only                     |
| Metadata      | Read-only (set automatically) |

Leave everything else at "No access".

**Events to tick:**

- [x] Issues
- [x] Issue comment
- [x] Pull request
- [x] Pull request review
- [x] Pull request review comment
- [x] Push

GitHub always sends `installation` events, so there's nothing to tick for them. The app uses them to spot an uninstall or suspension.

**Env:**

| Variable                | Where                                                 |
| ----------------------- | ----------------------------------------------------- |
| `GITHUB_APP_SLUG`       | The `<slug>` in `github.com/apps/<slug>`              |
| `GITHUB_CLIENT_ID`      | App settings → General → Client ID                    |
| `GITHUB_CLIENT_SECRET`  | App settings → General → Generate a new client secret |
| `GITHUB_WEBHOOK_SECRET` | The secret you generated above                        |

You don't need a private key.

## Slack

**Create:** [api.slack.com/apps](https://api.slack.com/apps) → Create New App → From scratch.

**OAuth & Permissions:**

- Redirect URLs: `<BASE>/api/connectors/slack/callback`. It must be HTTPS.
- Bot Token Scopes:
  - [x] `team:read`
  - [x] `channels:read`
  - [x] `app_mentions:read`
  - [x] `chat:write`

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

## Jira

**Create:** [developer.atlassian.com/console/myapps](https://developer.atlassian.com/console/myapps) → Create → OAuth 2.0 integration.

**Permissions:**

- Jira API → Add → Configure → Edit Scopes → Classic scopes:
  - [x] `read:jira-work`
  - [x] `write:jira-work`
  - [x] `manage:jira-webhook`
- User identity API → Add:
  - [x] `read:me`

**Authorization:** OAuth 2.0 (3LO) → Configure → Callback URL `<BASE>/api/connectors/jira/callback`.

**Distribution:** Edit → Sharing. Without it, only you can connect. Atlassian asks for a vendor name, a privacy policy URL and a personal data declaration.

**Webhooks:** you don't set any up in the console. When someone connects, the app registers webhooks for every project at `<BASE>/api/connectors/jira/webhook?cloudId=…`, so `<BASE>` has to be public HTTPS. The events it registers are:

- `jira:issue_created`, `jira:issue_updated`, `jira:issue_deleted`
- `comment_created`, `comment_updated`, `comment_deleted`

Jira signs each delivery with the client secret. The webhooks expire after 30 days, and the [cron](#cron) renews them.

**Env** (Settings → Authentication details):

| Variable             | Where     |
| -------------------- | --------- |
| `JIRA_CLIENT_ID`     | Client ID |
| `JIRA_CLIENT_SECRET` | Secret    |

## Sentry

**Create:** Sentry → Settings → Developer Settings → Custom Integrations → Create New Integration → **Public Integration**.

| Field               | Value                                            |
| ------------------- | ------------------------------------------------ |
| Name                | Anything. It sets the slug.                      |
| Author              | Your name or company                             |
| Webhook URL         | `<BASE>/api/connectors/sentry/webhook`           |
| Redirect URL        | `<BASE>/api/connectors/sentry/callback`          |
| Verify Installation | ☐ Off. The app doesn't call the verify endpoint. |
| Alert Rule Action   | ☐ Off                                            |

**Permissions:**

| Resource      | Access       |
| ------------- | ------------ |
| Project       | Read         |
| Issue & Event | Read & Write |
| Organization  | Read         |

Leave the rest at "No Access".

**Webhooks to tick:**

- [x] `issue`
- [x] `comment`

Sentry always sends `installation.created` and `installation.deleted`. The app treats `deleted` as a disconnect.

**Publish:** until the integration is published, only the organisation that owns it can install it. Publishing requires Sentry to review it.

**Env** (the integration's page after you save it):

| Variable               | Where                                                             |
| ---------------------- | ----------------------------------------------------------------- |
| `SENTRY_APP_SLUG`      | The `<slug>` in `…/developer-settings/<slug>/`                    |
| `SENTRY_CLIENT_ID`     | Credentials → Client ID                                           |
| `SENTRY_CLIENT_SECRET` | Credentials → Client Secret. It also verifies webhook signatures. |

## Cron

`GET <BASE>/api/cron/connectors` renews Jira's webhooks before they expire. Run it once a day.

- `CRON_SECRET`: at least 32 characters. Generate it with `openssl rand -hex 32`.
- The request has to send `Authorization: Bearer <CRON_SECRET>`, or it gets a 401.
- Vercel Cron sends that header for you when `CRON_SECRET` is set. With any other scheduler, run:

```sh
curl -H "Authorization: Bearer $CRON_SECRET" <BASE>/api/cron/connectors
```

## Checklist

- [ ] `NEXT_PUBLIC_BASE_URL` matches the host in every callback and webhook URL
- [ ] Linear: callback, webhook URL, events ticked, 3 env vars
- [ ] GitHub: "Request user authorization during installation" on, webhook secret set, permissions, events, 4 env vars
- [ ] Slack: HTTPS redirect URL, 4 bot scopes, Request URL verified, 3 bot events, public distribution, 3 env vars
- [ ] Jira: 3 Jira scopes and `read:me`, callback URL, sharing on, 2 env vars
- [ ] Sentry: public integration, Verify Installation off, permissions, `issue` and `comment` webhooks, 3 env vars
- [ ] `CRON_SECRET` set and the cron scheduled daily
- [ ] Dev server restarted
