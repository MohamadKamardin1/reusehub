# ReuseHub

A marketplace app for buying, selling, and reusing second-hand goods — with
in-app chat, wallet payments, and an admin dashboard. Built as a final-year
engineering project across **20 prompts**, from architecture through production
readiness.

```
backend/   Django REST Framework API (Python 3.12, PostgreSQL)
mobile/    Expo / React Native app (TypeScript)
docs/      Architecture, security, deployment, and backup docs
```

---

## Table of contents

1. [Project overview](#project-overview)
2. [Architecture](#architecture)
3. [Prerequisites](#prerequisites)
4. [Backend setup](#backend-setup)
5. [Mobile setup](#mobile-setup)
6. [Environment variables](#environment-variables)
7. [Running tests](#running-tests)
8. [Building a distributable app](#building-a-distributable-app)
9. [Deployment](#deployment)
10. [Demo walkthrough](#demo-walkthrough)

---

## Project overview

ReuseHub lets people list second-hand goods for sale, browse and buy them, chat
with other users, pay through a mobile-money gateway (ClickPesa), and let sellers
withdraw their earnings. Administrators get a dashboard (sales stats, product
moderation, user management, withdrawals queue) and a full audit log of every
meaningful action.

Key features:

- JWT authentication with token rotation + blacklisting
- Product catalog with search, filters, favorites, and image uploads
- Cart → checkout → order lifecycle with a strict state machine
- ClickPesa USSD-push payments with checksum-verified webhooks
- Seller wallet + ledger (source of truth), 6% platform fee, withdrawals
- 1:1 chat (product-scoped & direct), in-app notifications
- Buyer/seller reviews and ratings
- Admin dashboard + complete audit log
- Production hardening: secure settings, throttling, password validators,
  financial-consistency & concurrency tests (see `docs/SECURITY_AUDIT.md`)

See `docs/PROJECT_STATUS.md` for the full prompt-by-prompt build log and honest
scope notes.

## Architecture

The system is a **Django REST API** (PostgreSQL) consumed by an **Expo/React
Native** app. A complete breakdown — data model, every Prompt 01–20 stage, API
layout, and design decisions — lives in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — architecture, apps, endpoints, prompt history
- [`docs/CLICKPESA_INTEGRATION.md`](docs/CLICKPESA_INTEGRATION.md) — payment flow & webhook verification
- [`docs/SECURITY_AUDIT.md`](docs/SECURITY_AUDIT.md) — security checklist & audit findings
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — production deployment guide
- [`docs/BACKUP_STRATEGY.md`](docs/BACKUP_STRATEGY.md) — database/media backup plan

## Prerequisites

- **Python 3.12+**
- **PostgreSQL** (running locally, or use the Docker path in [Deployment](#deployment))
- **Node.js 20+** and npm
- Optional: the **Expo Go** app on a phone (for instant device testing), or an
  EAS account for native builds

Check you have them:

```bash
python --version && node --version && psql --version
```

## Backend setup

```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                 # then fill in real values (see below)
python manage.py migrate
python manage.py createsuperuser                    # admin/dashboard login
python manage.py runserver                          # API on http://localhost:8000
```

> `DEBUG=True` in the local `.env` also requires `ALLOW_DEV=True` (already in
> `.env.example`) — this is a deliberate guard so `DEBUG` can never silently leak
> into a deployment.

## Mobile setup

```bash
cd mobile
npm install
cp .env.example .env          # set EXPO_PUBLIC_API_URL (see below)
npm start                     # Expo dev server
```

Launch the app in **Expo Go** (scan the QR code) or press `a` / `i` for an
Android/iOS emulator. `EXPO_PUBLIC_API_URL` defaults to `http://localhost:8000/api`;
when testing on a real phone, set it to your machine's LAN IP so the phone can
reach the backend.

---

## Environment variables

### Backend — `backend/.env` (copy from `.env.example`, never commit)

| Variable | Required | Notes |
|----------|----------|-------|
| `DJANGO_SECRET_KEY` | yes | Random 50-char string; **no default** |
| `DEBUG` | yes | `False` for any deployment; `True` locally with `ALLOW_DEV=True` |
| `ALLOWED_HOSTS` | yes | e.g. `localhost,127.0.0.1`; no wildcard in production |
| `POSTGRES_DB` / `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_HOST` / `POSTGRES_PORT` | yes | PostgreSQL connection |
| `CORS_ALLOWED_ORIGINS` | no | Comma-separated allowed origins |
| `CORS_ALLOW_ALL_ORIGINS` | no | Default `False`; keep `False` in production |
| `JWT_ACCESS_TOKEN_LIFETIME_DAYS` / `JWT_REFRESH_TOKEN_LIFETIME_DAYS` | no | Default 1 / 7 |
| `CLICKPESA_BASE_URL` / `CLICKPESA_CLIENT_ID` / `CLICKPESA_API_KEY` / `CLICKPESA_WEBHOOK_SECRET` / `CLICKPESA_CURRENCY` | no | Payment gateway (see docs/CLICKPESA_INTEGRATION.md) |
| `SECURE_HTTP` | no | Default `False`; `True` behind TLS enables HSTS/SSL-redirect/secure cookies |
| `ALLOW_DEV` | no | Default `False`; required to run with `DEBUG=True` locally |
| `THROTTLE_*` | no | Optional override of global/scoped rate limits |
| `TIME_ZONE` | no | Default `UTC` |

### Mobile — `mobile/.env` (copy from `.env.example`)

| Variable | Required | Notes |
|----------|----------|-------|
| `EXPO_PUBLIC_API_URL` | yes | API base URL, e.g. `http://192.168.1.10:8000/api` or your deployed URL |

> Only `EXPO_PUBLIC_*` variables are inlined into the app bundle. **Never** put
> real secrets (DB passwords, `DJANGO_SECRET_KEY`, ClickPesa keys) in the mobile
> project — they live only on the server.

---

## Running tests

### Backend (pytest) — requires a running PostgreSQL

```bash
cd backend
source .venv/bin/activate
python manage.py check                      # quick sanity
pytest -q                                   # full suite (Prompt 19 regression)
ruff check .                                # lint
python manage.py makemigrations --check     # no missing migrations
```

The full suite covers the unit/API/state-machine/concurrency coverage built up
across all 20 prompts (including the Prompt 19 financial-consistency and security
tests). It takes a few minutes.

### Mobile (Jest + TS + ESLint)

```bash
cd mobile
npm test                 # unit tests
npm run typecheck        # tsc --noEmit
npm run lint             # expo lint
npm run format:check     # prettier
```

---

## Building a distributable app

Configuration lives in `mobile/eas.json` and `mobile/app.json`. The mobile app
reads the API base URL from `EXPO_PUBLIC_API_URL` **at build time**, so set it
before building.

### Option 1 — Expo Go (fastest for a demo)

No build needed. Run `npm start` and open the project in Expo Go on your device
(dev build profile or the default dev server). Use your machine's LAN IP in
`EXPO_PUBLIC_API_URL` when the phone is on the same network.

### Option 2 — EAS Build APK (installable Android demo)

```bash
cd mobile
npm install -g eas-cli
cp .env.example .env
# set EXPO_PUBLIC_API_URL to your deployed backend, e.g.
#   EXPO_PUBLIC_API_URL=https://api.example.com/api
eas login                 # once
eas build:configure
eas build --platform android --profile preview --message "Demo APK"
```

`--profile preview` produces a direct-install **APK** (specified in `eas.json`).
When it finishes, download the `.apk` and install it on any Android device.

### Option 3 — EAS production build (Play Store / internal track)

```bash
eas build --platform android --profile production
```

This runs as a signed **app bundle** with `autoIncrement` versioning. Adding an
iOS build requires an Apple developer account:

```bash
eas build --platform ios --profile production
```

> Building iOS without a paid Apple account is not possible with EAS; for a
> demo on iPhone, use Option 1 (Expo Go). This is documented as a known
> limitation in `docs/PROJECT_STATUS.md`.

## Deployment

See **[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)** for the full guide. In short:

- **Docker Compose** (recommended): `backend/Dockerfile` + `docker-compose.yml`
  run gunicorn + PostgreSQL with hardened settings, static/media via WhiteNoise.
- **Bare VPS**: local venv + `gunicorn config.wsgi:application`.
- Production security (HSTS, SSL redirect, secure cookies, `DEBUG=False`, no
  wildcard hosts/CORS) is enabled by env flags and documented there.

## Demo walkthrough

A step-by-step script to demonstrate the **full buyer and seller journeys** live.
Assumes the backend is running (Docker or `runserver`) and the mobile app is open
concurrently (a second backend account can be used via Expo Go / an emulator, or
by registering two users).

### 0. Prepare

1. Start the backend (see [Backend setup](#backend-setup)).
2. Open the app. Register **two accounts**: `buyer@example.com` and
   `seller@example.com` (Password: `StrongPass123!`).

### 1. Seller lists a product

1. Log in as `seller@example.com`.
2. Tap the **(+)** / **Sell** tab → **Create listing**.
3. Add a name ("Used laptop"), description, price, condition, and upload a photo.
4. Publish. The product now appears in the catalog.

### 2. Buyer browses, searches & favorites

1. Log in as `buyer@example.com`.
2. On the **Home** tab, confirm the seller's product appears.
3. Use **Search** (keyword/keyword filter and category filter) — the listing shows up.
4. Tap the heart on the product card to **favorite** it; open it from Favorites.

### 3. Buyer adds to cart & checks out

1. Open the product → **Add to Cart**.
2. Go to the **Cart**, review the line item and totals.
3. **Checkout** → create the order. The order goes to `pending_payment`.

### 4. Chat

1. From the product page (as buyer), tap **Chat** to open a conversation with the
   seller; send a message.
2. Log in as seller (or use a second device) and read/reply in the **Chats** tab.

### 5. Payment (ClickPesa)

1. From the order screen, tap **Pay** and enter a Tanzanian phone number
   (`255712345678`).
2. In production, ClickPesa returns a checksum-verified webhook that marks the
   order **paid** (see `docs/CLICKPESA_INTEGRATION.md` for the flow and the
   credentials required). ClickPesa is a live gateway, so a live USSD push needs
   a configured ClickPesa application.
3. **Offline demo** (no live gateway): mark the order paid from the backend with
   `python manage.py shell` → call the mark-paid transition, or use the Django
   admin/order action, so the payment→fulfilment→wallet loop can be shown without
   real money.
4. Confirm the order reached `paid` and the **wallet** shows the seller's
   pending earnings.

### 6. Fulfillment & earnings

1. As seller, in **Orders / Selling**, run: **confirm → ship → deliver**.
2. As buyer, **complete** the order.
3. As seller, open **Wallet**: the 94% net earnings (after the 6% platform fee)
   are credited; request a **withdrawal**.

### 7. Admin dashboard & audit log

1. Open `http://localhost:8000/admin/` and log in with the superuser created in
   [Backend setup](#backend-setup).
2. Inspect the status dashboard (sales, users, products).
3. Use the **Withdrawals** queue to approve the seller's payout.
4. Open the **Audit log** to show the recorded actions from this session
   (login, listing created, order placed, payment, withdrawal).

That is the whole loop: **list → browse → chat → buy → pay → fulfil → get paid →
admin oversight**, all recorded in the audit log.

---

## Documentation index

| Doc | Purpose |
|-----|---------|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Full architecture & 20-prompt history |
| [`docs/CLICKPESA_INTEGRATION.md`](docs/CLICKPESA_INTEGRATION.md) | Payment gateway integration |
| [`docs/SECURITY_AUDIT.md`](docs/SECURITY_AUDIT.md) | Security audit & hardening |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Deployment guide (Docker/VPS) |
| [`docs/BACKUP_STRATEGY.md`](docs/BACKUP_STRATEGY.md) | Database & media backups |
| [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) | Final status, scope & future work |
