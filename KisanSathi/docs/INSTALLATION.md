# Installation Guide

Two ways to run KisanSathi: **Docker Compose** (one command, recommended) or
**manual** (each service in its own terminal — useful while actively developing
one piece).

## Option A — Docker Compose

### Prerequisites
- Docker + Docker Compose
- ~2 GB free disk space (the ML image)

### Steps

```bash
git clone <your-fork-url> kisansathi
cd kisansathi

# Optional: override the JWT secret / weather key for this run.
# Otherwise docker-compose.yml falls back to safe dev defaults.
export JWT_SECRET="$(openssl rand -hex 32)"
export OPENWEATHER_API_KEY="<your free openweathermap.org key>"
export GOOGLE_GEMINI_API_KEY="<your free Google AI Studio key>"

docker compose up --build
```

This starts, in order: MongoDB, the ML service (trains its yield model at
build time), the Node server, and the client.

Open **http://localhost:5173**.

| Service | URL |
|---|---|
| Client | http://localhost:5173 |
| Server API | http://localhost:5000/api |
| ML service | http://localhost:8000 |
| MongoDB | mongodb://localhost:27017 |

To stop: `docker compose down` (add `-v` to also drop the Mongo volumes).

## Option B — Manual local setup

### Prerequisites
- Node.js 20+
- Python 3.11+
- MongoDB running locally (or a free Atlas cluster)
- A free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey)

### 1. MongoDB

```bash
docker compose up -d mongo   # or run your own local/Atlas instance
```

### 2. ML service

```bash
cd ml
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python training/train_yield.py   # one-time: trains artifacts/yield_model.joblib
uvicorn app.main:app --reload --port 8000
```

Verify: `curl http://localhost:8000/healthz` → `{"ok": true, ...}`.

### 3. Server

```bash
cd server
cp .env.example .env   # fill in JWT_SECRET, MONGODB_URI, GOOGLE_GEMINI_API_KEY; OPENWEATHER_API_KEY for real weather data
npm install
npm run dev
```

Verify: `curl http://localhost:5000/api/crops` should return a JSON list (empty
is fine before seeding).

### 4. Client

```bash
cd client
npm install
npm run dev
```

`client/.env` already points at `http://localhost:5000/api` and OpenStreetMap
tiles by default — no changes needed for local dev. Add `VITE_OWM_TILE_KEY` if
you want the weather (precipitation) layer on the Maps page.

Open **http://localhost:5173**.

## Environment variables reference

### `server/.env`
| Var | Default | Notes |
|---|---|---|
| `PORT` | `5000` | |
| `NODE_ENV` | `development` | |
| `CLIENT_ORIGIN` | `http://localhost:5173` | CORS allow-list |
| `MONGODB_URI` | — | **required** |
| `JWT_SECRET` | — | **required**, 16+ chars |
| `JWT_EXPIRES_IN` | `7d` | |
| `BCRYPT_ROUNDS` | `12` | |
| `ML_SERVICE_URL` | `http://localhost:8000` | |
| `OPENWEATHER_API_KEY` | empty | weather endpoints degrade gracefully without one, but return no real data |
| `GOOGLE_GEMINI_API_KEY` | empty | **required for all AI features** (chat, disease diagnosis, crop recommendations) — get a free key at [aistudio.google.com](https://aistudio.google.com/apikey) |

### `client/.env`
| Var | Default | Notes |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:5000/api` | |
| `VITE_MAP_TILE_URL` | OpenStreetMap tiles | |
| `VITE_DEFAULT_LANG` | `en` | |
| `VITE_OWM_TILE_KEY` | empty | optional — enables the weather layer on the Maps page |

### `ml/.env` (optional, sane defaults built in)
| Var | Default |
|---|---|
| `ML_PORT` | `8000` |
| `MODEL_DIR` | `artifacts` |

## Running the tests

```bash
# Server (Node's built-in test runner, no MongoDB needed — pure-logic tests)
cd server && npm test

# Client (Vitest + React Testing Library, jsdom)
cd client && npm test

# ML service (pytest)
cd ml && source .venv/bin/activate && pip install -r requirements-dev.txt && pytest
```
