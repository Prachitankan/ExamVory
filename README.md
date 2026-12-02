# Study Nation - All Government Exam CBT Mock Tests & Rank Predictor

> A high-performance government examination preparation portal for **DSSSB**, **SSC**, and **State Exams**, featuring authentic CBT exam simulations (timed subsections, strict section locking, bilingual support), automated TCS iON / DigiALM answer key ingestion, rank prediction, and a comprehensive candidate management desk.

---

## 🏛️ Project Architecture

The project is structured with a clean separation of concerns between the Express REST API backend and the Next.js App Router frontend:

```text
study-nation/
├── backend/                       # Node.js + Express REST API Server
│   ├── src/
│   │   ├── config/                # MongoDB Atlas & connection handlers
│   │   ├── controllers/           # Auth, Mocks, Admin, Dashboard, Calculator, Reviews
│   │   ├── data/                  # Initial seed categories & demo users
│   │   ├── middleware/            # JWT auth, RBAC, HTTP security headers, rate limiting
│   │   ├── models/                # Mongoose models (User, Mock, Attempt, Submission, etc.)
│   │   ├── routes/                # Centralized Express route definitions
│   │   ├── utils/                 # PDF & DigiALM parser, deduplication, mailer, validators
│   │   └── server.js              # Server entry point
│   ├── .env.example               # Backend environment variables template
│   ├── .gitignore                 # Backend-specific ignore rules
│   └── package.json
│
├── frontend/                      # Next.js 14+ (App Router) Frontend
│   ├── public/                    # Static assets & brand icons
│   ├── src/
│   │   ├── app/
│   │   │   ├── admin/             # Candidate & submission management desk
│   │   │   ├── admin/mocks/       # Dedicated mock test generation & management
│   │   │   ├── calculator/        # Rank, raw score & normalization calculator
│   │   │   ├── category/          # Exam post category archives & syllabus
│   │   │   ├── dashboard/         # Candidate test history, percentile & scorecards
│   │   │   ├── login/             # Candidate sign-in & onboarding
│   │   │   ├── test/[id]/         # Live CBT Exam Engine (timer, locking, bilingual)
│   │   │   └── submit-mock/       # Crowdsourced paper submission portal
│   │   ├── components/            # Reusable UI widgets (Navbar, Footer, AuthModal)
│   │   ├── context/               # AuthContext (JWT session management)
│   │   └── utils/                 # API client & exam categories mapping
│   ├── .env.example               # Frontend environment variables template
│   ├── .gitignore                 # Frontend-specific ignore rules
│   └── package.json
│
├── .gitignore                     # Root repository ignore rules
├── package.json                   # Root workspace orchestration scripts
└── README.md
```

---

## ⚙️ Environment Configuration & Security

> [!IMPORTANT]
> Never commit `.env` or `.env.local` files to GitHub. Copy the provided `.env.example` templates to set up your local development environment.

### 1. Backend Environment Setup
Navigate to the `backend/` directory, copy the template, and configure your credentials:

```bash
cd backend
cp .env.example .env
```

Key variables inside `backend/.env`:
* `PORT`: API server port (default: `5000`).
* `NODE_ENV`: `development` or `production`.
* `FRONTEND_URL`: URL of the Next.js client (default: `http://localhost:3000`).
* `JWT_SECRET`: Secret key used for signing session tokens (must be 32+ characters in production).
* `MONGODB_URI`: Your MongoDB Atlas connection URI or local MongoDB daemon (`mongodb://127.0.0.1:27017/studynation`).
* `CORS_ORIGINS`: Comma-separated list of allowed frontend origins in production (e.g., `https://studynation.in`).
* `ADMIN_EMAIL` & `ADMIN_PASSWORD`: Optional production bootstrap credentials used once if the database has no admin account yet.
* `SMTP_*`: (Optional) Gmail or custom SMTP credentials for automated email verification links.

### 2. Frontend Environment Setup
Navigate to the `frontend/` directory, copy the template, and configure:

```bash
cd frontend
cp .env.example .env.local
```

Key variable inside `frontend/.env.local`:
* `NEXT_PUBLIC_API_URL`: Base URL of the backend API (default: `http://localhost:5000/api`).

---

## 🚀 Quick Start Guide

### Prerequisites
* **Node.js**: v18.0.0 or higher
* **MongoDB**: Local MongoDB instance or free MongoDB Atlas cluster
* **npm**: v9.0.0 or higher

### Option A: Install & Run with Root Workspace
From the project root directory:

```bash
# 1. Install dependencies for both backend and frontend
npm run install:all

# 2. Start the Backend API (runs on port 5000)
npm run dev:backend

# 3. In a new terminal, start the Frontend (runs on port 3000)
npm run dev:frontend
```

### Option B: Run Standalone Modules

#### Backend
```bash
cd backend
npm install
npm run dev
```
*Health Check Endpoint:* `http://localhost:5000/api/health`

#### Frontend
```bash
cd frontend
npm install
npm run dev
```
*Web Application:* `http://localhost:3000`

---

## ✨ Key Features & Capabilities

### 1. Live CBT Exam Engine
* **DSSSB Official Pattern Enforcement**: Strict sequential subsection locking (e.g. 20-question subsections with no revisiting locked sections).
* **Bilingual Switch**: Instant real-time toggle between **English** and **हिन्दी** for questions, options, and explanations.
* **Question State Palette**: Answered, Unanswered, Marked for Review, and Not Visited with color-coded live counters.
* **Automated Scoring**: Negative marking (`+1.00` correct, `-0.25` incorrect), rank estimation, and detailed solution reviews.

### 2. Answer Key Parser & Auto-Generator
* Ingests official **DigiALM URLs** or uploaded **PDF / HTML** response sheets.
* Extracts exam name, date, shift timing, and parses 200 questions into 10 sequential 20-question subsections.
* Matches official green-tick verified correct answers.
* Generates **1 Full Mock (120 min)** and **5 Sectional Drills (24 min each)** in one click.
* **Anti-Redundancy Protection**: Fingerprints incoming papers to block duplicate mocks and pattern repetition.

### 3. Rank & Marks Calculator
* Instant scoring from official candidate response sheets.
* Computes correct tally, negative marks, raw scores, category ranks (UR, OBC, SC, ST, EWS), and normalized percentiles.

### 4. Admin Management Desk (`/admin` & `/admin/mocks`)
* Candidate profile tracking, login statistics, and verification management.
* Crowdsourced missing mock verification with in-app PDF preview.
* Dedicated **Mock Handle Page** (`/admin/mocks`) for creating, reviewing, attempting, and deleting tests.

---

## 🛡️ Security Hardening

* **Zero Leaked Secrets**: Sensitive configuration is isolated strictly to `.env` files with explicit `.gitignore` rules.
* **HTTP Security Headers**: HSTS (63M seconds with preload), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection`, and `Referrer-Policy`.
* **Method Tampering Defense**: Rejection of HTTP method override headers (`X-HTTP-Method-Override`).
* **Non-Repudiation Audit Logs**: High-entropy 128-bit Cryptographic Request ID (`X-Request-Id`) attached to every API roundtrip.
* **Authentication Rate Limiting**: Anti-bruteforce sliding window protecting authentication and registration endpoints.
* **CSPRNG Tokens**: 256-bit high-entropy crypto tokens for email verification.

---

## 📄 License
ISC License. Built for Indian Competitive Examination Aspirants.
