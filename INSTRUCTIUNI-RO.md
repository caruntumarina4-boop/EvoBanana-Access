# EvoBanana Access — instalare

Pachetul conține scriptul EvoBanana modificat, serverul Cloudflare Worker, baza de date D1 și botul Discord.

## 1. Publică serverul

1. Creează cont Cloudflare și instalează Node.js.
2. Deschide terminalul în folderul `worker`.
3. Rulează `npx wrangler d1 create evobanana-access`.
4. Copiază ID-ul bazei de date în `wrangler.toml`, în locul textului `REPLACE_WITH_YOUR_D1_DATABASE_ID`.
5. Rulează `npx wrangler d1 execute evobanana-access --file=./schema.sql`.
6. Creează două secrete diferite, lungi (minimum 32 caractere):
   - `npx wrangler secret put SIGNING_SECRET`
   - `npx wrangler secret put ADMIN_API_SECRET`
7. Rulează `npx wrangler deploy` și copiază adresa Worker-ului.

## 2. Conectează scriptul

În `EvoBanana.js`, caută `EVO_ACCESS_API` și înlocuiește `https://YOUR-WORKER.workers.dev` cu adresa reală primită de la Cloudflare. Nu schimba `https://`.

## 3. Pornește botul Discord

1. Creează o aplicație și un bot în Discord Developer Portal.
2. Invită botul în server cu permisiunile `bot` și `applications.commands`.
3. În folderul `bot`, copiază `.env.example` ca `.env`.
4. Completează tokenul botului, Application ID, Server ID, adresa Worker și același `ADMIN_API_SECRET` setat în Cloudflare.
5. În terminal, în folderul `bot`, rulează `npm install`, apoi `npm run register`, apoi `npm start`.

Nu trimite nimănui tokenul botului sau secretele Cloudflare.

## 4. Folosire

Administratorul serverului Discord folosește `/issuekey days:7` pentru o cheie de 7 zile sau `/revoke key:<cheie>` pentru revocare. Cheia este afișată privat administratorului și trebuie trimisă utilizatorului verificat în privat. Durata începe când cheia este activată prima dată. O cheie poate fi activată o singură dată.

Activează Discord Membership Screening / verificarea serverului și verifică manual membrii înainte să le dai chei. Botul din acest pachet nu pretinde că oferă un CAPTCHA extern.

## Important

Scriptul nu este încă conectat la un server real până nu îl publici și nu înlocuiești URL-ul placeholder. Fără server disponibil, accesul este blocat. Identificatorul local al instalării nu este o amprentă hardware și nu oferă protecție DRM imposibil de ocolit; serverul controlează totuși activarea unică, expirarea, sesiunea semnată și revocarea.
