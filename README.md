<div align="center">

<img src="public/logo.png" alt="DeutschFlow logo" width="96" />

# DeutschFlow

**Learn German through structured lessons, real vocabulary and spoken practice.**

[![CI](https://github.com/karthikg107/DeutschFlow/actions/workflows/ci.yml/badge.svg)](https://github.com/karthikg107/DeutschFlow/actions/workflows/ci.yml)
[![Live site](https://img.shields.io/badge/live-deutschflow.xyz-3b82f6)](https://www.deutschflow.xyz)

[Live site](https://www.deutschflow.xyz) · [Report a bug](https://github.com/karthikg107/DeutschFlow/issues)

</div>

---

## Overview

DeutschFlow is a full-stack web app for German learners. It combines a
grammar course, levelled vocabulary lists, pronunciation and role-play
practice, and an AI tutor that chats, corrects and translates. Progress, XP and
streaks are tracked per user.

## Features

| Area | What it does |
|---|---|
| **Dashboard** | XP, levels, daily streak, lessons completed and overall progress. |
| **AI Tutor** | Three modes: *Chat* (conversation in German with translations), *Correct* (fixes a sentence and explains why) and *Translate* (English → German), tuned to A1, A2 or B1. |
| **Grammar** | An A1 course of 16 lessons in 4 units, each with explanations, tables, examples and a practice question. Completing a lesson saves progress and awards XP. |
| **Vocabulary** | A1, A2 and B1 word lists with example sentences, search and a personal saved-words collection. |
| **Speaking** | Pronunciation practice (75 sentences), real-life scenarios such as ordering food or seeing a doctor (19 scenarios), and open conversation with *Mia*, using the browser's speech recognition and text-to-speech. |
| **Accounts** | Email sign-up verified by one-time code, JWT sessions, password reset, and Free / Premium plans. |

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, React Router 7, react-hot-toast, Lucide icons, plain CSS with design tokens |
| Backend | Node.js, Express 5, Prisma 6, JWT, bcrypt, express-rate-limit |
| Database | PostgreSQL |
| Services | OpenAI API (tutor and conversation), Resend (transactional email) |
| Hosting | Vercel (frontend), Render (API), Supabase (PostgreSQL) |

## Project structure

```
.
├── src/                     # React frontend
│   ├── components/          # Layout, ProtectedRoute, ErrorBoundary
│   ├── context/             # AuthProvider and useAuth hook
│   ├── data/                # Static content: scenarios, pronunciation sentences
│   ├── pages/               # One component per route
│   ├── styles/              # CSS and design tokens
│   └── utils/               # Axios instance, speech recognition helper
├── backend/                 # Express API
│   ├── controllers/         # Request handlers
│   ├── routes/              # Route definitions
│   ├── services/            # Tutor modes, role-play engine, conversation memory
│   ├── prompts/             # System prompts for each tutor mode
│   ├── middleware/          # JWT auth
│   ├── data/                # Grammar and vocabulary seed content
│   ├── prisma/              # Schema, migrations and seed scripts
│   └── server.js            # App entry point
└── .github/workflows/       # CI and database keep-alive
```

## Getting started

### Prerequisites

- Node.js 20 or newer
- PostgreSQL 14 or newer (local or hosted)
- An OpenAI API key for the tutor features
- A Resend API key for sign-up codes and password reset emails

### 1. Clone and install

```bash
git clone https://github.com/karthikg107/DeutschFlow.git
cd DeutschFlow
npm install
cd backend && npm install
```

### 2. Configure the backend

```bash
cp .env.example .env
```

Fill in `backend/.env`:

| Variable | Description |
|---|---|
| `PORT` | API port, default `5000` |
| `FRONTEND_URL` | Allowed CORS origin, e.g. `http://localhost:5173` |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Long random string used to sign tokens (`openssl rand -hex 32`) |
| `OPENAI_API_KEY` | Enables the AI Tutor, scenarios and Talk with Mia |
| `RESEND_API_KEY` | Enables sign-up verification codes and password reset emails |

### 3. Set up the database

```bash
npx prisma migrate deploy      # create the tables
npm run seed                   # A1 grammar course
npm run seed:vocabulary        # A1–B1 vocabulary
```

### 4. Run it

```bash
# terminal 1, in backend/
npm run dev        # API on http://localhost:5000

# terminal 2, in the repo root
npm run dev        # app on http://localhost:5173
```

In development, Vite proxies `/api` to `http://localhost:5000`, so the frontend
needs no environment file.

## Scripts

| Location | Command | Purpose |
|---|---|---|
| root | `npm run dev` | Start the Vite dev server |
| root | `npm run build` | Production build into `dist/` |
| root | `npm run preview` | Serve the production build locally |
| root | `npm run lint` | Run ESLint on the frontend and backend |
| `backend/` | `npm run dev` | Start the API and restart on file changes |
| `backend/` | `npm start` | Start the API |
| `backend/` | `npm run seed` | Seed grammar content |
| `backend/` | `npm run seed:vocabulary` | Seed vocabulary |
| `backend/` | `npx prisma studio` | Browse the database |

## API

All routes are under `/api`. Routes marked 🔒 need an `Authorization: Bearer <token>` header.

| Method | Route | Description |
|---|---|---|
| `GET` | `/health` | Health check |
| `POST` | `/otp/send-otp` · `/otp/verify-otp` | Email verification code |
| `POST` | `/auth/register` · `/auth/login` | Create an account / sign in |
| `POST` | `/auth/reset-password` | Reset a password with a verified code |
| `GET` | `/grammar` · `/grammar/:level` · `/grammar/topic/:slug` | Levels, topics and lesson content |
| `GET` 🔒 | `/dashboard` | Stats for the signed-in user |
| `GET` 🔒 · `POST` 🔒 | `/progress` · `/progress/save` | Read and save lesson progress |
| `GET` | `/vocabulary/level/:level` | Word list for a level |
| `GET` 🔒 | `/vocabulary/saved` | The user's saved words |
| `POST` 🔒 · `DELETE` 🔒 | `/vocabulary/save/:wordId` | Save or remove a word |
| `POST` 🔒 | `/ai/chat` | Tutor chat, correction, translation and conversation |

## Deployment

| Part | Platform | Settings |
|---|---|---|
| Frontend | Vercel | Root `/`, build `npm run build`, output `dist`. Set `VITE_API_URL` to the API's public URL including `/api`. `vercel.json` rewrites every path to `index.html` for client-side routing. |
| API | Render | Root directory `backend`, build `npm install && npx prisma generate && npx prisma migrate deploy`, start `npm start`. Add every variable from the table above, with `FRONTEND_URL` set to the live site. |
| Database | Supabase | Use the pooled connection string as `DATABASE_URL`. |

Supabase pauses free projects after about a week without activity. The
[`keep-alive`](.github/workflows/keep-alive.yml) workflow queries the API once a
day to keep the database active.
