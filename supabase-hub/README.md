# Supabase Hub

A secure, full-stack admin dashboard for managing multiple Supabase projects.

## Features

- 🔐 **Secure Admin Authentication** — bcrypt hashed passwords + JWT tokens
- 🗄️ **Multi-Project Management** — Add, edit, delete, organize Supabase projects
- 🔒 **AES-256-GCM Encryption** — All secrets encrypted server-side, never exposed to frontend
- 💻 **SQL Editor** — Execute queries with safety checks, history, and error logs
- 🏥 **Health Monitor** — Run All / Run Single health checks with retry logic
- ⏰ **Auto Scheduler** — Configurable cron-based daily health checks
- 📱 **PWA Support** — Install on Android/iOS like a native app
- 🌙 **Dark Mode** — Beautiful dark-first UI with Tailwind CSS
- 📊 **Dashboard** — Real-time overview of all project statuses

## Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Vite + React 18 + TypeScript |
| Styling | Tailwind CSS v3 |
| State | Zustand + TanStack Query |
| Backend | Express.js + TypeScript |
| Database | SQLite (better-sqlite3) |
| Auth | JWT + bcryptjs |
| Encryption | Node.js crypto (AES-256-GCM) |
| Scheduler | node-cron |
| PWA | vite-plugin-pwa |

## Quick Start

### 1. Install Dependencies

```bash
npm run install:all
```

### 2. Generate Secure Keys (Recommended)

```bash
node setup.js
```

This generates cryptographically secure `JWT_SECRET` and `ENCRYPTION_KEY` in `server/.env`.

### 3. Start Development

```bash
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:3001

### 4. Default Login

```
Email: admin@supabase-hub.local
Password: Admin@123456
```

> ⚠️ **CHANGE THE DEFAULT PASSWORD IMMEDIATELY after first login!**

## Project Structure

```
supabase-hub/
├── client/                 # Vite + React frontend
│   ├── src/
│   │   ├── pages/          # Login, Dashboard, Projects, SQL, Health, Schedule, Settings
│   │   ├── layouts/        # DashboardLayout with sidebar + mobile nav
│   │   ├── store/          # Zustand auth store
│   │   └── lib/            # Axios API client
│   └── public/             # PWA assets
└── server/                 # Express.js backend
    ├── src/
    │   ├── routes/         # auth, projects, sql, health, schedule
    │   ├── db/             # SQLite database init
    │   ├── crypto/         # AES-256-GCM encryption
    │   ├── middleware/      # JWT authentication
    │   └── scheduler.ts    # node-cron scheduler
    └── data/               # SQLite database (auto-created)
```

## Security Architecture

```
Browser                    Server                     Supabase
  |                           |                           |
  |-- JWT Bearer Token -----→ |                           |
  |                           |-- decrypt(secret_key) --→ |
  |                           |←-- response ------------- |
  |←-- data (no secrets) ---- |                           |
```

- **Secrets never leave the server** — secret keys and DB strings are stored encrypted and only decrypted at query time
- **No secrets in localStorage** — only JWT token (expires in 24h) stored
- **Rate limiting** — 10 requests/15min on auth endpoints, 100/15min on API
- **Input validation** — Zod schemas on all endpoints
- **SQL safety** — Dangerous operations (DROP TABLE, etc.) blocked on server

## PWA Installation (Android)

1. Open the app in Chrome on Android
2. Tap the "Add to Home Screen" prompt, or go to Menu → "Install App"
3. The app installs as a standalone app with offline support

## Production Deployment

1. Run `node setup.js` to generate secure keys
2. Update `server/.env`:
   - Set `NODE_ENV=production`
   - Set `CLIENT_URL=https://your-domain.com`
3. Build: `npm run build`
4. Start: `npm start`
5. Use nginx/caddy as reverse proxy for the Express server

## API Endpoints

All endpoints (except `/api/auth/login`) require `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Admin login |
| GET | `/api/auth/me` | Get current admin |
| GET | `/api/projects` | List all projects |
| POST | `/api/projects` | Create project |
| PUT | `/api/projects/:id` | Update project |
| DELETE | `/api/projects/:id` | Delete project |
| POST | `/api/sql/execute` | Execute SQL query |
| GET | `/api/sql/history/:projectId` | Get SQL history |
| POST | `/api/health/run-all` | Run all health checks |
| POST | `/api/health/run/:projectId` | Run single health check |
| GET | `/api/health/summary` | Health summary |
| GET | `/api/schedule/config` | Get scheduler config |
| PUT | `/api/schedule/config` | Update scheduler |
| POST | `/api/schedule/run-now` | Manual trigger |
