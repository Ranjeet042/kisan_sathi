# KisanSathi

An agricultural advisory platform for Indian farmers — real-time weather, AI
crop/fertilizer/disease guidance, ML yield prediction, a marketplace, and a
government scheme eligibility checker, in a multilingual voice+text interface.

## Architecture

A clean, modular monorepo with three main services:

```
KisanSathi/
├── client/                 # React 18 + Vite + Tailwind CSS
│   ├── src/
│   │   ├── api/           # API layer (16 modules)
│   │   ├── components/    # Reusable UI components
│   │   ├── context/       # React context providers
│   │   ├── hooks/         # Custom React hooks
│   │   ├── i18n.js        # Internationalization config
│   │   ├── lib/           # Utility libraries
│   │   ├── locales/       # Translation files (19 languages)
│   │   ├── pages/         # Page components (21 pages)
│   │   └── main.jsx       # Application entry point
│   └── package.json
├── server/                # Node.js + Express + MongoDB
│   ├── src/
│   │   ├── config/        # Configuration files
│   │   ├── controllers/   # Business logic controllers
│   │   ├── middleware/    # Express middleware
│   │   ├── models/        # MongoDB schemas
│   │   ├── routes/        # API route handlers
│   │   ├── seed/          # Database seed data
│   │   ├── services/      # External service integrations
│   │   ├── utils/         # Utility functions
│   │   ├── app.js         # Express app setup
│   │   └── index.js       # Server entry point
│   ├── tests/             # Server tests
│   └── package.json
├── ml/                    # Python + FastAPI + PyTorch
│   ├── app/
│   │   ├── models/        # ML models (EfficientNet-B0)
│   │   ├── pipeline/      # ML pipelines (video processor, classifier)
│   │   ├── routers/       # FastAPI routes
│   │   ├── config.py      # ML configuration
│   │   └── main.py        # FastAPI app
│   ├── training/          # Model training scripts
│   ├── tests/             # ML tests
│   └── requirements.txt
├── docs/                  # Documentation
│   ├── API.md            # REST API reference
│   ├── DEPLOYMENT.md     # Deployment guide
│   └── INSTALLATION.md   # Installation instructions
└── README.md             # This file
```

## Features

- **Authentication** — JWT login/signup, Google OAuth, farmer profile, admin panel
- **Multilingual** — Support for 19 languages (English, Hindi, Punjabi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Odia, Assamese, Urdu, Sanskrit, Kokani, Manipuri, Nepali, Sindhi, Kashmiri) with voice input/output
- **AI Chatbot** — Crop, fertilizer, disease, government scheme, and weather guidance through conversational AI with multi-provider fallback (Gemini, Groq, OpenRouter)
- **Weather** — Live conditions, 7-day forecast, rain/heatwave/frost alerts with notifications
- **Crop Recommendation** — Ranked by soil type, district, season, temperature, rainfall, humidity, and water availability
- **Disease Detection** — Photo/video upload, dual-path diagnosis (local ML + vision AI), comprehensive treatment recommendations, invalid image detection
- **Soil Analysis** — Health scoring, NPK guidance, irrigation schedule
- **Marketplace** — Sell crops, buy seeds/fertilizer/equipment with dynamic pricing from real listings, Cloudinary image storage
- **Government Schemes** — Browse, search, and check eligibility (PM-KISAN, PMFBY, KCC, etc.) with notifications
- **Maps** — Draggable farm-location marker, soil-report health markers, irrigation boundaries
- **Dashboard** — Yield-trend and temperature charts, income estimates, dynamic market prices
- **Notifications** — Weather, disease, scheme, and irrigation alerts with real-time updates
- **Admin Panel** — Disease report management, training image review, bulk operations
- **Security** — JWT authentication, input validation, rate limiting, Helmet/CORS

See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for an honest list of current
limitations and deployment considerations.

## Quick Start

### Development Mode

```bash
# Terminal 1: Start Server
cd server
npm run dev

# Terminal 2: Start Client
cd client
npm run dev

# Terminal 3: Start ML Service (required for disease detection)
cd ml
python -m venv .venv
.venv\Scripts\activate  # Windows
pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

### Environment Variables

**Server (.env):**
```bash
PORT=5000
MONGODB_URI=mongodb://...
JWT_SECRET=your-secret-key
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback
GEMINI_API_KEY_1=your-gemini-key
GEMINI_API_KEY_2=optional-backup-key
GROQ_API_KEY=your-groq-key
OPENROUTER_API_KEY=your-openrouter-key
CLOUDINARY_CLOUD_NAME=your-cloudinary-name
CLOUDINARY_API_KEY=your-cloudinary-key
CLOUDINARY_API_SECRET=your-cloudinary-secret
ML_SERVICE_URL=http://localhost:8000
OPENWEATHER_API_KEY=your-openweather-key
```

**Client (.env):**
```bash
VITE_API_BASE_URL=http://localhost:5000/api
VITE_DEFAULT_LANG=en
```

Open <http://localhost:5173> for the client application.

## Documentation

- [`docs/INSTALLATION.md`](docs/INSTALLATION.md) — Docker and manual setup,
  environment variables, running the tests
- [`docs/API.md`](docs/API.md) — full REST API reference
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — production deployment,
  scaling notes, and known limitations

## Tests

```bash
cd server && npm test   # Node's built-in test runner (28 tests)
cd client && npm test   # Vitest + React Testing Library
cd ml && pytest         # after `pip install -r requirements-dev.txt`
```

## Recent Updates

### Disease Detection Enhancement
- Implemented dual-path diagnosis: local ML (>=70% confidence) + vision AI fallback (<70%)
- Added comprehensive diagnosis response with crop name, disease details, symptoms, affected parts, consequences if untreated, chemical/organic treatments with dosages, and prevention measures
- Fixed invalid image detection - rejects non-agricultural images with proper error messages
- Improved training data saving - only saves when local ML is uncertain and AI confidence >85%
- Increased AI token limit from 900 to 2000 to prevent response truncation

### Authentication
- Fixed Google OAuth login 404 error by correcting environment variable usage
- Added proper error handling for invalid image uploads

### Localization
- Added support for 13 languages including urdu, Tamil, Odishi, kannad, Gujarat, and Marathi Etc.
- Temporarily disabled RTL mode for Urdu to prevent layout issues until proper RTL CSS support is added
- Enhanced language switcher with improved UI

### AI Integration
- Multi-provider fallback system: Gemini → Groq → OpenRouter
- Automatic key rotation for rate limit handling
- Circuit breaker for failing endpoints
- Request spacing to prevent rate limit violations

### Admin Panel
- Marketplace review and changes
- support / help reviews
- Disease report management with bulk operations
- Training image review workflow
- Cloudinary image integration for storage

### Code Quality
- Cleaned up project structure and removed unused files
- Updated documentation with current architecture
- Improved error handling across services

## License

Not yet specified — add one before distributing.
