# API Reference

Base URL: `http://localhost:5000/api` in development (see `docker-compose.yml` for the
containerized address, `http://server:5000/api` from other containers).

All request/response bodies are JSON unless noted otherwise. Authenticated
routes expect `Authorization: Bearer <token>`, where `<token>` comes from
`/auth/register` or `/auth/login`.

Errors always come back in the same shape:

```json
{ "error": { "code": "validation_error", "message": "Invalid input", "details": { } } }
```

`authOptional` routes work with or without a token — being authenticated just
personalizes the response (e.g. saves the query to your history). `authRequired`
routes return `401 unauthorized` without a valid token.

---

## Auth — `/api/auth`

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/register` | — | `{ name, phone, password, language?, farm? }` → `{ token, user }` |
| POST | `/login` | — | `{ phone, password }` → `{ token, user }` |
| GET | `/me` | required | Current user profile |
| PATCH | `/me` | required | Update `{ name?, farm? }` |
| POST | `/change-password` | required | `{ currentPassword, newPassword }` |

Register/login are rate-limited (30 requests / 15 min per IP).

## Chat — `/api/chat`

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/` | optional | `{ sessionId?, message, language }` → `{ sessionId, reply }`. Omit `sessionId` to start a new conversation. |
| GET | `/history` | required | List your chat sessions (paginated: `?page&limit`) |
| GET | `/sessions/:id` | required | Full session with all messages |
| DELETE | `/sessions/:id` | required | Delete a session |

## Weather — `/api/weather`

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/current?lat&lon` | — | Current conditions |
| GET | `/forecast?lat&lon` | — | 5-day / 3-hourly forecast (client buckets this into 7 daily cards) |
| GET | `/?lat&lon` | — | Current + forecast combined |

Backed by OpenWeatherMap (`OPENWEATHER_API_KEY`); rain/heatwave/frost alerts are
derived client-side from the forecast's `weather`/`rain_mm` fields.

## Crops — `/api/crops`

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/?q&season&soilType` | — | Browse the crop catalog |
| GET | `/:slug` | — | Single crop detail |

## Recommendations — `/api/recommendations`

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/recommend` | optional | `{ soilType, season, district?, tempC, rainfallMm, humidity, water }` → ranked crop list with AI-generated reasons |
| POST | `/predict` | optional | `{ cropSlug, areaHectares, soilType, season, rainfallMm, temperatureC, humidity, waterAvailability, district? }` → yield/income estimate. Tries the trained ML model first (`ML_SERVICE_URL`), falls back to an in-process heuristic if it's offline. |

## Disease detection — `/api/disease`

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/diagnose` | required | `{ cropSlug, symptoms, language }` — text-only diagnosis |
| POST | `/upload` | required | `multipart/form-data`: `image`, `cropSlug`, `language`, `symptoms?` — photo diagnosis (ML photo screen + LLM enrichment) |
| GET | `/history` | required | Your past reports |

## Soil analysis — `/api/soil`

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/analyze` | required | `{ ph?, nitrogen?, phosphorus?, potassium?, organicCarbon?, moisture?, texture?, lat?, lon?, district?, state?, language }` → health, NPK advice, irrigation schedule, suitable crops |
| GET | `/history` | required | Your past soil reports (used to plot markers on the Maps page) |

## Marketplace — `/api/marketplace`

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/?q&type&near` | optional | Browse listings. `near=lat,lon,km` filters by distance |
| GET | `/mine` | required | Your own listings |
| GET | `/:id` | — | Listing detail (includes seller name/phone) |
| POST | `/` | required | Create a listing: `{ type, title, description, cropSlug?, quantityKg, unit, pricePerUnit, location }` |
| PATCH | `/:id` | required | Update your own listing |
| DELETE | `/:id` | required | Delete your own listing |

## Government schemes — `/api/schemes`

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/?q` | — | Browse/search schemes |
| GET | `/:slug` | — | Scheme detail |
| POST | `/eligibility` | — | `{ state?, landHa?, farmerType }` → matching schemes |
| POST | `/ask` | optional | Free-form question about schemes, answered by the LLM |

## Notifications — `/api/notifications`

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/?unread&limit&page` | required | List notifications |
| POST | `/:id/read` | required | Mark one as read |
| POST | `/read-all` | required | Mark all as read |

## Advisory — `/api/advisory`

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/` | optional | Combined weather + crop advisory summary for a location |

## Maps — `/api/maps`

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/geocode?q` | — | Free-tier geocoding via Nominatim (village/district → lat/lon) |

## AI utilities — `/api/ai`

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/languages` | — | The 22 scheduled Indian languages the backend recognizes for chat/detect/translate |
| POST | `/detect` | optional | `{ text }` → best-guess language code |
| POST | `/translate` | optional | `{ text, target }` → translated text |

Note: the **client UI** currently ships full translations for English, Hindi,
and Punjabi only (`client/src/locales/*.json`). The other scheduled languages
work for chat/detect/translate but not for the interface chrome itself.

## Farms — `/api/farms`

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/me` | required | Your farm profile |
| PUT | `/me` | required | Update `{ name?, lat?, lon?, state?, district?, village?, areaHectares?, soilType? }` |
| GET | `/me/yield-history` | required | Saved yield predictions (dashboard charts) |

## Admin — `/api/admin`

All routes require an authenticated user with `role: 'admin'`.

| Method | Path | Notes |
|---|---|---|
| GET | `/users?q&limit&page` | List/search users |
| PATCH | `/users/:id/active` | `{ isActive }` — enable/disable an account |
| GET | `/stats` | Aggregate counts (users, listings, chats, disease reports, schemes) for the dashboard |

---

## ML service (internal) — not exposed to the client directly

The Node server talks to the Python FastAPI service at `ML_SERVICE_URL`
(default `http://localhost:8000`, or `http://ml:8000` inside Docker Compose).
The client never calls this directly.

| Method | Path | Notes |
|---|---|---|
| GET | `/healthz` | Liveness/readiness check, used by the Compose healthcheck |
| POST | `/predict/yield` | Trained RandomForest yield model |
| POST | `/disease/classify` | Heuristic (color/texture) photo screen — see the "Known limitations" note in `DEPLOYMENT.md` |
