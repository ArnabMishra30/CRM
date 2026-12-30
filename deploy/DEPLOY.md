# Deploying SOMS to the Ubuntu server (alongside byapar)

This runs SOMS on its own subdomain and its own ports, next to byapar, under PM2 +
nginx + Let's Encrypt. **Replace every `soms.example.com` and `CHANGE_ME…` below.**

| Piece      | Value (default)                 |
|------------|---------------------------------|
| Subdomain  | `soms.example.com`              |
| Backend    | `127.0.0.1:4100` (PM2 `soms-api`) |
| Frontend   | `127.0.0.1:3002` (PM2 `soms-web`) |
| Database   | PostgreSQL `soms` — `soms_owner` (migrator) + `soms_app` (runtime) |

Everything runs as one origin: nginx sends `/api/v1/` to the backend and the rest
to the Next.js app, so there are no browser CORS issues.

**Database roles:** SOMS keeps its financial ledgers append-only at the DB level,
which requires the app to connect as a **non-owner**. So there are two roles:
`soms_owner` owns the schema and runs migrations; `soms_app` is what the running
app connects as. Don't collapse them into one — the app would then be able to
rewrite ledger history.

---

## 0. DNS (do this first so SSL can be issued later)

Point an **A record** for `soms.example.com` at the server's public IP. Confirm:

```bash
dig +short soms.example.com     # should print the server IP
```

## 1. Prerequisites (most already present because byapar runs here)

```bash
node -v          # need >= 20   (if older/missing, install Node 20 via nodesource/nvm)
pm2 -v           # process manager (npm i -g pm2 if missing)
nginx -v         # web server
psql --version   # PostgreSQL client (server assumed installed — byapar uses PG)
sudo apt-get install -y certbot python3-certbot-nginx   # for SSL, if not present
```

## 2. Get the code

Private repo → add this server's SSH key as a **read-only deploy key** on GitHub
(repo → Settings → Deploy keys), then:

```bash
# generate a server key if there isn't one, and print it to paste into GitHub:
[ -f ~/.ssh/id_ed25519.pub ] || ssh-keygen -t ed25519 -C "srv-soms" -f ~/.ssh/id_ed25519 -N ""
cat ~/.ssh/id_ed25519.pub        # ← add this as a Deploy key on ArnabMishra30/CRM

cd /var/www
git clone git@github.com:ArnabMishra30/CRM.git soms
cd soms
```

(Or clone over HTTPS with a token if you prefer.)

## 3. Create the database + roles

```bash
sudo -u postgres psql \
  -v owner_pw="'CHANGE_ME_OWNER_PW'" \
  -v app_pw="'CHANGE_ME_APP_PW'" \
  -f deploy/soms-db.sql
```

Creates the `soms` (+ `soms_test`) databases owned by **soms_owner**, and the
restricted **soms_app** runtime role. Ignore "already exists" on a re-run.

## 4. Configure the backend

```bash
cp backend/.env.example backend/.env
nano backend/.env
```

The app connects at runtime as **soms_app** (non-owner):

```ini
NODE_ENV=production
PORT=4100
CORS_ORIGINS=https://soms.example.com
PUBLIC_APP_URL=https://soms.example.com
DATABASE_URL=postgresql://soms_app:CHANGE_ME_APP_PW@127.0.0.1:5432/soms?schema=public
# strong random secrets — generate each with:  openssl rand -hex 32
JWT_ACCESS_SECRET=CHANGE_ME_64_HEX
JWT_REFRESH_SECRET=CHANGE_ME_64_HEX
# the first admin login that the seed creates:
SEED_ADMIN_EMAIL=admin@yourcompany.com
SEED_ADMIN_PASSWORD=CHANGE_ME_STRONG_ADMIN_PW
JOBS_ENABLED=true
LOG_LEVEL=info
```

Install deps and generate the client:

```bash
cd backend
npm ci
npm run prisma:generate
```

Apply migrations **as the migrator role** (soms_owner), then grant the app role
and lock the ledgers. Migrations/seeds use a one-off `DATABASE_URL` for the owner;
the runtime `DATABASE_URL` in `.env` (soms_app) is not used for these admin steps:

