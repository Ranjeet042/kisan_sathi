# Deployment Guide

## Overview

`docker-compose.yml` at the repo root is the reference deployment: MongoDB,
the ML service, the Node API, and the static client, wired together on one
Docker network. It's a good starting point for a single-VM deployment; for
anything beyond that, treat each service independently as below.

## Before you deploy

- **Generate a real `JWT_SECRET`**: `openssl rand -hex 32`. Never ship the
  placeholder from `.env.example`.
- **Get an OpenWeatherMap API key** (free tier is enough) — without it,
  weather endpoints respond but with no real data.
- **Get a Gemini API key** from [Google AI Studio](https://aistudio.google.com/apikey)
  — required for chat, disease diagnosis, and crop recommendations; there is
  no other AI provider configured.
- **Train the yield model image** — `ml/Dockerfile` runs
  `python training/train_yield.py` at build time using synthetic data (see
  "Known limitations" below). If you have real historical yield data, retrain
  before deploying and rebuild the `ml` image.

## Single-VM deployment (docker compose)

1. Provision a VM with Docker + Docker Compose, ≥2 GB RAM, and a public
   IP / DNS name.
2. Copy the repo, set real secrets (including `GOOGLE_GEMINI_API_KEY`) via a
   `.env` file or your platform's secret store, then:
   ```bash
   docker compose up -d --build
   ```
3. Put a reverse proxy (Caddy, nginx, or Traefik) in front of ports 5173
   (client) and 5000 (`/api`), terminating TLS. Point your domain's DNS at
   the VM.
4. Set `CLIENT_ORIGIN` (server) to your real domain, and rebuild the client
   with `VITE_API_BASE_URL` pointing at `https://yourdomain.com/api`.

## Scaling beyond one VM

- **MongoDB** — swap the `mongo` container for MongoDB Atlas (or a managed
  replica set) and point `MONGODB_URI` at it. Drop the `mongo` service from
  compose.
- **Gemini rate limits** — the free tier has a low requests-per-minute cap.
  `server/src/services/ai/provider.js` already serializes and spaces out
  outgoing calls (`GEMINI_MIN_INTERVAL_MS`) to avoid tripping it; raise your
  quota (paid tier) before pointing real traffic at a deployment.
- **Server** — stateless; run multiple replicas behind a load balancer.
  Rate limiting (`express-rate-limit`) is currently in-memory per instance —
  move to a shared store (e.g. Redis) if you run more than one replica and
  need limits enforced globally.
- **ML service** — stateless once the model artifact is baked into the
  image; scale horizontally same as the server.
- **Client** — it's a static build (`vite build`); serve it from a CDN /
  static host (Netlify, S3+CloudFront, etc.) instead of the bundled `serve`
  container for anything beyond a demo.

## Health checks

| Service | Check |
|---|---|
| `mongo` | `mongosh --eval "db.runCommand({ping:1}).ok"` (already in compose) |
| `ml` | `GET /healthz` → `{"ok": true}` |
| `server` | `GET /api/crops` should return `200` even with an empty catalog |
| `client` | `GET /` should return the SPA shell |

## Known limitations to plan around

These are honest, current gaps — worth knowing before you point real users at
a deployment:

- **Disease photo classification is a color/texture heuristic**, not a
  trained CNN (`ml/app/models/disease_heuristic.py`) — there's no labeled
  plant-disease image dataset bundled with this project. The LLM enriches the
  heuristic's signal with agronomic advice, but the visual classification
  itself is not production-grade. Swap in a real trained model
  (e.g. fine-tuned on PlantVillage) before relying on it for real diagnoses.
- **Soil pH is a user-entered value**, not predicted from other soil
  properties.
- **Only English, Hindi, and Punjabi have full UI translations.** The other
  ~19 scheduled Indian languages work for chat, language detection, and
  translation (`/api/ai/*`) but not for the interface chrome itself. Add more
  languages by extending `client/src/locales/*.json`.
- **Market price explanation** in chat is answered by the general-purpose
  LLM with no dedicated real-time mandi price data source behind it — treat
  those answers as indicative, not authoritative. Wiring in a real source
  (e.g. Agmarknet — `AGMARKNET_BASE_URL` is already a config placeholder) is
  a natural next step.
- **Rate limiting is in-memory** — fine for a single server instance, not
  enforced globally across replicas (see "Scaling" above).
- **Offline mode** caches read screens and queues chat messages sent while
  offline (see `client/src/lib/outbox.js`); it does not run any AI inference
  on-device. Mutating actions besides chat (creating a marketplace listing,
  submitting a soil sample, etc.) currently require connectivity.
