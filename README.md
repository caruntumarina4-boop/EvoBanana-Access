# EvoBanana Access — server + Discord bot + client

This package adds one-time activation keys and server-authoritative expiry to the supplied EvoBanana script. It does **not** replace the existing menu or its features.

## Package contents

- `EvoBanana.js` — original script with an access gate added before its existing startup.
- `worker/` — Cloudflare Worker API and D1 database schema.
- `bot/` — Discord.js bot with `/issuekey` and `/revoke` commands.

## 1. Create the license database

1. Create a Cloudflare account and install Node.js plus Wrangler.
2. In a terminal, run `cd worker`.
3. Run `npx wrangler d1 create evobanana-access`.
4. Copy the returned database ID into `worker/wrangler.toml`, replacing `REPLACE_WITH_YOUR_D1_DATABASE_ID`.
5. Run `npx wrangler d1 execute evobanana-access --file=./schema.sql`.

## 2. Configure and publish the Worker

From the `worker` folder, create two independent long random secrets (at least 32 characters):

```sh
npx wrangler secret put SIGNING_SECRET
npx wrangler secret put ADMIN_API_SECRET
```

Use a different secret for each. `ADMIN_API_SECRET` must match the bot's `.env` value. Never put either secret in `EvoBanana.js` or share them in Discord.

Publish:

```sh
npx wrangler deploy
```

Copy the deployed Worker URL, for example `https://evobanana-access.YOUR-SUBDOMAIN.workers.dev`.

## 3. Connect the client script

Open `EvoBanana.js` and replace this placeholder near the top of the access section:

```js
var EVO_ACCESS_API = "https://YOUR-WORKER.workers.dev";
```

with your real Worker URL. Keep the `https://` prefix. The Discord invite is already set to `https://discord.gg/Zh4AusKUw` and can be changed in `EVO_ACCESS_DISCORD` if needed.

## 4. Create the Discord bot

1. In the Discord Developer Portal, create an application and add a Bot.
2. Enable the bot and copy its token. Keep it private.
3. Invite it to your server with the `bot` and `applications.commands` scopes. It needs no privileged gateway intents.
4. In `bot/`, copy `.env.example` to `.env` and fill in the bot token, application/client ID, server/guild ID, Worker URL, and the exact `ADMIN_API_SECRET` configured in Cloudflare.
5. Run:

```sh
npm install
npm run register
npm start
```

Only Discord members with the Administrator permission can issue or revoke keys in this starter version. Use Discord's built-in server verification / Membership Screening and verify members before staff issue keys. The bot does not claim to provide a third-party CAPTCHA service.

## 5. Issue and revoke keys

In your Discord server, an administrator runs:

- `/issuekey days:7` — creates a cryptographically random, one-use key for seven days. The key is shown ephemerally to the administrator; send it privately to the verified member.
- `/revoke key:<key>` — revokes the license. Existing clients are blocked at their next status check (normally within 30 seconds).

The duration starts at the first successful activation, not when the key is created. A key cannot be activated a second time.

## 6. Client behavior

- Without a valid session, the access window blocks the original menu startup.
- A successful activation stores a signed session token and a random installation ID in local storage.
- The countdown is rendered continuously, but the expiry timestamp and authorization are checked by the Worker.
- If the license expires, is revoked, the session is invalid, or the server cannot be reached during a status check, the menu is blocked until a valid new key is activated.

## Important security limits

This is a browser-side JavaScript client, so a local-storage installation ID is **not** a hardware-bound identity. A technically capable user can clear or copy browser storage or modify a client script. The server still enforces one-time key activation, signed sessions, expiry, and revocation, but this is not tamper-proof DRM. Do not describe it as impossible to bypass. For stronger protection, move valuable logic to a server you control rather than shipping it to the browser.

The Worker uses wildcard CORS because it is intended to be called from a browser userscript/page context. Add rate limiting (for example Cloudflare WAF rules) before public distribution. Do not publish bot tokens or either Worker secret.

## Troubleshooting

- `SERVER UNAVAILABLE`: confirm the Worker URL, deployment, D1 binding, and secrets.
- `INVALID KEY`: key was mistyped, not issued by this bot/server, or has an invalid format.
- `ALREADY USED`: that key has already been activated; an administrator must issue a fresh one.
- If the Worker is redeployed to a different URL, update `EVO_ACCESS_API` in the client script.