```bash
# 4a. migrate as the OWNER (note the inline DATABASE_URL overriding .env)
DATABASE_URL="postgresql://soms_owner:CHANGE_ME_OWNER_PW@127.0.0.1:5432/soms?schema=public" \
  npm run prisma:migrate:deploy

# 4b. grant soms_app CRUD on the new tables (+ future ones)
sudo -u postgres psql -d soms -f ../deploy/soms-grants.sql

# 4c. enforce append-only on the ledgers for soms_app
sudo -u postgres psql -d soms -f ../prisma/sql/revoke-ledger-writes.sql

# 4d. seed base data (+ the SEED_ADMIN_* login) — as the OWNER too
DATABASE_URL="postgresql://soms_owner:CHANGE_ME_OWNER_PW@127.0.0.1:5432/soms?schema=public" \
  npm run db:seed
# optional demo data to click around:
# DATABASE_URL="postgresql://soms_owner:CHANGE_ME_OWNER_PW@127.0.0.1:5432/soms?schema=public" npm run db:seed:demo
cd ..
```

> Seeds run as the owner so they can write freely; the **app** then runs as the
> restricted soms_app from `.env`, which cannot rewrite ledger rows.

## 5. Configure + build the frontend

`NEXT_PUBLIC_*` values are baked in at **build time**, so set them *before* building.

```bash
cp frontend/.env.example frontend/.env.local
nano frontend/.env.local
```

```ini
NEXT_PUBLIC_API_BASE_URL=https://soms.example.com/api/v1
API_BASE_URL=http://127.0.0.1:4100/api/v1
SESSION_COOKIE_NAME=soms_session
SESSION_COOKIE_SECURE=true
NEXT_PUBLIC_API_TIMEOUT_MS=20000
```

```bash
cd frontend
npm ci
npm run build
cd ..
```

## 6. Start under PM2

First make sure ports 4100 and 3002 are free (byapar uses others):

```bash
ss -ltnp | grep -E ':4100|:3002' || echo "both ports free"
```

```bash
pm2 start ecosystem.config.cjs
pm2 save                 # remember these processes
pm2 startup              # run the command it prints, so PM2 restarts on reboot
pm2 status               # soms-api + soms-web should be 'online'
pm2 logs soms-api        # check the API came up clean (Ctrl-C to exit)
```

Quick local check before nginx:

```bash
curl -s http://127.0.0.1:4100/api/v1/health      # backend health
curl -sI http://127.0.0.1:3002 | head -1         # frontend responds
```

## 7. nginx + HTTPS

```bash
sudo cp deploy/nginx-soms.conf /etc/nginx/sites-available/soms
# edit the server_name in it to your real subdomain:
sudo nano /etc/nginx/sites-available/soms
sudo ln -s /etc/nginx/sites-available/soms /etc/nginx/sites-enabled/soms
sudo nginx -t && sudo systemctl reload nginx

# issue the certificate (certbot edits the file to add :443 + auto-renews):
sudo certbot --nginx -d soms.example.com
```

## 8. Verify

Open **https://soms.example.com** and log in with the `SEED_ADMIN_*` credentials
you set in step 4. Then:

- API through nginx: `curl -s https://soms.example.com/api/v1/health`
- the UI loads, login works, and (if you seeded demo) jobs/sales are visible.

---

## Updating after a code change

```bash
cd /var/www/soms
git pull

cd backend && npm ci && npm run prisma:generate
# migrate as the OWNER (same inline URL as the first deploy):
DATABASE_URL="postgresql://soms_owner:CHANGE_ME_OWNER_PW@127.0.0.1:5432/soms?schema=public" \
  npm run prisma:migrate:deploy
# if the update ADDED migrations, re-grant + re-lock (idempotent, safe to always run):
sudo -u postgres psql -d soms -f ../deploy/soms-grants.sql
sudo -u postgres psql -d soms -f ../prisma/sql/revoke-ledger-writes.sql
cd ..

cd frontend && npm ci && npm run build && cd ..
pm2 reload ecosystem.config.cjs      # zero-downtime restart
```

## Troubleshooting

- **502 Bad Gateway** → the PM2 app isn't up or is on the wrong port: `pm2 status`, `pm2 logs`.
- **Login works but data calls fail** → check `NEXT_PUBLIC_API_BASE_URL` (must be the
  public `https://.../api/v1`) and `CORS_ORIGINS` (must be `https://soms.example.com`);
  rebuild the frontend after changing a `NEXT_PUBLIC_*` value.
- **Cookie/login not sticking** → `SESSION_COOKIE_SECURE=true` requires HTTPS (step 7).
- **Migrations fail / permission denied** → migrations must run with the **owner**
  URL (`soms_owner`, step 4a), not the runtime `soms_app` URL. Confirm the owner
  password matches step 3.
- **App errors with "permission denied for table …"** → you skipped step 4b
  (`soms-grants.sql`) after a migration that added tables; run it, then 4c.
- **Port already in use** → change 4100/3002 in `ecosystem.config.cjs`, `backend/.env`
  (`PORT`), `frontend` start port, and `nginx-soms.conf`, then reload.
