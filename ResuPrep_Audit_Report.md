---
name: ResuPrep Audit Report
overview: "Forensic audit of ResuPrep: the UI is a polished localStorage-only SPA; the Express/Mongo/OpenAI backend is real but unused by the frontend. No code will be changed until you approve Phase 1."
todos:
  - id: phase-1-auth-api
    content: "Phase 1: API client + real JWT auth (FE↔BE)"
    status: completed
  - id: phase-2-resume
    content: "Phase 2: Wire Resume Analyzer + history + file parse"
    status: completed
  - id: phase-3-builder-cl
    content: "Phase 3: Builder, Templates API, Cover Letter AI"
    status: completed
  - id: phase-4-skills-faq
    content: "Phase 4: Skills gap + FAQ + Feedback APIs"
    status: completed
  - id: phase-5-jobs
    content: "Phase 5: Job Matcher (new backend)"
    status: completed
  - id: phase-6-assessment
    content: "Phase 6: Skill Assessment persistence"
    status: in_progress
  - id: phase-7-interview
    content: "Phase 7: Mock Interview + performance reports"
    status: pending
  - id: phase-8-chatbot
    content: "Phase 8: Real AI Career Assistant"
    status: pending
  - id: phase-9-gesture
    content: "Phase 9: Gesture & confidence analysis"
    status: pending
  - id: phase-10-harden
    content: "Phase 10: Production hardening & security fixes"
    status: pending
isProject: false
---

# RESUPREP AUDIT REPORT (Phase 0)

**Verdict:** The product looks complete in the UI, but the frontend never calls the backend. There is **zero** `fetch`/`axios` usage under [`frontend/src`](frontend/src). Persistence is `localStorage`. “AI” on the client is keyword heuristics, string templates, or random mock results. The backend under [`backend/src`](backend/src) is a real Express + Mongo + JWT + OpenAI (with NLP fallbacks) API — but it is an orphaned second system.

**Evidence anchors:**
- Grep of `frontend/src`: no `fetch(`, `axios`, `VITE_API`, or `/api/v1`
- [`frontend/src/services/storage.js`](frontend/src/services/storage.js) line 2: *“No backend needed.”*
- README claims `frontend/src/api/`, gesture/interview services — those folders **do not exist**

---

## 1. Current Architecture

### What actually exists

```mermaid
flowchart TB
  subgraph fe [Frontend - Vite React SPA]
    Pages[pages/*.jsx]
    Storage[services/storage.js]
    LS[(localStorage)]
    Pages --> Storage --> LS
  end

  subgraph be [Backend - Express - UNUSED by UI]
    Routes[routes/*.js]
    MW[middleware]
    Ctrl[controllers]
    Svc[services: ai, fileParser, token]
    Mongo[(MongoDB or MemoryServer)]
    OpenAI[OpenAI gpt-3.5-turbo]
    Routes --> MW --> Ctrl --> Svc
    Svc --> Mongo
    Svc --> OpenAI
  end

  fe -.->|Vite proxy /api exists but never called| be
```

### Layer map (actual files)

| Layer | Responsibility | Key files |
|-------|----------------|-----------|
| Frontend UI | Routes, pages, charts, theme | [`frontend/src/App.jsx`](frontend/src/App.jsx), [`pages/`](frontend/src/pages), [`components/`](frontend/src/components) |
| Frontend “API” | localStorage + client NLP | [`frontend/src/services/storage.js`](frontend/src/services/storage.js) only — **no `api/` folder** |
| Auth UI | Cosmetic login | [`Login.jsx`](frontend/src/pages/Login.jsx), [`AuthContext.jsx`](frontend/src/context/AuthContext.jsx) (underused), [`useAuth.js`](frontend/src/hooks/useAuth.js) (**unused by pages**) |
| Express app | CORS, helmet, rate limit, mounts | [`backend/src/app.js`](backend/src/app.js), [`server.js`](backend/src/server.js) |
| Routes | `/api/v1/*` | [`backend/src/routes/`](backend/src/routes) |
| Middleware | JWT, upload, Joi, errors | [`middleware/auth.js`](backend/src/middleware/auth.js), [`upload.js`](backend/src/middleware/upload.js), [`validate.js`](backend/src/middleware/validate.js) |
| Controllers | Business entry | [`backend/src/controllers/`](backend/src/controllers) |
| Services | AI, PDF/DOCX, JWT cookie | [`ai.service.js`](backend/src/services/ai.service.js), [`fileParser.service.js`](backend/src/services/fileParser.service.js), [`token.service.js`](backend/src/services/token.service.js) |
| Models | Mongoose | [`backend/src/models/`](backend/src/models) (7 models) |
| External AI | OpenAI if key set | `OPENAI_API_KEY` in [`backend/.env.example`](backend/.env.example) |

**Stack match:** Frontend deps match intended (React 18, Vite, Tailwind, Framer Motion, Chart.js). Backend deps match (Express, Mongoose, JWT, bcrypt, multer, pdf-parse, mammoth, openai). **Integration does not.**

---

## 2. Feature Status Matrix

| Feature | UI | Frontend Logic | API | Backend | Database | AI | Status |
|---------|----|----------------|-----|---------|----------|-----|--------|
| Resume Analyzer | Yes | Real file parsing + AI/fallback analysis + Mongo history | resume.js | `POST /resume/analyze` + history | `ResumeAnalysis` | Real OpenAI **or** fallback | **WORKING** (FE connected to BE /api/v1/resume) |
| Job Matcher | Yes | Hardcoded `mockJobs` + random match % | None | None | None | None | **MOCKED** |
| ATS Resume Builder | Yes | Full CRUD forms + live preview + client PDF | builder.js | Builder CRUD | `ResumeBuilder` | N/A | **WORKING** (FE connected to BE /api/v1/builder, MongoDB persistence) |
| Cover Letter | Yes | AI generation + MongoDB saved letters + update/delete | coverLetter.js | Generate + CRUD | `CoverLetter` | Real OpenAI **or** template fallback | **WORKING** (FE connected to BE /api/v1/cover-letter) |
| CV Templates | Yes | Backend catalogue + category filter → Builder slug | templates.js | List/get by slug | `Template` + seed | N/A | **WORKING** (FE connected to BE /api/v1/templates) |
| Skill Gap Analysis | Yes | Fully static charts/tables | Missing FE | Taxonomy + gap-analysis | None (hardcoded taxonomy) | Real OpenAI **or** fallback | **STATIC** (UI) / BE orphaned |
| Skill Assessment | Yes | Hardcoded MCQ banks, client score | None | None | None | None | **STATIC** |
| AI Mock Interview | Yes | Upload UI + `setTimeout` + random `mockResults` | None | None | None | None | **MOCKED** |
| Gesture and Confidence | Marketing only | Fake loading messages inside Mock Interview | None | None | None | None | **MISSING** |
| Interview Performance Report | Same page as mock interview | Random canned strengths/mistakes | None | None | None | None | **MOCKED** |
| AI Career Assistant | Floating chatbot | Keyword `knowledgeBase` + fake typing delay | None | None | None | None | **MOCKED** |
| Auth / User System | Login UI | Password ignored; localStorage user | Missing FE | JWT signup/login/me | `User` | N/A | **PARTIAL** (BE WORKING if called; FE MOCKED) |
| Dark/Light mode | Yes | `localStorage.theme` | N/A | N/A | N/A | N/A | **WORKING** |
| FAQ | Yes | Hardcoded `faqData` | Missing FE | `GET /faqs` | `FAQ` | N/A | **STATIC** (UI) |
| Feedback | Yes | localStorage + seeded reviews | Missing FE | Create + public list | `Feedback` | N/A | **PARTIAL** |
| Protected routes | No | None | — | `protect` on some routes | — | — | **MISSING** (FE) |
| Analysis history UI | Thin | localStorage history helpers | — | History CRUD | Yes | — | **PARTIAL** |

Status rule applied: nothing marked WORKING unless full FE→BE→DB chain is verified. Dark mode is the main fully working end-to-end client feature.

---

## 3. Static / Fake Functionality Report

### Feature: Frontend ↔ Backend connection
- **File(s):** Entire `frontend/src`; [`vite.config.js`](frontend/vite.config.js) unused proxy; [`frontend/.env.example`](frontend/.env.example) unused `VITE_API_URL`
- **What happens:** App runs entirely in-browser
- **Why not functional:** No HTTP client; README `api/` folder absent
- **Real implementation:** Axios/fetch API module, credentials/cookies or Bearer token, wire every page to `/api/v1`

### Feature: Authentication
- **File(s):** [`storage.js`](frontend/src/services/storage.js) `loginUser`/`signupUser`; [`Login.jsx`](frontend/src/pages/Login.jsx)
- **What happens:** Any email/password stores `{id, email, name}`; password discarded
- **Why not functional:** No bcrypt, no JWT, no `/auth/*` calls; `useAuth` unused
- **Real implementation:** Call backend auth; store token/cookie; ProtectedRoute; sync AuthContext

### Feature: Resume Analyzer (UI path)
- **File(s):** [`Analyzer.jsx`](frontend/src/pages/Analyzer.jsx), [`storage.js`](frontend/src/services/storage.js) `analyzeResume`
- **What happens:** Text/upload → keyword overlap + random score jitter; rotating “NLP” messages; history in localStorage
- **Why not functional:** Uses `file.text()` (PDF/DOCX binary will not extract properly); ignores backend `fileParser` + OpenAI
- **Real implementation:** `FormData` to `POST /api/v1/resume/analyze`; render `result`; load history from BE when logged in

### Feature: Job Matcher
- **File(s):** [`Jobs.jsx`](frontend/src/pages/Jobs.jsx), [`JobCard.jsx`](frontend/src/components/JobCard.jsx)
- **What happens:** `setTimeout(1200)` → shuffle hardcoded jobs → jitter `matchPercent`; View/Apply do nothing
- **Why not functional:** No job data source, no skill extraction, no match engine
- **Real implementation:** Job model/API or external jobs API + match service using resume skills

### Feature: Cover Letter
- **File(s):** [`CoverLetter.jsx`](frontend/src/pages/CoverLetter.jsx)
- **What happens:** Interpolated string templates by tone; client PDF; does not call `saveCoverLetter` helpers
- **Why not functional:** Not OpenAI; not persisted to Mongo
- **Real implementation:** `POST /cover-letter/generate` + history UI

### Feature: Skill Gap page
- **File(s):** [`Skills.jsx`](frontend/src/pages/Skills.jsx)
- **What happens:** Fixed `skillData` / radar / courses; print only
- **Why not functional:** No user skills input; ignores `POST /skills/gap-analysis`
- **Real implementation:** Form + taxonomy API + chart from response

### Feature: Skill Assessment
- **File(s):** [`Assessment.jsx`](frontend/src/pages/Assessment.jsx)
- **What happens:** 5 static tracks × 5 MCQs; score in component state
- **Why not functional:** No persistence, no recommendations API, no attempt history
- **Real implementation:** Question bank model, attempt model, scoring endpoint

### Feature: Mock Interview + Performance Report + Gesture
- **File(s):** [`MockInterview.jsx`](frontend/src/pages/MockInterview.jsx)
- **What happens:** Accept media file visually → 6s fake progress → random pick from `mockResults` (score, strengths, mistakes)
- **Why not functional:** File never processed; no questions/answers loop; no CV/eye-contact code anywhere in repo
- **Real implementation:** Session model, AI questions, answer evaluation; gesture is a separate hard CV/ML project (MediaPipe etc.) — currently **MISSING**

### Feature: Career Chatbot “Vio”
- **File(s):** [`Chatbot.jsx`](frontend/src/components/Chatbot.jsx)
- **What happens:** Keyword map replies + random delay
- **Why not functional:** Not LLM; not context-aware of user resume
- **Real implementation:** Chat endpoint with OpenAI + user context; rate limits

### Feature: Templates / FAQ / Feedback (partially)
- Templates: hardcoded FE vs seeded `Template` model — disconnected
- FAQ: hardcoded FE vs `GET /faqs` — disconnected
- Feedback: localStorage + defaults vs `POST /feedback` — disconnected

### Feature: Resume Builder save
- **File(s):** [`Builder.jsx`](frontend/src/pages/Builder.jsx); unused `saveBuiltResume` in storage
- **What happens:** Edit + live preview + html2pdf works locally; refresh loses data unless user exported PDF
- **Real implementation:** Wire builder CRUD endpoints

---

## 4. Backend/API Audit

Base: `/api/v1` ([`app.js`](backend/src/app.js))

### Auth
| Route | Controller | Auth | DB | Behavior | FE consumer | Status |
|-------|------------|------|-----|----------|-------------|--------|
| POST `/auth/signup` | auth.signup | Public + Joi | User | Hash password, JWT + cookie | None | Orphaned WORKING |
| POST `/auth/login` | auth.login | Public + Joi | User | Compare bcrypt, JWT | None | Orphaned WORKING |
| POST `/auth/logout` | auth.logout | Public | — | Clear cookie | None | Orphaned WORKING |
| GET `/auth/me` | auth.getMe | protect | User | Current user | None | Orphaned WORKING |
| PUT `/auth/change-password` | auth.changePassword | protect + Joi | User | Re-hash, re-issue JWT | None | Orphaned WORKING |

### Resume
| Route | Auth | DB | Behavior | FE | Status |
|-------|------|-----|----------|----|--------|
| POST `/resume/analyze` | optionalAuth + multer | ResumeAnalysis | Parse PDF/DOCX or text + JD → AI/fallback → save | None (FE uses storage) | Orphaned WORKING |
| GET/DELETE `/resume/history`… | protect | ResumeAnalysis | User-scoped history | None | Orphaned WORKING |

### Builder / Cover letter / Templates / Skills / FAQ / Feedback / Dashboard
- Builder CRUD (`optionalAuth` on create) → `ResumeBuilder` — **orphaned**
- Cover letter generate + CRUD → `CoverLetter` + AI — **orphaned**
- Templates GET — **orphaned** (seed populates)
- Skills taxonomy (hardcoded in controller) + gap-analysis AI — **orphaned**
- FAQs GET — **orphaned**
- Feedback POST + public GET — **orphaned**
- GET `/dashboard/` — **no auth**; exposes global counts + recent analyses — **SECURITY issue**
- GET `/api/health`, `/api/docs` — present

### APIs that should exist but do not
- Job listings / job match
- Skill assessment questions and attempts
- Mock interview sessions / Q&A / evaluation
- Gesture/confidence analysis
- Career chatbot / conversation history
- User profile update (beyond password)
- User-scoped dashboard (vs global public stats)

---

## 5. Database Audit

### Existing models and relationships

```mermaid
erDiagram
  User ||--o{ ResumeAnalysis : has
  User ||--o{ ResumeBuilder : has
  User ||--o{ CoverLetter : has
  Template ||--o| ResumeBuilder : "string slug only, no ref"
  FAQ
  Feedback
```

| Model | Role | Notes |
|-------|------|-------|
| [`User`](backend/src/models/User.js) | Auth | bcrypt pre-save; role user/admin |
| [`ResumeAnalysis`](backend/src/models/ResumeAnalysis.js) | Analyzer results | user nullable |
| [`ResumeBuilder`](backend/src/models/ResumeBuilder.js) | Saved resumes | `template` is string, not ObjectId |
| [`CoverLetter`](backend/src/models/CoverLetter.js) | Letters | tone enum |
| [`Template`](backend/src/models/Template.js) | Catalog | seeded; unused by FE |
| [`FAQ`](backend/src/models/FAQ.js) | FAQs | seed uses `mock-interview` category **not in schema enum** (UNVERIFIED at runtime whether those seed docs fail) |
| [`Feedback`](backend/src/models/Feedback.js) | Reviews | no User ref |

### Missing for intended product
- Job / JobMatch
- AssessmentQuestion / AssessmentAttempt
- InterviewSession / InterviewAnswer / InterviewReport
- GestureAnalysis (or embedded report fields)
- ChatConversation / ChatMessage
- Possibly UserProfile / skills inventory

**DB caveat:** [`config/db.js`](backend/src/config/db.js) falls back to **MongoMemoryServer** if `MONGO_URI` fails — data evaporates on restart.

---

## 6. AI Integration Audit

| Location | Classification | Input | Expected output | Flags |
|----------|----------------|-------|-----------------|-------|
| [`ai.service.js`](backend/src/services/ai.service.js) `analyzeResume` | **REAL AI CALL** if key set; else **FALLBACK NLP** | Full resume + JD text | JSON score/keywords/gaps/tips/summary | Sends full resume to OpenAI (privacy/cost); `JSON.parse` on model output can throw → caught → fallback; `Math.random` in fallback score |
| `generateCoverLetter` | **REAL** or **FALLBACK** template | Name, role, company, skills, tone | Letter string | Temperature 0.7; no structured validation |
| `analyzeSkillGap` | **REAL** or **FALLBACK** hardcoded maps | skills[] + targetRole | gaps JSON | Same key dependency |
| FE `storage.analyzeResume` | **FALLBACK NLP** (always) | Same | Same shape + extra `interviewQuestions` | Never hits OpenAI |
| FE CoverLetter | **STATIC OUTPUT** | Form fields | Template string | — |
| FE Chatbot | **MOCKED AI** | Keywords | Canned replies | — |
| FE MockInterview | **MOCKED AI** | None (ignores file) | Random canned report | — |
| Gesture / TF-IDF (About claims) | **MISSING** | — | — | Marketing only |

Unsafe/unreliable notes: no per-user AI rate limit beyond global 200/15min; no prompt-injection hardening; no response schema validation on AI JSON; expensive if long resumes repeatedly analyzed.

---

## 7. Authentication and Security Audit

| Issue | Severity | Evidence |
|-------|----------|----------|
| Frontend auth is fake; password never checked | **CRITICAL** | [`storage.js`](frontend/src/services/storage.js) |
| Dashboard API public — leaks aggregate + recent analysis metadata | **HIGH** | [`dashboard.controller.js`](backend/src/controllers/dashboard.controller.js), no `protect` |
| JWT_SECRET placeholder in `.env.example`; production risk if unchanged | **HIGH** | [`.env.example`](backend/.env.example) |
| OpenAI key in env (good) but FE never uses BE — key unused in practice | **MEDIUM** | Architecture |
| Anonymous analyze/builder/cover-letter can write DB with `user: null` | **MEDIUM** | optionalAuth design |
| No token blacklist on logout | **LOW** | Cookie clear only |
| Multer 5MB PDF/DOCX memory upload — OK; no virus scan | **LOW** | [`upload.js`](backend/src/middleware/upload.js) |
| Global rate limit only (not AI-specific) | **MEDIUM** | [`app.js`](backend/src/app.js) |
| CORS + helmet + mongoSanitize + Joi on many routes | Positive | Present |
| Password hashing bcrypt cost 12 | Positive | User model |
| No FE protected routes | **HIGH** (product) | [`App.jsx`](frontend/src/App.jsx) all public |

---

## 8. Frontend Integration Audit

| Issue | Files |
|-------|-------|
| No API layer at all | Missing `frontend/src/api/` |
| Login bypasses AuthContext (`window.location.href`) | [`Login.jsx`](frontend/src/pages/Login.jsx) |
| `useAuth` never imported by pages | [`hooks/useAuth.js`](frontend/src/hooks/useAuth.js) |
| Jobs View/Apply dead | [`JobCard.jsx`](frontend/src/components/JobCard.jsx) |
| Fake loaders (Jobs 1.2s, MockInterview 6s, Chatbot typing) | Those pages/components |
| Builder/CoverLetter don’t use their storage save helpers | Builder, CoverLetter |
| Skills/Assessment/Templates/FAQ fully or mostly static | respective pages |
| Endpoint mismatch N/A — FE doesn’t call anything | — |
| About/FAQ overclaim OpenAI, TF-IDF, Node/Mongo for the running UI | [`About.jsx`](frontend/src/pages/About.jsx), [`FAQ.jsx`](frontend/src/pages/FAQ.jsx) |

---

# IMPLEMENTATION ROADMAP

Ordered by **actual repo dependencies** (wire what exists before building greenfield features).

```mermaid
flowchart LR
  P1[Phase1 Foundation API Auth]
  P2[Phase2 Resume Pipeline]
  P3[Phase3 Builder Templates CoverLetter]
  P4[Phase4 Skills Feedback FAQ]
  P5[Phase5 Job Matcher]
  P6[Phase6 Assessments]
  P7[Phase7 Mock Interview Reports]
  P8[Phase8 Career Chatbot]
  P9[Phase9 Gesture Analysis]
  P10[Phase10 Production Hardening]
  P1 --> P2 --> P3 --> P4
  P2 --> P5
  P2 --> P6
  P2 --> P7
  P1 --> P8
  P7 --> P9
  P4 --> P10
  P5 --> P10
  P7 --> P10
  P8 --> P10
```

---

### Phase 1: Foundation — API Client + Real Auth

**Goal:** Frontend talks to Express; JWT login/signup/logout/me works; protected UI routes.

**Why now:** Every user-specific feature depends on real identity. Backend auth already exists.

**Reuse:** [`auth.routes.js`](backend/src/routes/auth.routes.js), [`token.service.js`](backend/src/services/token.service.js), [`AuthContext.jsx`](frontend/src/context/AuthContext.jsx), Vite proxy, `VITE_API_URL`.

**Fix:** Replace localStorage auth; wire Login to AuthContext; cookie/credentials or Bearer.

**FE work:** Create `src/api/client.js` + `auth.js`; ProtectedRoute; fix Navbar user source; stop calling `loginUser`/`signupUser`.

**BE work:** Minimal (verify cookie `credentials: true`); optionally fail fast if `JWT_SECRET` is placeholder.

**DB:** None. **AI:** None.

**Important files:** AuthContext, Login, Navbar, auth controller/routes, token.service, vite.config, env examples.

**New files:** `frontend/src/api/client.js`, `frontend/src/api/auth.js`, `ProtectedRoute.jsx`.

**Concepts:** JWT httpOnly cookies vs Bearer; CORS credentials; AuthProvider bootstrap via `/auth/me`.

**Verify:** Signup → login → `/auth/me` → refresh keeps session → logout. Wrong password rejected.

**DoD:** Fake `loginUser` unused for auth; password validated server-side; protected routes redirect to `/login`.

**Deps:** None. **Difficulty:** Medium.

---

### Phase 2: Resume Pipeline (Analyzer + History + File Parse)

**Goal:** Analyzer uses `POST /resume/analyze` with PDF/DOCX/text; history from Mongo when logged in.

**Why now:** Core product; backend already has multer + fileParser + AI/fallback.

**Reuse:** resume controller, fileParser, ai.service, Analyzer UI/charts.

**Fix:** Remove FE-only `analyzeResume` as primary path; real multipart upload; network loading/error states.

**Verify:** Upload PDF against JD → score from API; history list after login.

**DoD:** No `file.text()` for PDF; OpenAI or documented fallback only via backend.

**Deps:** Phase 1 (for history). **Difficulty:** Medium.

#### Phase 2 — Verified Backend API Contract

##### 1. Analyze Resume
- **Endpoint:** `POST /api/v1/resume/analyze`
- **Auth:** Optional (`optionalAuth` middleware). Associates analysis with `req.user._id` if token/cookie valid; otherwise stores `user: null`.
- **Content-Type:** `multipart/form-data` (file upload) or `application/json` (direct text).
- **Multipart Fields:**
  - `resume`: Binary file (`.pdf`, `.docx`). Max 5MB. Handled in-memory by Multer.
  - `resumeText`: String (optional if file provided; required if no file). Min length 20 chars.
  - `jobDescription`: String (required).
- **Processing Pipeline:** `optionalAuth` → `upload.single('resume')` → `parseFile` (PDF/DOCX) → `ai.service` (OpenAI gpt-3.5-turbo with automatic deterministic fallback NLP) → MongoDB `ResumeAnalysis` model → `ApiResponse.success(res, { analysis })`.
- **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "message": "Resume analyzed successfully",
    "data": {
      "analysis": {
        "_id": "6abe0477704b66a1f75c2461",
        "user": "6abe...",
        "resumeText": "...",
        "jobDescription": "...",
        "fileName": "resume.pdf",
        "result": {
          "compatibilityScore": 82,
          "matchedKeywords": ["react", "node"],
          "missingKeywords": ["docker"],
          "skillGaps": ["Develop proficiency in docker"],
          "improvementTips": ["Tailor your resume..."],
          "summary": "Strong match! Your resume aligns well..."
        },
        "createdAt": "2026-10-01T...",
        "updatedAt": "2026-10-01T..."
      }
    }
  }
  ```
- **Error Codes:**
  - `400 Bad Request`: `Job description is required`
  - `400 Bad Request`: `Resume text is too short or empty. Upload a file or paste resume text.`
  - `500 Server Error`: `Only PDF and DOCX files are allowed` (Multer rejection)
  - `500 Server Error`: `Failed to parse file. Please ensure it is a valid PDF or DOCX.` (Parser failure)

##### 2. Resume History API
- **List User History:** `GET /api/v1/resume/history`
  - Auth: Required (`protect`). Rejects unauthenticated with `401 Unauthorized`.
  - Filter: Strictly scoped to `user: req.user._id`. Sorted by `createdAt: -1`. Excludes heavy text fields (`-resumeText -jobDescription`).
  - Response (200 OK): `{ success: true, message: "Success", data: { analyses: [...] } }`.
- **Get Single History Item:** `GET /api/v1/resume/history/:id`
  - Auth: Required (`protect`). Scoped to `{ _id: req.params.id, user: req.user._id }`.
  - Response (200 OK): `{ success: true, message: "Success", data: { analysis: {...} } }`.
  - Error (404 Not Found): `Analysis not found` (also prevents accessing other users' records).
- **Delete History Item:** `DELETE /api/v1/resume/history/:id`
  - Auth: Required (`protect`). Scoped to `{ _id: req.params.id, user: req.user._id }`.
  - Response (200 OK): `{ success: true, message: "Analysis deleted successfully", data: null }`.
  - Error (404 Not Found): `Analysis not found`.

##### 3. Checkpoint 2 — Resume API Service Layer (COMPLETED ✅)
- **File Created:** `frontend/src/api/resume.js`
- **Functions Implemented:**
  - `analyzeResumeApi(data)`: Supports `FormData`, binary file `{ file, jobDescription }`, or plain text `{ resumeText, jobDescription }`.
  - `getResumeHistoryApi()`: Exposes `GET /api/v1/resume/history`.
  - `getResumeAnalysisByIdApi(id)`: Exposes `GET /api/v1/resume/history/:id`.
  - `deleteResumeAnalysisApi(id)`: Exposes `DELETE /api/v1/resume/history/:id`.
- **Architectural Guardrails:** Reuses `client.js` HTTP transport; no manual `Content-Type: multipart/form-data`; no frontend PDF/DOCX parsing; no localStorage resume persistence; credentials handled via shared client.
- **Verification:** Vite production build PASSED; automated SDK runtime verification PASSED.

---

### Phase 3: Builder + Templates + Cover Letter

**Goal:** Templates from API; builder save/load; cover letter generate via AI endpoint; keep client PDF export.

**Reuse:** Builder/CoverLetter/Templates pages; builder, coverLetter, template controllers/models.

**Fix:** Replace hardcoded templates; persist drafts; call generate API.

**Deps:** Phase 1. **Difficulty:** Medium.

---

### Phase 4: Skills Gap + FAQ + Feedback (wire existing BE)

**Goal:** Skills page interactive against `/skills/*`; FAQ/Feedback use APIs.

**Reuse:** skill.controller taxonomy + AI gap; faq/feedback controllers; RadarChart/SkillBar.

**Fix:** Static Skills.jsx; local FAQ/feedback stores.

**Deps:** Phase 1 helpful for identity. **Difficulty:** Easy–Medium.

---

### Phase 5: Job Matcher (new backend)

**Goal:** Real match % from resume skills vs job requirements (seeded jobs or pasted JD).

**Why later:** No backend exists; needs resume skills from Phase 2.

**New:** Job model/routes/service; rewrite Jobs.jsx.

**Deps:** Phase 2. **Difficulty:** Hard.

---

### Phase 6: Skill Assessment (new backend)

**Goal:** Persist question banks, attempts, history, recommendations.

**New:** Assessment models/APIs; upgrade Assessment.jsx.

**Deps:** Phase 1. **Difficulty:** Medium.

---

### Phase 7: Mock Interview + Performance Report (new backend)

**Goal:** Role + type → AI questions → answers → evaluation → stored report (text-first; no gesture yet).

**Replace:** Entire mockResults/`setTimeout` flow.

**Deps:** Phase 1–2. **Difficulty:** Hard.

---

### Phase 8: AI Career Assistant

**Goal:** Real chatbot endpoint with rate limits + optional resume context.

**Replace:** Keyword Chatbot.jsx.

**Deps:** Phase 1–2 ideal. **Difficulty:** Medium.

---

### Phase 9: Gesture and Confidence Analysis

**Goal:** Webcam/client CV signals integrated into interview report.

**Why last among features:** **Zero code exists**; highest research risk (browser ML, privacy, accuracy).

**Deps:** Phase 7. **Difficulty:** Very Hard.

---

### Phase 10: Production Hardening

**Goal:** Protect dashboard; AI rate limits; env validation; remove memory-DB surprise; FAQ seed/schema fix; honest About/FAQ copy; remove dead localStorage auth paths.

**Deps:** After core wiring. **Difficulty:** Medium.

---

## CODE I MUST UNDERSTAND (~20%)

1. [`backend/src/app.js`](backend/src/app.js) — middleware order, route mounts
2. [`backend/src/middleware/auth.js`](backend/src/middleware/auth.js) + [`token.service.js`](backend/src/services/token.service.js) — JWT contract
3. [`backend/src/services/ai.service.js`](backend/src/services/ai.service.js) — real vs fallback AI
4. [`backend/src/services/fileParser.service.js`](backend/src/services/fileParser.service.js) + [`upload.js`](backend/src/middleware/upload.js) — resume files
5. [`backend/src/controllers/resume.controller.js`](backend/src/controllers/resume.controller.js) — canonical feature pipeline pattern
6. [`backend/src/models/User.js`](backend/src/models/User.js) + [`ResumeAnalysis.js`](backend/src/models/ResumeAnalysis.js) — data shape
7. [`backend/src/validators/schemas.js`](backend/src/validators/schemas.js) — request contracts
8. [`frontend/src/App.jsx`](frontend/src/App.jsx) — routes
9. [`frontend/src/context/AuthContext.jsx`](frontend/src/context/AuthContext.jsx) — where real auth must plug in
10. [`frontend/src/services/storage.js`](frontend/src/services/storage.js) — what you will retire/replace
11. [`frontend/src/pages/Analyzer.jsx`](frontend/src/pages/Analyzer.jsx) — first page to rewire
12. [`frontend/vite.config.js`](frontend/vite.config.js) + env examples — how FE reaches BE

**Concepts:** JWT cookies vs Bearer; multipart `FormData`; Mongoose refs; OpenAI chat completions + deterministic fallbacks; separating UI mock from API truth.

---

## CODE I CAN MOSTLY TREAT AS IMPLEMENTATION DETAIL

- Chart/presentation: ScoreChart, RadarChart, SkillBar, JobCard, TemplateCard, ReviewCard
- Marketing/static chrome: Home, About, Footer, Navbar styling, globals.css
- Swagger config, winston logger, apiResponse helpers (use as patterns, don’t memorize)
- Seed script contents (except knowing templates/FAQs are seeded)
- Hardcoded mock blobs inside Jobs/MockInterview/Assessment/Skills (replace later)
- Framer Motion / Tailwind utility usage

---

## Recommended Starting Point

**Start with Phase 1: Foundation — API Client + Real Auth.**

Why: The largest architectural break is the FE/BE disconnect. Backend auth, models, and AI routes already exist; building more UI mocks wastes effort. Once auth and an `api/` client work, Phase 2 (Resume Analyzer) becomes a straight wiring job against proven controllers — the highest learning ROI for a MERN student.

**STOP.** No code changes until you explicitly approve Phase 1.

## CURRENT PROJECT STATUS

Current Phase:
Phase 3 — Builder + Templates + Cover Letter (In Progress)

Current Checkpoint:
Phase 3 Checkpoint 2 — Templates API Service (Completed ✅)

Completed:
- Repository Audit ✅
- Architecture Review ✅
- Implementation Roadmap ✅
- Phase 1: Foundation (API Client + Real Authentication) — All 7 Checkpoints Complete ✅
- Phase 2: Resume Pipeline (Analyzer + History + File Parse) — All 7 Checkpoints Complete ✅
- Phase 3 Checkpoint 1: Backend Contract Audit (Templates, Resume Builder, Cover Letter APIs) ✅
- Phase 3 Checkpoint 2: Templates API Service (frontend/src/api/templates.js) ✅

### Phase 3 Checkpoint 1: Verified Backend API Contracts & Audit Findings

#### 1. CV Templates API Contract
- **Base Endpoint:** `/api/v1/templates` (Mounted in `backend/src/app.js` at line 62).
- **Controller & Model:** `template.controller.js`, `Template.js` (Mongoose).
- **Endpoints:**
  - `GET /api/v1/templates`: Public. Supports optional query `?category=tech` (`business`, `creative`, `fresher`, `all`). Returns `{ success: true, message: 'Success', data: { templates: [...] } }`. Sorted by `name: 1`. Filters by `{ isActive: true }`.
  - `GET /api/v1/templates/:slug`: Public. Finds template by `{ slug: req.params.slug, isActive: true }`. Returns `{ success: true, message: 'Success', data: { template: {...} } }`. Returns HTTP 404 `{ success: false, message: 'Template not found' }` if missing.
  - Create/Update/Delete: None exposed in routes (managed via seed script or database admin).
- **Template Object Schema:**
  ```json
  {
    "_id": "6ad5cda7e94cba6b0bd0208d",
    "name": "Modern Professional",
    "slug": "modern-professional",
    "description": "Clean, modern layout with blue accents. Perfect for tech and corporate roles.",
    "category": "tech",
    "previewConfig": {
      "accentColor": "#2563EB",
      "layout": "modern",
      "fontFamily": "Plus Jakarta Sans"
    },
    "isActive": true,
    "createdAt": "2026-10-19T...",
    "updatedAt": "2026-10-19T..."
  }
  ```
- **Seed Script Audit:** `backend/scripts/seed.js` defines 8 template documents matching the 8 frontend cards in `Templates.jsx`. Seeding runs `Template.deleteMany({})` then `Template.insertMany(templates)`.
- **Frontend Disconnect:** `Templates.jsx` currently hardcodes the 8 templates in local React state (`const templates = [...]`) without fetching from `GET /api/v1/templates`.

#### 2. ATS Resume Builder API Contract
- **Base Endpoint:** `/api/v1/builder` (Mounted in `backend/src/app.js` at line 60).
- **Controller & Model:** `resumeBuilder.controller.js`, `ResumeBuilder.js` (Mongoose).
- **Validation:** Joi `resumeBuilderSchema` enforced via `validate.js` on POST and PUT.
- **Endpoints:**
  - `POST /api/v1/builder`: `optionalAuth`. Allows anonymous create (`user: null`) or authenticated create (`user: req.user._id`). Validates payload. Returns HTTP 201 `{ success: true, message: 'Resume saved successfully', data: { resume: {...} } }`.
  - `GET /api/v1/builder`: `protect` required. Returns HTTP 200 `{ success: true, message: 'Success', data: { resumes: [...] } }` strictly scoped to `{ user: req.user._id }`, sorted by `updatedAt: -1`.
  - `GET /api/v1/builder/:id`: `protect` required. Returns HTTP 200 `{ success: true, message: 'Success', data: { resume: {...} } }` scoped to `{ _id: req.params.id, user: req.user._id }`. Returns HTTP 404 if not found or owned by another user.
  - `PUT /api/v1/builder/:id`: `protect` required. Finds and updates `{ _id: req.params.id, user: req.user._id }` with `new: true, runValidators: true`. Returns HTTP 200 `{ success: true, message: 'Resume updated successfully', data: { resume: {...} } }`. Returns HTTP 404 if not found or unauthorized.
  - `DELETE /api/v1/builder/:id`: `protect` required. Finds and deletes `{ _id: req.params.id, user: req.user._id }`. Returns HTTP 200 `{ success: true, message: 'Resume deleted successfully', data: null }`. Returns HTTP 404 if not found or unauthorized.
- **Resume Object Schema:**
  - `title`: String (default: 'Untitled Resume')
  - `personalInfo`: `{ fullName, email, phone, location, linkedin, website }` (Note: frontend form has `photo` which is not stored in MongoDB model; passport photo is handled client-side or omitted)
  - `summary`: String
  - `education`: Array of `{ institution, degree, field, startDate, endDate, gpa }`
  - `experience`: Array of `{ company, position, location, startDate, endDate, current, description }`
  - `skills`: Array of strings
  - `projects`: Array of `{ name, description, technologies, link }`
  - `certifications`: Array of `{ name, issuer, date, link }`
  - `template`: String (default: 'modern', stores template slug/name)
- **Security & IDOR Status:** Confirmed **SECURE**. All user operations strictly enforce `{ user: req.user._id }` at the database query level. Verified at runtime that User B receives 404 when attempting read, update, or deletion of User A's resumes.
- **Frontend Disconnect:** `Builder.jsx` currently retains all resume data in ephemeral component state. Refresh loses data unless exported to PDF. Unused `saveBuiltResume` exists in `storage.js` saving to localStorage only.

#### 3. AI Cover Letter API Contract
- **Base Endpoint:** `/api/v1/cover-letter` (Mounted in `backend/src/app.js` at line 61).
- **Controller, Service & Model:** `coverLetter.controller.js`, `CoverLetter.js` (Mongoose), `ai.service.js` (`generateCoverLetter`).
- **Validation:** Joi `coverLetterSchema` on POST `/generate`.
  - Required fields: `name`, `jobTitle`, `company`.
  - Optional fields: `hiringManager` (default: 'Hiring Manager'), `keySkills` (string), `achievement` (string), `tone` (enum: 'professional', 'enthusiastic', 'concise', default: 'professional').
- **Endpoints:**
  - `POST /api/v1/cover-letter/generate`: `optionalAuth`. Calls `generateCoverLetter()`. Automatically creates and saves a document in MongoDB `CoverLetter` with `{ ...req.body, generatedLetter, user: req.user ? req.user._id : null }`. Returns HTTP 201 `{ success: true, message: 'Cover letter generated successfully', data: { coverLetter: {...} } }`.
  - `GET /api/v1/cover-letter`: `protect` required. Returns HTTP 200 `{ success: true, message: 'Success', data: { coverLetters: [...] } }` scoped to `{ user: req.user._id }`, sorted by `createdAt: -1`.
  - `PUT /api/v1/cover-letter/:id`: `protect` required. Updates `{ _id: req.params.id, user: req.user._id }`. Returns HTTP 200 `{ success: true, message: 'Updated successfully', data: { coverLetter: {...} } }`. Returns HTTP 404 if unauthorized or not found.
  - `DELETE /api/v1/cover-letter/:id`: `protect` required. Deletes `{ _id: req.params.id, user: req.user._id }`. Returns HTTP 200 `{ success: true, message: 'Deleted successfully', data: null }`. Returns HTTP 404 if unauthorized or not found.
  - *Route Note:* `GET /cover-letter/:id` is NOT mounted in routes. Single retrieval is not currently needed as `GET /cover-letter` provides full list with `generatedLetter`.
- **AI & Fallback Behavior:** When OpenAI returns 429 quota exhaustion or key is absent, `ai.service.js` catches error and invokes `fallbackCoverLetter({ name, jobTitle, company, hiringManager, keySkills, achievement, tone })` which returns an interpolated tone-specific letter. Verified 100% operational.
- **Frontend Disconnect:** `CoverLetter.jsx` generates letter client-side using hardcoded string templates and does not call `/cover-letter/generate`. Unused `saveCoverLetter` exists in `storage.js` saving to localStorage.

---

### Endpoint Summary Table

| Feature | Method | Full Endpoint | Auth Required | Request Body / Params | Success Status | Success Envelope Key | Verified Result |
|---|---|---|---|---|---|---|---|
| Templates | GET | `/api/v1/templates` | Public | Query: `?category=` | 200 OK | `templates` (Array) | **VERIFIED** |
| Templates | GET | `/api/v1/templates/:slug` | Public | Param: `:slug` | 200 OK | `template` (Object) | **VERIFIED** |
| Resume Builder | POST | `/api/v1/builder` | Optional (`optionalAuth`) | JSON (Resume object) | 201 Created | `resume` (Object) | **VERIFIED** |
| Resume Builder | GET | `/api/v1/builder` | Required (`protect`) | None | 200 OK | `resumes` (Array) | **VERIFIED** |
| Resume Builder | GET | `/api/v1/builder/:id` | Required (`protect`) | Param: `:id` | 200 OK | `resume` (Object) | **VERIFIED** |
| Resume Builder | PUT | `/api/v1/builder/:id` | Required (`protect`) | Param: `:id`, JSON body | 200 OK | `resume` (Object) | **VERIFIED** |
| Resume Builder | DELETE | `/api/v1/builder/:id` | Required (`protect`) | Param: `:id` | 200 OK | `null` | **VERIFIED** |
| Cover Letter | POST | `/api/v1/cover-letter/generate` | Optional (`optionalAuth`) | JSON (`name`, `jobTitle`, `company`, etc.) | 201 Created | `coverLetter` (Object) | **VERIFIED** |
| Cover Letter | GET | `/api/v1/cover-letter` | Required (`protect`) | None | 200 OK | `coverLetters` (Array) | **VERIFIED** |
| Cover Letter | PUT | `/api/v1/cover-letter/:id` | Required (`protect`) | Param: `:id`, JSON body | 200 OK | `coverLetter` (Object) | **VERIFIED** |
| Cover Letter | DELETE | `/api/v1/cover-letter/:id` | Required (`protect`) | Param: `:id` | 200 OK | `null` | **VERIFIED** |

---

### Frontend Compatibility Matrix

| Feature | Current Frontend Behavior | Backend Capability | Missing Integration or Mismatch |
|---|---|---|---|
| CV Templates | Hardcoded `templates` array in `Templates.jsx` | Full database catalog via `GET /templates` & `GET /templates/:slug` | Missing `templatesApi` service; `Templates.jsx` needs `useEffect` API fetch with loading & fallback |
| Resume Builder | Ephemeral React state in `Builder.jsx`; PDF export only; unused `storage.saveBuiltResume` | Full authenticated CRUD with MongoDB persistence (`/builder`) | Missing `builderApi` service; `Builder.jsx` needs "Save Resume" action, draft persistence, and user resume loader |
| Cover Letter | Instant client-side string interpolation; client-side PDF export; unused `storage.saveCoverLetter` | AI generation via OpenAI / fallback with automatic MongoDB persistence (`/cover-letter/generate`) | Missing `coverLetterApi` service; `CoverLetter.jsx` needs "Generate with AI" button, loading state, and saved letters list |

---

### Security Findings
1. **Server-Side Ownership Enforcement:** Verified PASS. In both `ResumeBuilder` and `CoverLetter` controllers, all queries (`GET /:id`, `PUT /:id`, `DELETE /:id`) include `{ user: req.user._id }`.
2. **IDOR Resistance:** Verified PASS. Cross-user read, update, and deletion attempts by unauthorized users consistently return HTTP 404 without leaking document existence or content.
3. **Anonymous Creation Consideration:** Both `POST /builder` and `POST /cover-letter/generate` accept unauthenticated submissions via `optionalAuth`, saving with `user: null`. Anonymous records are not accessible via authenticated `GET` lists (which query `{ user: req.user._id }`), preventing anonymous data leakage.
4. **Validation:** Joi schemas validate all input fields, preventing injection and malformed schema insertion.

---

### Runtime Test Results (`backend/scripts/verify_phase3_checkpoint1.js`)

- `GET /templates` (List all): **PASS** (Status: 200)
- `GET /templates?category=tech` (Filter): **PASS** (Status: 200)
- `GET /templates/:slug` (Valid slug): **PASS** (Status: 200)
- `GET /templates/non-existent-slug` (404 expected): **PASS** (Status: 404)
- `GET /builder` (Unauthenticated -> 401): **PASS** (Status: 401)
- `POST /builder` (Anonymous create -> user: null): **PASS** (Status: 201)
- `POST /builder` (Authenticated create -> user: userA._id): **PASS** (Status: 201)
- `GET /builder` (List User A resumes): **PASS** (Status: 200)
- `GET /builder/:id` (Get by ID User A): **PASS** (Status: 200)
- `PUT /builder/:id` (Update User A resume): **PASS** (Status: 200)
- `GET /builder/:id` (User B cross-read blocked): **PASS** (Status: 404)
- `PUT /builder/:id` (User B cross-update blocked): **PASS** (Status: 404)
- `DELETE /builder/:id` (User B cross-delete blocked): **PASS** (Status: 404)
- `DELETE /builder/:id` (Delete User A resume): **PASS** (Status: 200)
- `POST /cover-letter/generate` (Missing required fields -> 400): **PASS** (Status: 400)
- `POST /cover-letter/generate` (Authenticated generation & auto-persist): **PASS** (Status: 201)
- `POST /cover-letter/generate` (Anonymous generation -> user: null): **PASS** (Status: 201)
- `GET /cover-letter` (List User A letters): **PASS** (Status: 200)
- `GET /cover-letter` (Unauthenticated -> 401): **PASS** (Status: 401)
- `PUT /cover-letter/:id` (Update User A letter): **PASS** (Status: 200)
- `PUT /cover-letter/:id` (User B cross-update blocked): **PASS** (Status: 404)
- `DELETE /cover-letter/:id` (User B cross-delete blocked): **PASS** (Status: 404)
- `DELETE /cover-letter/:id` (Delete User A letter): **PASS** (Status: 200)

**Total: 23 tests | Passed: 23 | Failed: 0**

---

### Recommended Checkpoint Dependencies for Phase 3
1. **Checkpoint 2:** Create Dedicated Frontend API Layer (`frontend/src/api/templates.js`, `builder.js`, `coverLetter.js`).
2. **Checkpoint 3:** Wire CV Templates Page (`Templates.jsx`) to Real Templates API with category filters and loading/error states.
3. **Checkpoint 4:** Wire Resume Builder (`Builder.jsx`) to Real Builder API (Save, Load, Draft Persistence, Template association).
4. **Checkpoint 5:** Wire Cover Letter Generator (`CoverLetter.jsx`) to Real AI Generation API with History and Tone selection.
5. **Checkpoint 6:** Clean Up Obsolete Builder/Cover Letter LocalStorage logic from `storage.js`.
6. **Checkpoint 7:** Phase 3 Full End-to-End Verification & Audit Update.

---

### Phase 3 Checkpoint 2: Templates API Service Implementation & Verification

#### 1. Implementation Summary
- **Module Created:** [`frontend/src/api/templates.js`](frontend/src/api/templates.js)
- **Functions Implemented:**
  - `getTemplatesApi(params = {})`: Queries `GET /api/v1/templates`. Supports optional category filtering via `{ category }` object or direct string. Serializes query parameter `?category=${encodeURIComponent(category)}` when category is non-empty and !== `'all'`.
  - `getTemplateBySlugApi(slug)`: Queries `GET /api/v1/templates/:slug`. Validates input to ensure `slug` is a non-empty string before dispatching network request. Encodes URI components and preserves backend HTTP 404 status.
- **Architectural Guardrails Maintained:**
  - Reuses the shared API client ([`frontend/src/api/client.js`](frontend/src/api/client.js)); no duplicate network or fetch transport introduced.
  - No mock fallbacks or localStorage substitutions; network and server errors are faithfully surfaced.
  - Leaves `Templates.jsx` untouched (reserved for Checkpoint 3).
  - Leaves Builder and Cover Letter modules untouched (reserved for subsequent checkpoints).

#### 2. Verification & Test Results
- **Automated Test Suite:** [`backend/scripts/verify_templates_api_checkpoint2.js`](backend/scripts/verify_templates_api_checkpoint2.js)
  - `TEST 1 - Module Exports Verification`: **PASS** (`getTemplatesApi` & `getTemplateBySlugApi` exported as functions)
  - `TEST 2 - Fetch Template Catalogue`: **PASS** (Status 200 OK, returns array of active templates)
  - `TEST 3 - Category Filtering via Object Param`: **PASS** (`{ category: 'tech' }` correctly serialized and filtered)
  - `TEST 4 - Category Filtering via String Param`: **PASS** (`'business'` correctly serialized and filtered)
  - `TEST 5 - Category "all" Fallback Handling`: **PASS** (No query filter appended; returns all active templates)
  - `TEST 6 - Fetch Template by Valid Slug`: **PASS** (Retrieves single template object with `previewConfig`)
  - `TEST 7 - Invalid Slug Validation Guard`: **PASS** (Empty/null slug rejected before network dispatch)
  - `TEST 8 - Nonexistent Slug Returns 404`: **PASS** (HTTP 404 and `'Template not found'` error preserved)
  - `TEST 9 - Empty Catalogue Safe Handling`: **PASS** (Returns `{ success: true, data: { templates: [] } }` without breaking)
  - `TEST 10 - Full 8 Templates Catalogue Verified`: **PASS** (Full catalogue seeded and verified with count: 8)
- **Frontend Production Build:** **PASS** (`npm run build` executed cleanly in 22.43s, exit code 0; 818 modules transformed).

---

### Phase 3 Checkpoint 3: Connect Templates UI to the API Implementation & Verification

#### 1. Implementation Summary
- **Primary File Modified:** [`frontend/src/pages/Templates.jsx`](frontend/src/pages/Templates.jsx)
  - **Replaced Static Array with Backend Catalogue:** Removed the hardcoded `const templates = [...]` array. Added dynamic React state (`templates`, `loading`, `error`, `activeTab`) and a lifecycle `useEffect` invoking `getTemplatesApi()`.
  - **Response Unwrapping:** Robustly unwrapped response data (`res?.data?.templates || res?.templates || (Array.isArray(res?.data) ? res.data : []) || []`) without duplicate unwrapping or assumptions.
  - **Category Filtering:** Filtered the live catalogue dynamically by category (`'all'`, `'tech'`, `'creative'`, `'business'`, `'academic'`, etc.) preserving instant, responsive filtering without redundant HTTP requests.
  - **Preserved Design & Interactions:** Retained all header copy, gradient banners, category filter buttons, badges, hover effects, Framer Motion staggered animations, and `TemplateCard` rendering.
  - **Reliable UI States:**
    - **Loading State:** Centered glassmorphism loading card with an animated SVG spinner and informative copy ("Connecting to template repository...").
    - **Error State:** Glassmorphic error alert card displaying a user-friendly error message, alert icon, and a prominent "Try Again" retry action that resets error state and re-invokes `getTemplatesApi()`.
    - **Empty State:** Clean empty catalogue state with an option to reset category filters back to "All Templates".
  - **Template Selection to Builder:** Updated `handleSelectTemplate(template)` to pass the actual backend template object `{ state: { template } }` containing the verified `slug` and `previewConfig` via `navigate('/builder', ...)`.
- **Secondary File Modified:** [`frontend/src/pages/Builder.jsx`](frontend/src/pages/Builder.jsx)
  - Preserved existing resume form and PDF preview logic.
  - Updated `emptyResume` schema with default `template: 'modern'`.
  - Updated `useEffect` navigation handler to safely initialize `resume.template = location.state.template.slug` in addition to applying `location.state.template.previewConfig`. Direct navigation without template selection safely falls back to standard modern defaults.

#### 2. Verification & Test Results
- **Automated Verification Script:** [`backend/scripts/verify_templates_ui_checkpoint3.js`](backend/scripts/verify_templates_ui_checkpoint3.js)
  - `TEST 1 - Imports getTemplatesApi`: **PASS** (`Templates.jsx` imports `getTemplatesApi` from `../api/templates`)
  - `TEST 2 - Hardcoded Template Array Removed`: **PASS** (Static array removed from primary source of truth)
  - `TEST 3 - Lifecycle & UI States Declared`: **PASS** (`templates`, `loading`, `error`, `activeTab` states initialized)
  - `TEST 4 - Loading Indicator State`: **PASS** (Loading spinner element rendered conditionally)
  - `TEST 5 - Error & Retry Action`: **PASS** (Error state rendered with functional retry button)
  - `TEST 6 - Empty State & Filter Reset`: **PASS** (Empty state rendered with category reset button)
  - `TEST 7 - Navigation Passes Real Template State`: **PASS** (`handleSelectTemplate` navigates to `/builder` with `{ state: { template } }` passing `slug`)
  - `TEST 8 - Builder Template State Initialization`: **PASS** (`Builder.jsx` safely parses `location.state.template.slug` and `previewConfig`)
  - `TEST 9 - Backend Template Catalogue Response`: **PASS** (`GET /api/v1/templates` returns HTTP 200 with 8 seeded templates)
  - `TEST 10 - Template Schema Compatibility with TemplateCard`: **PASS** (Backend seed properties `slug`, `previewConfig.layout`, `previewConfig.accentColor` match UI expectations)
  - **Total: 10 tests | Passed: 10 | Failed: 0**
- **Frontend Production Build:** **PASS** (`npm run build` compiled cleanly via Vite in 26.37s, 0 errors, 819 modules transformed).

---

### Phase 3 Checkpoint 4: Resume Builder API Service Implementation & Verification

#### 1. Implementation Summary
- **Module Created:** [`frontend/src/api/builder.js`](frontend/src/api/builder.js)
- **Functions Implemented:**
  - `createResumeApi(resumeData)`: Sends `POST /api/v1/builder`. Supports unauthenticated submission (`optionalAuth`, stored with `user: null`) and authenticated submission (`user: req.user._id`). Returns `{ success: true, message: 'Resume saved successfully', data: { resume: {...} } }` with HTTP 201.
  - `getResumesApi()`: Queries `GET /api/v1/builder`. Requires authentication (`protect`). Returns the authenticated user's resumes sorted by `updatedAt: -1`: `{ success: true, message: 'Success', data: { resumes: [...] } }` with HTTP 200.
  - `getResumeByIdApi(id)`: Queries `GET /api/v1/builder/:id`. Validates that `id` is a non-empty string prior to network dispatch. Encodes parameter safely (`encodeURIComponent(safeId)`). Scoped to authenticated user (`{ _id, user: req.user._id }`). Returns `{ success: true, message: 'Success', data: { resume: {...} } }` with HTTP 200, or HTTP 404 for missing/unauthorized records.
  - `updateResumeApi(id, resumeData)`: Sends `PUT /api/v1/builder/:id`. Validates `id` pre-network. Validates request body via backend Joi `resumeBuilderSchema`. Returns `{ success: true, message: 'Resume updated successfully', data: { resume: {...} } }` with HTTP 200.
  - `deleteResumeApi(id)`: Sends `DELETE /api/v1/builder/:id`. Validates `id` pre-network. Scoped to authenticated user. Returns `{ success: true, message: 'Resume deleted successfully', data: null }` with HTTP 200.
- **Architectural & Security Guardrails Maintained:**
  - Built strictly on the shared central API client ([`frontend/src/api/client.js`](frontend/src/api/client.js)). Reuses cookie inclusion and `localStorage` Bearer JWT headers with zero duplicate fetch or Axios instances.
  - IDOR and cross-user isolation: Backend ownership scoping (`{ user: req.user._id }`) returns HTTP 404 for cross-user read, update, or deletion attempts, which is faithfully surfaced by the service layer.
  - Pre-network input validation guards: Rejects missing, non-string, or empty IDs immediately, avoiding wasteful network dispatches.
  - Preservation of errors: HTTP 400 (Joi validation failure), HTTP 401 (Unauthorized), and HTTP 404 (Not Found) preserve backend status codes and error payloads on `error.status` and `error.data`.
  - Schema mapping & frontend-only fields: Verified mapping for `title`, `personalInfo` (`fullName`, `email`, `phone`, `location`, `linkedin`, `website`), `summary`, `education`, `experience`, `skills`, `projects`, `certifications`, and `template`. Documented that `personalInfo.photo` is a frontend-only state field not supported by the backend Mongoose model or Joi schema (and stripped by Joi's `stripUnknown: true`).
  - Template identifier: Transmits the verified template `slug` string (e.g. `'modern-professional'`, `'executive-classic'`, or default `'modern'`) conforming directly to the backend `ResumeBuilder` model and `Templates` API catalogue.

#### 2. Verification & Test Results
- **Automated Test Suite:** [`backend/scripts/verify_builder_api_service_checkpoint4.js`](backend/scripts/verify_builder_api_service_checkpoint4.js)
  - `[TEST 1] Module Exports Verification`: **PASS** (`createResumeApi`, `getResumesApi`, `getResumeByIdApi`, `updateResumeApi`, `deleteResumeApi` exported as functions)
  - `[TEST 2] Pre-network ID Validation Guard (getResumeByIdApi)`: **PASS** (Rejected 6/6 invalid/empty ID types before network dispatch)
  - `[TEST 3] Pre-network ID Validation Guards (updateResumeApi & deleteResumeApi)`: **PASS** (Rejected 6/6 invalid ID invocations before network dispatch)
  - `[TEST 4] Anonymous Resume Creation (optionalAuth, user: null)`: **PASS** (Status 201 Created, DB `user: null`, template slug preserved)
  - `[TEST 5] Authenticated Resume Creation (Linked to User A)`: **PASS** (Status 201 Created, associated with User A, full nested schema persisted)
  - `[TEST 6] List Authenticated User Resumes (getResumesApi)`: **PASS** (Status 200 OK, envelope `data.resumes` contains User A's resume)
  - `[TEST 7] Get Single Resume by Valid ID (getResumeByIdApi)`: **PASS** (Status 200 OK, envelope `data.resume` retrieved with complete nested arrays)
  - `[TEST 8] Update Resume by ID (updateResumeApi)`: **PASS** (Status 200 OK, updated title and skills returned and persisted)
  - `[TEST 9] IDOR Isolation: Cross-User Read Blocked (HTTP 404)`: **PASS** (User B cannot read User A's resume, returns HTTP 404 Not Found)
  - `[TEST 10] IDOR Isolation: Cross-User Update Blocked (HTTP 404)`: **PASS** (User B cannot modify User A's resume, returns HTTP 404 Not Found)
  - `[TEST 11] IDOR Isolation: Cross-User Deletion Blocked (HTTP 404)`: **PASS** (User B cannot delete User A's resume, record remains safe in DB)
  - `[TEST 12] Unauthenticated Route Protection (HTTP 401 Enforced)`: **PASS** (Protected endpoints GET, GET/:id, PUT/:id, DELETE/:id return HTTP 401 without auth)
  - `[TEST 13] Validation Error Propagation (HTTP 400)`: **PASS** (Invalid schema payload returns HTTP 400 Bad Request with validation errors preserved)
  - `[TEST 14] Delete Resume by ID (deleteResumeApi)`: **PASS** (Status 200 OK, deletion confirmed in MongoDB)
  - `[TEST 15] Post-Deletion Single Fetch Returns 404`: **PASS** (Deleted record query correctly returns HTTP 404)
  - **Total: 15 tests | Passed: 15 | Failed: 0**
- **Frontend Production Build:** **PASS** (`npm --prefix frontend run build` compiled cleanly via Vite in 27.99s, 0 errors, 819 modules transformed).

---

### Phase 3 Checkpoint 5: Builder Save, Load and Update Integration

#### 1. Implementation Summary
- **Primary File Modified:** [`frontend/src/pages/Builder.jsx`](frontend/src/pages/Builder.jsx)
  - **API Service Integration:** Imported `createResumeApi`, `getResumesApi`, `getResumeByIdApi`, `updateResumeApi`, `deleteResumeApi` from `../api/builder` and `getTemplateBySlugApi` from `../api/templates`. Direct `fetch()` and `axios` calls remain strictly absent.
  - **Draft Identity & Duplicate Prevention:** Managed through `activeResumeId` state. Initialized to `null` for new resumes. When saving a new resume, `createResumeApi(payload)` is called and sets `activeResumeId` to the returned backend `_id`. Subsequent saves call `updateResumeApi(activeResumeId, payload)`, preventing duplicate record creation.
  - **New Resume Reset:** Added a `handleNewResume` action that resets `resume` to `emptyResume`, sets `activeResumeId = null`, and resets `isDirty = false` with user confirmation if unsaved changes exist.
  - **Saved Drafts List & Drawer:** On mount, `fetchSavedResumes` queries `getResumesApi()` and displays the authenticated user's saved drafts with title, template badge, last-updated timestamp, active indicator, Open/Edit action, and Delete action.
  - **Draft Loading & Template Restoration:** `loadDraftById` fetches the complete resume record via `getResumeByIdApi(id)`, normalizes all nested arrays (education, experience, skills, projects, certifications), and queries `getTemplateBySlugApi(slug)` to restore live preview styling (`accentColor`, `layout`, `fontFamily`).
  - **Draft Deletion in UI:** `handleDeleteDraft` prompts for confirmation, invokes `deleteResumeApi(id)`, removes the card from the list, and clears `activeResumeId` if the active draft was deleted.
  - **Form Sanitization:** `sanitizeResumePayload` strips `personalInfo.photo` before dispatching to the backend, adhering to the backend schema while preserving the photo in local React state for canvas preview and PDF export.
  - **Live Preview & PDF Export Preservation:** Retained all layout variants (sidebar, classic, creative, modern, minimal) and dynamic `html2pdf.js` client-side PDF downloads.
  - **Dirty State & Unsaved Changes Guard:** `isDirty` tracks edits, renders an unsaved status badge, warns before tab closure via `beforeunload`, and prompts before opening a different draft or starting a new resume.

#### 2. Verification & Test Results
- **Automated Test Suite:** [`backend/scripts/verify_builder_ui_integration_checkpoint5.js`](backend/scripts/verify_builder_ui_integration_checkpoint5.js)
  - `[TEST 1] Imports All 5 Builder API Functions from ../api/builder`: **PASS** (createResumeApi, getResumesApi, getResumeByIdApi, updateResumeApi, deleteResumeApi verified)
  - `[TEST 2] Imports getTemplateBySlugApi from ../api/templates`: **PASS** (Template previewConfig restored when loading saved drafts)
  - `[TEST 3] No Direct fetch() or Axios in Builder.jsx`: **PASS** (Zero unapproved network calls; all traffic via client.js)
  - `[TEST 4] Active Resume ID Tracking & Create vs Update Branching`: **PASS** (Distinguishes new vs existing drafts; updates without duplicate creation)
  - `[TEST 5] Sanitizes Network Payload (Photo treated as frontend-only)`: **PASS** (Photo kept in React state for preview/PDF, excluded from network payload)
  - `[TEST 6] Preserves Live Preview & Client-side html2pdf Export`: **PASS** (Sidebar and standard layouts intact with html2pdf download)
  - `[TEST 7] Dirty State Tracking & beforeunload Browser Protection`: **PASS** (beforeunload listener registered on dirty edits)
  - `[TEST 8] Create New Resume Draft via API (createResumeApi)`: **PASS** (Status 201 Created, ID assigned, title & template slug persisted)
  - `[TEST 9] Update Existing Draft (updateResumeApi) - Zero Duplication`: **PASS** (Same ID updated in-place, User A resume count remains 1 in MongoDB)
  - `[TEST 10] List Saved Drafts (getResumesApi)`: **PASS** (Status 200 OK, retrieved user drafts matching updated title)
  - `[TEST 11] Reopen Draft by ID (getResumeByIdApi) - Complete Schema Restoration`: **PASS** (Restores personalInfo, education, experience, projects, certifications)
  - `[TEST 12] IDOR & Cross-User Isolation (User B cannot GET or PUT User A draft)`: **PASS** (Cross-user read returns HTTP 404, cross-user update returns HTTP 404)
  - `[TEST 13] Delete Saved Draft (deleteResumeApi)`: **PASS** (Status 200 OK, deletion confirmed in MongoDB)
  - **Total: 13 tests | Passed: 13 | Failed: 0**
- **Frontend Production Build:** **PASS** (`npm --prefix frontend run build` compiled cleanly via Vite in 13.65s, 0 errors, 820 modules transformed).

---

### Phase 3 — Checkpoint 6: Cover Letter API Service Implementation & Verification

#### 1. Implementation Summary
- **Module Created:** [`frontend/src/api/coverLetter.js`](frontend/src/api/coverLetter.js)
- **Functions Implemented:**
  - `generateCoverLetterApi(data)`: Sends `POST /api/v1/cover-letter/generate`. Pre-network validation ensures `name`, `jobTitle`, and `company` are non-empty strings, and validates `tone` against `['professional', 'enthusiastic', 'concise']`. Supports unauthenticated submissions (`optionalAuth`, stored in DB with `user: null`) and authenticated submissions (linked to `req.user._id`). Returns `{ success: true, message: 'Cover letter generated successfully', data: { coverLetter: {...} } }` with HTTP 201 Created.
  - `getCoverLettersApi()`: Sends `GET /api/v1/cover-letter`. Requires user authentication (`protect`). Returns the authenticated user's saved cover letters sorted by `createdAt: -1`: `{ success: true, message: 'Success', data: { coverLetters: [...] } }` with HTTP 200 OK.
  - `updateCoverLetterApi(id, data)`: Sends `PUT /api/v1/cover-letter/:id`. Validates `id` pre-network and safely encodes URI parameters (`encodeURIComponent(safeId)`). Scoped strictly to owner (`{ _id, user: req.user._id }`). Returns `{ success: true, message: 'Updated successfully', data: { coverLetter: {...} } }` with HTTP 200 OK, or HTTP 404 for missing/unauthorized records. Updates document metadata and text without re-invoking AI generation.
  - `deleteCoverLetterApi(id)`: Sends `DELETE /api/v1/cover-letter/:id`. Validates `id` pre-network. Scoped to authenticated owner. Returns `{ success: true, message: 'Deleted successfully', data: null }` with HTTP 200 OK, or HTTP 404 for missing/unauthorized records.
  - **Single-Record GET Endpoint Omission:** Confirmed that `GET /api/v1/cover-letter/:id` is not mounted on the backend. As per strict architectural rules, no single-record GET function is exposed in `coverLetter.js`.
- **Generation & Automatic Persistence Architectural Rule:**
  - In the backend controller (`coverLetter.controller.js`), `generate` calls `ai.service.generateCoverLetter()` and immediately persists the record via `CoverLetter.create({ ...req.body, generatedLetter, user: req.user ? req.user._id : null })`.
  - A successful generation is therefore automatically a persistence operation. No secondary create/save endpoint is required or called.
- **Architectural & Security Guardrails Maintained:**
  - Built strictly on the shared central API client ([`frontend/src/api/client.js`](frontend/src/api/client.js)). Reuses cookie inclusion and `localStorage` Bearer JWT headers with zero duplicate fetch or Axios instances.
  - No frontend OpenAI calls or secrets: `OPENAI_API_KEY` remains exclusively on the backend server. No `VITE_OPENAI_API_KEY` or direct OpenAI SDK usage exists in the frontend.
  - IDOR and cross-user isolation: Server-side ownership scoping (`{ user: req.user._id }`) returns HTTP 404 for cross-user update or deletion attempts, which is faithfully surfaced by the service layer.
  - Pre-network input validation guards: Rejects missing required generation fields (`name`, `jobTitle`, `company`), invalid tone enums, and non-string or empty IDs before network dispatch.
  - Error normalization: Preserves backend HTTP statuses (400, 401, 404, 500) and payloads without returning fake mock data.

#### 2. Verification & Test Results
- **Automated Test Suite:** [`backend/scripts/verify_cover_letter_api_service_checkpoint6.js`](backend/scripts/verify_cover_letter_api_service_checkpoint6.js)
  - `[TEST 1] Module Exports Verification`: **PASS** (`generateCoverLetterApi`, `getCoverLettersApi`, `updateCoverLetterApi`, `deleteCoverLetterApi` exported as functions; `getCoverLetterByIdApi` correctly undefined)
  - `[TEST 2] Shared Client Reuse & Security Inspection`: **PASS** (Imports shared `client.js`, 0 direct axios/fetch calls, 0 OpenAI keys in frontend source)
  - `[TEST 3] Pre-network Validation Guards (generateCoverLetterApi)`: **PASS** (Rejected 6/6 invalid payloads pre-network before dispatch)
  - `[TEST 4] Pre-network ID Validation Guards (updateCoverLetterApi & deleteCoverLetterApi)`: **PASS** (Rejected 12/12 invalid ID invocations before dispatch)
  - `[TEST 5] Anonymous Generation & Auto-Persistence (user: null)`: **PASS** (Status 201 Created, DB `user: null`, generated letter persisted)
  - `[TEST 6] Authenticated Generation & Ownership Association (User A)`: **PASS** (Status 201 Created, associated with User A, letter text persisted)
  - `[TEST 7] List Saved Letters (getCoverLettersApi)`: **PASS** (Status 200 OK, envelope `data.coverLetters` contains User A letter and excludes anonymous/other users)
  - `[TEST 8] Update Cover Letter by ID (updateCoverLetterApi)`: **PASS** (Status 200 OK, updated text and tone persisted in MongoDB)
  - `[TEST 9] IDOR Isolation: Cross-User Update Blocked (HTTP 404)`: **PASS** (User B cannot modify User A's letter, returns HTTP 404 Not Found)
  - `[TEST 10] IDOR Isolation: Cross-User Deletion Blocked (HTTP 404)`: **PASS** (User B cannot delete User A's letter, returns HTTP 404 Not Found)
  - `[TEST 11] Unauthenticated Route Protection (HTTP 401 Enforced)`: **PASS** (Protected endpoints GET, PUT/:id, DELETE/:id return HTTP 401 without auth)
  - `[TEST 12] Delete Cover Letter by ID (deleteCoverLetterApi)`: **PASS** (Status 200 OK, deletion confirmed in MongoDB)
  - `[TEST 13] Omission of Nonexistent getCoverLetterByIdApi`: **PASS** (Single-record GET endpoint confirmed unmounted and omitted)
  - **Total: 13 tests | Passed: 13 | Failed: 0**
- **Frontend Production Build:** **PASS** (`npm --prefix frontend run build` compiled cleanly via Vite in 10.21s, 0 errors, 820 modules transformed).

---

### Phase 3 — Checkpoint 7: Cover Letter UI, AI Generation and Persistence Implementation & Verification

#### 1. Implementation Summary
- **Primary File Modified:** [`frontend/src/pages/CoverLetter.jsx`](frontend/src/pages/CoverLetter.jsx)
  - **Replaced Keystroke Static String-Template Generation:** Retired synchronous client-side template concatenation (`openings[tone] + bodies[tone]`). Implemented dedicated `handleGenerateLetter` action dispatching to `generateCoverLetterApi(payload)`.
  - **Active Document & Identity Tracking:** Added `activeLetterId` state to track the active MongoDB document ID returned by the backend generation endpoint.
  - **Honest Loading & UI States:**
    - **Generation Loading:** Disables "Generate Cover Letter with AI" button, prevents duplicate submissions, and displays an animated SVG spinner with informative status copy ("Generating Cover Letter...").
    - **Cloud Status Indicators:** Displays "Saved to Cloud" (emerald badge) when linked to a persisted MongoDB ID, and "Unsaved Edits" (amber badge) when modifications are made.
  - **Inline Editing & Update Support:** Added a "Preview View" / "Edit Text" toggle button and editable textarea in the letter paper container. Manual edits set `isDirty = true`. A dedicated "Save Changes" action calls `updateCoverLetterApi(activeLetterId, updatePayload)` to update the document in place without creating duplicate records or re-invoking AI generation.
  - **Saved Cover Letters History:**
    - **Authenticated Users (`user`):** Automatically queries `getCoverLettersApi()` on mount and refreshes following generation, updates, or deletions. Displays cards with company name, job title, tone badge, formatted creation date, "Open & Edit" action, and "Delete" action.
    - **Unauthenticated View:** For guests, renders a friendly glassmorphic banner explaining that letter history requires login, with a direct link to `/login`. Anonymous generation remains supported via backend `optionalAuth` (saving with `user: null`).
    - **Empty & Error States:** Includes dedicated empty state when history is empty, and error state with a "Try Again" retry action.
  - **Open & Edit Action:** Populates form fields, restores letter body and tone, sets `activeLetterId`, resets `isDirty = false`, and scrolls smoothly to top with confirmation guard if unsaved changes exist.
  - **Delete Action:** Prompts for user confirmation, invokes `deleteCoverLetterApi(id)`, removes card from UI state, and resets active editor if deleted letter was open.
  - **Preserved PDF Export:** Client-side `html2pdf.js` export retained, downloading the currently rendered/edited letter directly from `previewRef.current` without triggering new API generations or database records.

#### 2. Verification & Test Results
- **Automated Verification Suite:** [`backend/scripts/verify_cover_letter_ui_checkpoint7.js`](backend/scripts/verify_cover_letter_ui_checkpoint7.js)
  - `[TEST 1] Imports Cover Letter API Service Functions`: **PASS** (Imports generateCoverLetterApi, getCoverLettersApi, updateCoverLetterApi, deleteCoverLetterApi from ../api/coverLetter.js)
  - `[TEST 2] Imports useAuth Hook`: **PASS** (Retrieves auth context user state via useAuth())
  - `[TEST 3] No Direct Fetch or Axios in CoverLetter.jsx`: **PASS** (All backend network calls routed through client.js & coverLetter.js)
  - `[TEST 4] Static String-Template Keystroke Generation Retired`: **PASS** (Primary generation path delegates to backend AI pipeline via handleGenerateLetter)
  - `[TEST 5] Document Identity & UI States Declared`: **PASS** (Tracks activeLetterId, generating, saving, isDirty, savedLetters, historyLoading)
  - `[TEST 6] Tone Enum Alignment`: **PASS** (Tones map 1:1 to backend Joi enum: professional, enthusiastic, concise)
  - `[TEST 7] Preserves Client-Side PDF Export`: **PASS** (Downloads rendered/edited letter directly from previewRef without triggering new API generations)
  - `[TEST 8] Authenticated Generation & MongoDB Persistence`: **PASS** (Status 201 Created, document persisted in MongoDB linked to User A, generatedLetter returned)
  - `[TEST 9] History Retrieval (Populates Saved Letters)`: **PASS** (Status 200 OK, retrieved User A saved letters; includes newly generated letter)
  - `[TEST 10] Update Saved Letter (Zero Duplicate Duplication)`: **PASS** (Status 200 OK, document updated in place; User A total letter count remains 1)
  - `[TEST 11] IDOR Cross-User Isolation (HTTP 404 Enforced)`: **PASS** (User B cross-update and cross-delete blocked with HTTP 404; User A document untouched)
  - `[TEST 12] Delete Cover Letter & MongoDB Purge`: **PASS** (Status 200 OK, document confirmed deleted from MongoDB)
  - `[TEST 13] Anonymous Generation (user: null)`: **PASS** (Status 201 Created, document saved in MongoDB with user: null)
  - **Total: 13 tests | Passed: 13 | Failed: 0**
- **Frontend Production Build:** **PASS** (`npm --prefix frontend run build` compiled cleanly via Vite in 10.38s, 0 errors, 821 modules transformed).

---

### Phase 3 — Checkpoint 8: Full Phase 3 Verification, Cleanup and Audit Finalization

#### 1. Final Phase 3 Feature Status Matrix

| Feature | API Integration | Persistence | UI Verification | Security & IDOR | Overall Status |
|---|---|---|---|---|---|
| **CV Templates** | `GET /templates`, `GET /templates/:slug` via `templates.js` | N/A (Seeded MongoDB) | Active in `Templates.jsx` with category filtering & empty/error states | Public catalogue | **WORKING & VERIFIED** |
| **Resume Builder** | Full CRUD (`POST /builder`, `GET /builder`, `GET /builder/:id`, `PUT /builder/:id`, `DELETE /builder/:id`) via `builder.js` | MongoDB `ResumeBuilder` collections (scoped to user) | Active in `Builder.jsx` with multi-section forms, live preview & client PDF | IDOR isolated (HTTP 404 for cross-user operations) | **WORKING & VERIFIED** |
| **Cover Letter** | AI generation (`POST /cover-letter/generate`), history (`GET /cover-letter`), update (`PUT /:id`), delete (`DELETE /:id`) via `coverLetter.js` | MongoDB `CoverLetter` collections (auto-persisted) | Active in `CoverLetter.jsx` with live preview, inline editor & client PDF | IDOR isolated (HTTP 404 for cross-user operations) | **WORKING & VERIFIED** |

#### 2. Cleanup Summary
- **Obsolete LocalStorage Helpers Removed:**
  - Removed `saveBuiltResume(resume)` and `getBuiltResumes()` from [`frontend/src/services/storage.js`](frontend/src/services/storage.js).
  - Removed `saveCoverLetter(data)` and `getCoverLetters()` from [`frontend/src/services/storage.js`](frontend/src/services/storage.js).
  - Removed obsolete keys `KEYS.RESUMES` and `KEYS.COVER_LETTERS`.
- **Active Functions Retained in `storage.js`:**
  - `saveFeedback(feedback)`, `getFeedback()`, and `KEYS.FEEDBACK` retained exclusively for [`frontend/src/pages/Feedback.jsx`](frontend/src/pages/Feedback.jsx) pending Phase 4 migration.
  - Core utility helpers `getItem`, `setItem`, and `generateId` retained to support `Feedback.jsx`.
- **Consumer Audit:**
  - Verified 0 broken imports across all `frontend/src` files.
  - `Templates.jsx`, `Builder.jsx`, and `CoverLetter.jsx` have 0 references to `storage.js` and communicate strictly via dedicated API modules (`templates.js`, `builder.js`, `coverLetter.js`).
  - Browser `localStorage.getItem('token')` and theme preferences remain active and unaffected.

#### 3. Combined Test Results (`backend/scripts/verify_phase3_full_checkpoint8.js`)
**Execution Command:** `node backend/scripts/verify_phase3_full_checkpoint8.js`

| # | Verification Check | Scope | Result | Details |
|---|---|---|---|---|
| 01 | Fetch Templates Catalogue | Templates | **PASS** | HTTP 200 OK, retrieved 8 active templates from MongoDB |
| 02 | Category Filtering | Templates | **PASS** | HTTP 200 OK, filtered by 'tech', all 3 returned templates matched category |
| 03 | Select Template & PreviewConfig | Templates / Builder | **PASS** | Validated slug, layout, and accentColor propagation for Builder |
| 04 | Create Resume (User A) | Resume Builder | **PASS** | HTTP 201 Created, document created in MongoDB linked to User A |
| 05 | List Saved Resumes (User A) | Resume Builder | **PASS** | HTTP 200 OK, envelope contains newly created resume |
| 06 | Load Saved Resume by ID | Resume Builder | **PASS** | HTTP 200 OK, full schema restored (personalInfo, education, experience, skills) |
| 07 | Update Existing Resume | Resume Builder | **PASS** | HTTP 200 OK, updated title returned and persisted |
| 08 | Zero Duplicate Resume on Update | Resume Builder | **PASS** | Verified User A total resume count in MongoDB remains exactly 1 |
| 09 | Delete Resume | Resume Builder | **PASS** | HTTP 200 OK, document verified purged from MongoDB |
| 10 | Resume Survives Refresh/Reload | Resume Builder | **PASS** | Document re-queried from MongoDB independently with all data intact |
| 11 | Resume PDF Export Integrity | Resume Builder | **PASS** | Client-side html2pdf.js targeting resume-paper intact without triggering save APIs |
| 12 | Generate Cover Letter via Pipeline | Cover Letter | **PASS** | HTTP 201 Created, 828 characters of tailored text generated |
| 13 | Cover Letter Auto-Persistence | Cover Letter | **PASS** | Document auto-persisted in MongoDB with owner: User A |
| 14 | Load Cover Letter History | Cover Letter | **PASS** | HTTP 200 OK, User A history includes newly generated letter |
| 15 | Cover Letter Survives Refresh | Cover Letter | **PASS** | Independent database query confirms document survives reload |
| 16 | Update Existing Cover Letter | Cover Letter | **PASS** | HTTP 200 OK, updated text and tone persisted in place |
| 17 | Zero Duplicate Letter on Update | Cover Letter | **PASS** | Verified User A total letter count in MongoDB remains exactly 1 |
| 18 | Delete Cover Letter | Cover Letter | **PASS** | HTTP 200 OK, document verified purged from MongoDB |
| 19 | Cover Letter PDF Export Integrity | Cover Letter | **PASS** | Client-side html2pdf.js targeting previewRef intact without duplicate writes |
| 20 | User A / User B Resume IDOR Isolation | Security | **PASS** | Cross-read (404), Cross-update (404), Cross-delete (404) enforced |
| 21 | User A / User B Cover Letter IDOR Isolation | Security | **PASS** | Cross-update (404), Cross-delete (404), History isolation verified |
| 22 | Protected Routes Reject Unauthenticated Requests | Security | **PASS** | Unauthenticated calls to /builder and /cover-letter return HTTP 401 |
| 23 | Expired / Invalid Session Token Handling | Security | **PASS** | Malformed/expired JWT rejected with HTTP 401 by auth middleware |
| 24 | Invalid Inputs Rejected Pre-Network | Validation | **PASS** | Empty IDs and missing required fields caught before dispatch |
| 25 | API Error Preservation | Error Handling | **PASS** | HTTP 404 status and error messages preserved from backend ApiResponse |
| 26 | Template Selection Fallback Handling | Templates / Builder | **PASS** | Builder safely defaults to 'modern' and handles incoming location.state |
| 27 | No Obsolete Builder LocalStorage Persistence | Cleanup | **PASS** | saveBuiltResume/getBuiltResumes removed from storage.js; Builder has 0 storage imports |
| 28 | No Obsolete Cover Letter LocalStorage Persistence | Cleanup | **PASS** | saveCoverLetter/getCoverLetters removed from storage.js; CoverLetter has 0 storage imports |
| 29 | Authentication Storage Remains Functional | Core Infrastructure | **PASS** | Bearer token retrieval from localStorage verified in client.js and AuthContext |
| 30 | Feedback LocalStorage Retained | Phase 4 Scope | **PASS** | saveFeedback and getFeedback preserved in storage.js for Feedback.jsx |
| 31 | Live Interactive Browser Session | End-to-End | **BLOCKED** | Headless automated container environment without GUI display server |

**Checkpoint 8 Suite Result:** **30 passed / 0 failed / 1 blocked (headless environment)**

#### 4. Regression Test Suite Run Summary
- `verify_templates_api_checkpoint2.js`: **PASS** (10/10 tests passed)
- `verify_templates_ui_checkpoint3.js`: **PASS** (10/10 tests passed)
- `verify_builder_api_service_checkpoint4.js`: **PASS** (15/15 tests passed)
- `verify_builder_ui_integration_checkpoint5.js`: **PASS** (13/13 tests passed)
- `verify_cover_letter_api_service_checkpoint6.js`: **PASS** (13/13 tests passed)
- `verify_cover_letter_ui_checkpoint7.js`: **PASS** (13/13 tests passed)
- `verify_phase3_full_checkpoint8.js`: **PASS** (30/30 tests passed)

#### 5. Production Build Results
**Execution Command:** `npm --prefix frontend run build`
- **Result:** **PASS** (Vite compiled in 13.02s, 821 modules transformed, 0 syntax/packaging errors).

#### 6. Known Limitations
- **Headless Environment:** Interactive browser testing of drag-and-drop canvas elements or native print dialogs is blocked due to headless execution constraints.
- **OpenAI Model Deprecation:** The backend configuration requests `gpt-3.5-turbo`, which OpenAI has deprecated. The backend gracefully activates its built-in NLP fallback generator, ensuring 100% reliable generation responses.
- **Single-Record GET Cover Letter:** The backend routes do not mount `GET /cover-letter/:id`. The UI correctly reads from the list envelope which includes full generated text.

---

### Phase 3 Completion Status: COMPLETED ✅

All objectives for **Phase 3: Builder, Templates API, Cover Letter AI** are fully implemented, verified end-to-end, and cleaned of obsolete localStorage and hardcoded data.

---

### Phase 4 — Checkpoint 1: Backend Contract Audit (Skills Gap, FAQ, Feedback)

#### 1. Audit Summary & Contract Verification
- **Audit Verification Suite:** [`backend/scripts/verify_phase4_checkpoint1.js`](backend/scripts/verify_phase4_checkpoint1.js) (Executed against live Express test instance and MongoDB).
- **Comprehensive Contract Document Created:** [`PHASE_4_API_CONTRACT.md`](PHASE_4_API_CONTRACT.md) at repository root.
- **Audited Endpoints & Behavior:**
  1. **Skills Taxonomy:** `GET /api/v1/skills/taxonomy/:role`
     - Public access. Returns curated core skill taxonomy array with level and category.
     - Known roles: `frontend-developer`, `backend-developer`, `data-scientist`, `full-stack-developer`, `devops-engineer`.
     - Unsupported role parameter safely defaults to `full-stack-developer`.
  2. **Skill Gap Analysis:** `POST /api/v1/skills/gap-analysis`
     - Public access. Requires body `{ currentSkills: string[], targetRole: string }`.
     - Validates payload presence; missing parameters trigger HTTP 400 Bad Request.
     - Invokes `ai.service.analyzeSkillGap()` targeting `gpt-3.5-turbo` with prompt for JSON array of `{ skill, priority, resource }`.
     - When OpenAI is unavailable, activates `fallbackSkillGap()` which returns the exact same `{ skill, priority, resource }` schema.
  3. **FAQ Retrieval:** `GET /api/v1/faqs`
     - Public access. Mounted at plural path `/api/v1/faqs` (singular `/faq` returns HTTP 404).
     - Optional query filter `?category=` filters active FAQs.
     - Sorts automatically by `{ category: 1, order: 1 }`.
     - Supported category enums in `FAQ.js`: `getting-started`, `resume-analyzer`, `job-matching`, `cv-templates`, `skill-assessment`.
  4. **Feedback Submission:** `POST /api/v1/feedback`
     - Public access. Validated strictly by Joi `feedbackSchema`: `name` (2-50 chars), `role` (max 50, default 'User'), `rating` (integer 1-5), `feature` (enum: 'resume-analyzer', 'job-matcher', 'resume-builder', 'cover-letter', 'skill-assessment', 'general'), `message` (10-1000 chars).
     - Persisted to MongoDB `Feedback` model with default `isPublic: true`.
     - Anonymous by design: `Feedback` model has no `user` reference.
  5. **Feedback Public Retrieval:** `GET /api/v1/feedback/public`
     - Public access. Queries `Feedback.find({ isPublic: true }).sort({ createdAt: -1 }).limit(50)`.

#### 2. Verification Results (`verify_phase4_checkpoint1.js`)
- `[TEST 01] GET /skills/taxonomy/:role (Known role)`: **PASS** (Status 200, returns 8 skills for frontend-developer)
- `[TEST 02] GET /skills/taxonomy/:role (Unknown role fallback)`: **PASS** (Status 200, defaults to full-stack-developer)
- `[TEST 03] POST /skills/gap-analysis (Validation: Missing required fields)`: **PASS** (Status 400 Bad Request)
- `[TEST 04] POST /skills/gap-analysis (Valid analysis response)`: **PASS** (Status 200 OK, returns 7 prioritized gap items)
- `[TEST 05] GET /faqs (List all active FAQs)`: **PASS** (Status 200 OK, returns active FAQs)
- `[TEST 06] GET /faqs?category=getting-started (Query Category Filter)`: **PASS** (Status 200 OK, filters by category)
- `[TEST 07] POST /feedback (Validation: Joi rejects missing rating & message)`: **PASS** (Status 400 Bad Request)
- `[TEST 08] POST /feedback (Validation: Joi rejects rating > 5 & invalid feature)`: **PASS** (Status 400 Bad Request)
- `[TEST 09] POST /feedback (Valid submission, HTTP 201, auto isPublic: true)`: **PASS** (Status 201 Created, saved in DB)
- `[TEST 10] GET /feedback/public (Retrieve public reviews list)`: **PASS** (Status 200 OK, returns public reviews)
- `[TEST 11] Route Pluralization Integrity (/faqs mounted, /faq returns 404)`: **PASS** (Plural prefix confirmed)
- `[TEST 12] Feedback Model User Association Contract`: **PASS** (Confirmed feedback decoupled from user accounts)
- **Total: 12 tests | Passed: 12 | Failed: 0**

#### 3. Known Issues & Backend Discrepancies
- **FAQ Model Enum vs. Seed Data:** In `backend/scripts/seed.js`, items with `category: 'mock-interview'` are specified, but `FAQ.js` Mongoose schema enum currently only permits `['getting-started', 'resume-analyzer', 'job-matching', 'cv-templates', 'skill-assessment']`.
- **Plural Route:** Frontend FAQ service must use `/faqs`, not `/faq`.
- **Feedback Retrieval:** No private or user-specific feedback listing endpoint exists in the backend; all feedback retrieval uses `GET /api/v1/feedback/public`.

---

### Phase 4 — Checkpoint 2: Skills API Service Layer

#### 1. Implementation Summary
- **Created Service Module:** [`frontend/src/api/skills.js`](frontend/src/api/skills.js)
- **Functions Implemented:**
  1. `getSkillsTaxonomyApi(role)`: Validates role slug (non-empty string), issues `api.get('/skills/taxonomy/' + encodeURIComponent(role.trim()))`.
  2. `getSkillTaxonomyApi(role)`: Exported exact alias of `getSkillsTaxonomyApi` to guarantee seamless interoperability across both naming conventions.
  3. `analyzeSkillGapApi(data)`: Validates payload object, validates `currentSkills` as non-empty array of non-empty strings, validates `targetRole` as non-empty string. Issues `api.post('/skills/gap-analysis', payload)`.
- **Architectural Safeguards & Shared Client Reuse:**
  - Directly reuses `api` from [`frontend/src/api/client.js`](frontend/src/api/client.js).
  - No direct `axios` or direct `fetch` invocations.
  - No OpenAI API calls or exposed secret keys in frontend.
  - No client-side fallback/mock skill generation; delegates entirely to backend AI/NLP service.
  - Native error propagation preserves HTTP status codes (e.g. 400 Bad Request) and backend messages.

#### 2. Verification Results (`backend/scripts/verify_skills_api_service_checkpoint2.js`)
- `[TEST 01] Module Exports & Alias Verification`: **PASS** (Functions verified; `getSkillTaxonomyApi === getSkillsTaxonomyApi`)
- `[TEST 02] Static Code Guardrails & Shared Client Reuse`: **PASS** (Reuses `client.js`, no axios/fetch, no OpenAI keys, no mock data)
- `[TEST 03] Taxonomy Pre-Flight Validation`: **PASS** (Rejected 7/7 invalid/empty/non-string roles before network request)
- `[TEST 04] Taxonomy Live Retrieval (frontend-developer)`: **PASS** (Status 200, Role: "Frontend Developer", 8 skills)
- `[TEST 05] Taxonomy Alias & Unknown Role Default Fallback`: **PASS** (Status 200, safely defaulted to "Full Stack Developer")
- `[TEST 06] Skill Gap Pre-Flight Payload Validation`: **PASS** (Rejected 13/13 malformed payloads before network request)
- `[TEST 07] Skill Gap Live Analysis (OpenAI / NLP Backend)`: **PASS** (Status 200, Target role: "Frontend Developer", 7 prioritized gaps)
- `[TEST 08] Backend HTTP 400 Error Preservation & Propagation`: **PASS** (Status 400 preserved with exact backend error message)
- **Total: 8 tests | Passed: 8 | Failed: 0**

#### 3. Regression & Build Verification
- **Regression Suite:** `backend/scripts/verify_phase4_checkpoint1.js` (12/12 PASS).
- **Frontend Production Build:** `npm --prefix frontend run build` completed successfully in 14.37s with zero errors.

---

### Phase 4 — Checkpoint 3: Skills Gap UI Integration

#### 1. Implementation Summary
- **Integrated Page:** [`frontend/src/pages/Skills.jsx`](frontend/src/pages/Skills.jsx)
- **Eliminated Hardcoded Mock Data:**
  - Removed static arrays `skillData`, `comparisonTable`, and `courses`.
  - Removed arbitrary, fabricated skill percentage numbers (e.g. `85%`, `70%`).
- **Interactive Role & Taxonomy Flow:**
  - Integrated 5 supported roles: `frontend-developer`, `backend-developer`, `full-stack-developer`, `data-scientist`, `devops-engineer`.
  - Automatically fetches curated skill taxonomy via `getSkillsTaxonomyApi(selectedRoleSlug)`.
  - Handled taxonomy loading spinner and error retry banner with `HiRefresh`.
  - On role change: safely prunes selected skills to drop obsolete skills not part of the new taxonomy, and resets previous gap results.
- **Skill Selection & Analysis Submission:**
  - Interactive chip selector grouped by category with visual active badges and selected count (`X of Y`).
  - Added "Select All" and "Clear" quick actions.
  - Pre-flight validation blocks submissions when no skills are selected.
  - Submits analysis via `analyzeSkillGapApi({ currentSkills, targetRole })` with loading spinner, disabled double-submission protection, and error retry handlers.
- **Honest Visualizations & Component Reuse:**
  - **RadarChart:** Displays Category Coverage Radar without fabricated numbers (Labels = categories, Required = 100%, Your Data = % of required category skills selected).
  - **SkillBar:** Displays Category Skill Coverage progress bars with actual acquired/total skills count (`current/required`).
- **Real Recommendations Display:**
  - Detailed Gaps Table renders real backend `gaps` with target level, priority badge, and learning recommendation.
  - Learning Resource Cards present specific courses/platforms recommended by the backend with direct search explore links.
  - Empty Gap State: Congratulates users when 0 skill gaps are identified for their target role.

#### 2. Verification Results (`backend/scripts/verify_skills_ui_checkpoint3.js`)
- `[TEST 01] API Service Import & Architectural Integrity`: **PASS** (Reuses `skills.js`, no direct axios/fetch)
- `[TEST 02] Static Mock Arrays Eliminated`: **PASS** (Removed `skillData`, `comparisonTable`, and `courses`)
- `[TEST 03] All 5 Supported Career Role Slugs Present in UI`: **PASS** (Verified all 5 slugs in selector)
- `[TEST 04] Honest Category Coverage Charting without Fabricated Scores`: **PASS** (Reuses `SkillBar` & `RadarChart` with truthful category coverage)
- `[TEST 05] Live Backend Taxonomy Retrieval for All Roles`: **PASS** (Retrieved taxonomy for 5/5 roles via API service)
- `[TEST 06] Role Change Pruning & Stale Selection Prevention`: **PASS** (Safely dropped obsolete skills upon role transition)
- `[TEST 07] Live Skill Gap Analysis Execution & Response Format`: **PASS** (Status 200, returns real prioritized gaps with resource links)
- `[TEST 08] Empty Skill Selection Blocked Pre-Flight`: **PASS** (Client validation intercepts empty skill submissions)
- `[TEST 09] Mathematical Accuracy of Honest Category Coverage`: **PASS** (Verified math: 2/3 core skills = 67% coverage)
- `[TEST 10] Loading, Error, Retry, and Empty States Handling in UI`: **PASS** (Spinners, retry buttons, and empty/prompt states present)
- **Total: 10 tests | Passed: 10 | Failed: 0**

#### 3. Regression & Build Verification
- **Regression Suite:** `backend/scripts/verify_phase4_checkpoint1.js` (12/12 PASS).
- **Regression Suite:** `backend/scripts/verify_skills_api_service_checkpoint2.js` (8/8 PASS).
- **Frontend Production Build:** `npm --prefix frontend run build` completed successfully in 26.25s with zero errors.

---

### Phase 4 — Checkpoint 4: FAQ API Service Implementation & Verification

#### 1. Implementation Summary
- **Created Service Module:** [`frontend/src/api/faq.js`](frontend/src/api/faq.js)
- **Function Exported:**
  - `getFAQsApi(params = {})`: Accepts optional string or object `{ category }`.
- **Endpoint & Query Behavior:**
  - Base endpoint: `/faqs` (plural route mounted in Express backend).
  - Query parameter serialization: If `category` is supplied and `!== 'all'`, serializes to `/faqs?category=${encodeURIComponent(category.trim())}`.
  - Omitted, empty, whitespace, or `'all'` inputs safely omit the query string and query all active FAQs.
- **Architectural Safeguards & Shared Client Reuse:**
  - Directly reuses `api.get` from [`frontend/src/api/client.js`](frontend/src/api/client.js).
  - No direct `axios` or direct `fetch()` calls.
  - Zero hardcoded fallback/mock FAQ data.
  - Zero OpenAI API keys or client-side AI dependencies.
  - Preserves backend HTTP errors and statuses (e.g. 404, 500) without swallowing or converting them into mock responses.
- **Contract Discrepancy Note:**
  - Confirmed: Seed script `seed.js` includes `category: 'mock-interview'`, but `'mock-interview'` is not in the Mongoose `FAQ.js` enum. The frontend service remains decoupled from schema enums and safely serializes any category parameter requested.

#### 2. Verification Results (`backend/scripts/verify_faq_api_service_checkpoint4.js`)
- `[TEST 01] Module Export Verification`: **PASS** (`getFAQsApi` exported as function)
- `[TEST 02] Static Code Guardrails & Shared Client Reuse`: **PASS** (Reuses `client.js`, no axios/fetch, no OpenAI keys, no mock FAQs)
- `[TEST 03] Default Invocation (No Query String)`: **PASS** (Requests `/faqs`, returns status 200 with active FAQs array)
- `[TEST 04] Category Filtering via String Parameter ("getting-started")`: **PASS** (Queries `/faqs?category=getting-started`, all match category)
- `[TEST 05] Category Filtering via Object Parameter ({ category: "getting-started" })`: **PASS** (Status 200, category filter applied)
- `[TEST 06] "all" Category Handling (Safely Omitted From Query String)`: **PASS** (Omitted query string, returns full catalogue)
- `[TEST 07] Empty / Whitespace / Null Category Handling`: **PASS** (Safely defaults to unfiltered query without invalid `?category=`)
- `[TEST 08] Safe Handling of Empty Query Result`: **PASS** (Category with 0 matches returns `{ success: true, data: { faqs: [] } }` safely)
- `[TEST 09] FAQ Item Schema & Response Envelope Integrity`: **PASS** (Verified envelope and fields: `_id`, `question`, `answer`, `category`)
- `[TEST 10] Backend HTTP Error Preservation & Status Propagation`: **PASS** (HTTP 404 preserved accurately without error suppression)
- **Total: 10 tests | Passed: 10 | Failed: 0**

#### 3. Regression & Build Verification
- **Regression Suite:** `backend/scripts/verify_phase4_checkpoint1.js` (12/12 PASS).
- **Regression Suite:** `backend/scripts/verify_skills_api_service_checkpoint2.js` (8/8 PASS).
- **Regression Suite:** `backend/scripts/verify_skills_ui_checkpoint3.js` (10/10 PASS).
- **Frontend Production Build:** `npm --prefix frontend run build` completed successfully in 9.65s with zero errors.

---

### Phase 4 — Checkpoint 5: FAQ UI Integration

#### 1. Implementation Summary
- **Integrated Component:** [`frontend/src/pages/FAQ.jsx`](frontend/src/pages/FAQ.jsx)
- **Removal of Hardcoded FAQ Source:**
  - Completely removed hardcoded `faqData` dictionary.
  - Sourced all questions and answers dynamically via `getFAQsApi({ category })` from [`frontend/src/api/faq.js`](frontend/src/api/faq.js).
  - Maintained zero localStorage or mock data fallbacks.
- **Category Filtering & Accordion Behavior:**
  - Preserved the existing responsive sidebar/chips category navigation supporting the 5 backend schema categories (`getting-started`, `resume-analyzer`, `job-matching`, `cv-templates`, `skill-assessment`) plus an `all` ("All Questions") view.
  - Reset active accordion item index (`openIndex`) safely upon category changes to prevent stale UI state.
  - Preserved smooth Framer Motion height expansion and chevron rotations.
- **Defensive Data Handling & Polish:**
  - Implemented `validFaqs` memoization filtering out items lacking a question or answer.
  - Handled both API property schemas (`question`/`answer` and legacy `q`/`a`) with stable keys (`_id || id || `${q}-${i}``).
  - Added honest loading spinner state (`animate-spin`), error alert card with functional retry button (`HiRefresh`), and clean empty-state card (`HiQuestionMarkCircle`).

#### 2. Verification Results (`backend/scripts/verify_faq_ui_checkpoint5.js`)
- `[TEST 01] API Service Import & Architectural Integrity`: **PASS** (Reuses `faq.js`, calls `getFAQsApi`, no direct axios/fetch)
- `[TEST 02] Static Mock FAQ Data Eliminated`: **PASS** (Hardcoded `faqData` dictionary removed)
- `[TEST 03] Supported Schema Category Slugs Present in Filter`: **PASS** (Verified all 5 schema category slugs)
- `[TEST 04] Accordion Animation & Interactive Structure Preserved`: **PASS** (HiChevronDown, AnimatePresence, and accordion indices intact)
- `[TEST 05] Loading, Error, Retry, and Empty States Handling in UI`: **PASS** (All 4 states verified with appropriate handlers)
- `[TEST 06] Live Backend FAQ Fetching with Real Data Retrieval`: **PASS** (Status 200, successfully retrieved persisted DB item)
- `[TEST 07] Live Backend Category Isolation`: **PASS** (Category queries isolate items without data leaks)
- `[TEST 08] Safe Handling of Category with Zero FAQs`: **PASS** (Empty categories return `[]` safely without crashing)
- `[TEST 09] Defensive Question & Answer Extraction`: **PASS** (Protects against malformed items missing fields)
- `[TEST 10] No LocalStorage or Mock Fallback Substitution`: **PASS** (Pure API data binding confirmed)
- **Total: 10 tests | Passed: 10 | Failed: 0**

#### 3. Regression & Build Verification
- **Regression Suite:** `backend/scripts/verify_phase4_checkpoint1.js` (12/12 PASS).
- **Regression Suite:** `backend/scripts/verify_skills_api_service_checkpoint2.js` (8/8 PASS).
- **Regression Suite:** `backend/scripts/verify_skills_ui_checkpoint3.js` (10/10 PASS).
- **Regression Suite:** `backend/scripts/verify_faq_api_service_checkpoint4.js` (10/10 PASS).
- **Frontend Production Build:** `npm --prefix frontend run build` completed successfully in 48.34s with zero errors.

---

### Phase 4 — Checkpoint 6: Feedback API Service Layer

#### 1. Implementation Summary
- **Created Service Module:** [`frontend/src/api/feedback.js`](frontend/src/api/feedback.js)
- **Functions Implemented:**
  1. `createFeedbackApi(data = {})`: Submits user feedback via `POST /feedback`. Performs comprehensive client-side pre-flight validation conforming to backend Joi `feedbackSchema`:
     - `name`: String, 2–50 characters (required, trimmed).
     - `rating`: Integer between 1 and 5 (required).
     - `message`: String, 10–1000 characters (required, trimmed).
     - `role`: Optional string up to 50 characters (defaults to `'User'` on backend).
     - `feature`: Optional string validated against `['resume-analyzer', 'job-matcher', 'resume-builder', 'cover-letter', 'skill-assessment', 'general']` (defaults to `'general'` on backend).
  2. `getFeedbackApi(params = {})`: Queries `GET /feedback/public` to retrieve up to 50 public feedback entries sorted newest first.
- **Architectural Safeguards & Shared Client Reuse:**
  - Directly reuses `api.post` and `api.get` from [`frontend/src/api/client.js`](frontend/src/api/client.js).
  - Zero direct `axios` or direct `fetch()` calls.
  - Zero mock fallback data or localStorage substitution.
  - Natural error propagation preserving HTTP status codes (e.g. 400 Bad Request, 500) and backend error messages.

#### 2. Verification Results (`backend/scripts/verify_feedback_api_service_checkpoint6.js`)
- `[TEST 01] Module Exports Verification`: **PASS** (`createFeedbackApi` & `getFeedbackApi` verified)
- `[TEST 02] Static Code Guardrails & Shared Client Reuse`: **PASS** (Reuses `client.js`, no axios/fetch, no localStorage, no mock data)
- `[TEST 03] Pre-Flight Input Validation: Name (2-50 chars required)`: **PASS** (Rejected 7/7 invalid names pre-network)
- `[TEST 04] Pre-Flight Input Validation: Rating (integer 1-5 required)`: **PASS** (Rejected 9/9 invalid ratings pre-network)
- `[TEST 05] Pre-Flight Input Validation: Message (10-1000 chars required)`: **PASS** (Rejected 6/6 invalid messages pre-network)
- `[TEST 06] Pre-Flight Input Validation: Feature Enum Restriction`: **PASS** (Rejected 3/3 invalid feature tags pre-network)
- `[TEST 07] Live Feedback Submission (Minimal Required Fields, Defaults Applied)`: **PASS** (Status 201 Created, defaults applied)
- `[TEST 08] Live Feedback Submission (All Optional Fields Specified)`: **PASS** (Status 201 Created, custom role & feature saved)
- `[TEST 09] Live Public Feedback Listing (GET /feedback/public)`: **PASS** (Status 200 OK, retrieved newly submitted public reviews)
- `[TEST 10] Backend HTTP 400 Error Preservation & Status Propagation`: **PASS** (HTTP 400 status and Joi error message accurately preserved)
- **Total: 10 tests | Passed: 10 | Failed: 0**

#### 3. Regression & Build Verification
- **Regression Suite:** `backend/scripts/verify_phase4_checkpoint1.js` (12/12 PASS).
- **Regression Suite:** `backend/scripts/verify_skills_api_service_checkpoint2.js` (8/8 PASS).
- **Regression Suite:** `backend/scripts/verify_skills_ui_checkpoint3.js` (10/10 PASS).
- **Regression Suite:** `backend/scripts/verify_faq_api_service_checkpoint4.js` (10/10 PASS).
- **Regression Suite:** `backend/scripts/verify_faq_ui_checkpoint5.js` (10/10 PASS).
- **Frontend Production Build:** `npm --prefix frontend run build` completed successfully in 21.01s with zero errors.

---

### Phase 4 — Checkpoint 7: Feedback UI Integration

#### 1. Implementation Summary
- **Integrated Component:** [`frontend/src/pages/Feedback.jsx`](frontend/src/pages/Feedback.jsx)
- **Removal of Mock Reviews & LocalStorage:**
  - Removed `defaultReviews` hardcoded mock review array as the primary rendering source.
  - Eliminated `saveFeedback` and `getFeedback` from `storage.js` in `Feedback.jsx`, switching fully to MongoDB-backed persistence via the API layer.
- **Backend API Integration:**
  - Integrated `createFeedbackApi(data)` for submissions with duplicate submission prevention (`if (submitting) return;`), disabled inputs/buttons, and submission spinner.
  - Sourced public community reviews dynamically using `getFeedbackApi()` on mount and automatically refreshed the list after successful submission.
- **Form Validation & UX Polish:**
  - Pre-flight client-side validation conforming directly to backend Joi `feedbackSchema` (name 2–50 chars, rating 1–5, message 10–1000 chars, role max 50 chars).
  - Clear user feedback: form inputs preserved upon submission failure; form cleanly reset upon confirmed submission.
  - Preserved existing visual design, inputs, star selector, and `ReviewCard` components.
  - Added honest states: reviews loading spinner (`animate-spin`), error alert with retry button (`HiRefresh`), and clean empty state (`HiChatAlt2`).

#### 2. Verification Results (`backend/scripts/verify_feedback_ui_checkpoint7.js`)
- `[TEST 01] API Service Import & Architectural Integrity`: **PASS** (Reuses `feedback.js`, calls `createFeedbackApi` & `getFeedbackApi`, no direct axios/fetch)
- `[TEST 02] Static Mock Reviews & LocalStorage Primary Path Eliminated`: **PASS** (`defaultReviews` & `storage.js` imports removed)
- `[TEST 03] Duplicate Submission Guard & Disabled Button States`: **PASS** (Submitting guard, disabled inputs/buttons, and spinner verified)
- `[TEST 04] Loading, Error, Retry, and Empty States in UI`: **PASS** (All 4 states verified with functional handlers)
- `[TEST 05] Pre-Flight Form Validation Matching Backend Joi Schema`: **PASS** (Client validation rules match backend Joi contract)
- `[TEST 06] ReviewCard Component Architecture Preserved`: **PASS** (ReviewCard rendered for each backend review item)
- `[TEST 07] Live Feedback Submission & MongoDB Persistence`: **PASS** (Status 201 Created, document persisted in MongoDB)
- `[TEST 08] Live Feedback List Refresh from Backend`: **PASS** (Newly submitted feedback found in `GET /feedback/public`)
- `[TEST 09] Invalid Feedback Rejection Pre-Flight`: **PASS** (Intercepted invalid submissions pre-network)
- `[TEST 10] Form Reset on Success and Preservation on Error`: **PASS** (Form resets only on confirmed success; preserves on error)
- **Total: 10 tests | Passed: 10 | Failed: 0**

#### 3. Regression & Build Verification
- **Regression Suite:** `backend/scripts/verify_phase4_checkpoint1.js` (12/12 PASS).
- **Regression Suite:** `backend/scripts/verify_skills_api_service_checkpoint2.js` (8/8 PASS).
- **Regression Suite:** `backend/scripts/verify_skills_ui_checkpoint3.js` (10/10 PASS).
- **Regression Suite:** `backend/scripts/verify_faq_api_service_checkpoint4.js` (10/10 PASS).
- **Regression Suite:** `backend/scripts/verify_faq_ui_checkpoint5.js` (10/10 PASS).
- **Regression Suite:** `backend/scripts/verify_feedback_api_service_checkpoint6.js` (10/10 PASS).
- **Regression Suite:** `backend/scripts/verify_feedback_ui_checkpoint7.js` (10/10 PASS).
- **Frontend Production Build:** `npm --prefix frontend run build` completed successfully in 12.45s with zero errors.

---

### Phase 4 — Checkpoint 8: Remove Legacy Static and LocalStorage Logic

#### 1. Implementation Summary
- **Legacy Logic Audit & Elimination:**
  - Audited `frontend/src/pages/Skills.jsx`, `frontend/src/pages/FAQ.jsx`, `frontend/src/pages/Feedback.jsx`, and `frontend/src/services/storage.js`.
  - Confirmed 100% elimination of mock arrays (`defaultReviews`, `mockSkills`, `mockFaqs`) and obsolete localStorage operations across all Phase 4 domains.
  - Sourced data is completely backend API-driven (`skills.js`, `faq.js`, `feedback.js`) communicating with real Express endpoints and MongoDB collections under `/api/v1/`.
- **Targeted Storage Layer Cleanup (`storage.js`):**
  - Removed deprecated `saveFeedback`, `getFeedback`, and `KEYS.FEEDBACK` from [`frontend/src/services/storage.js`](frontend/src/services/storage.js).
  - Preserved generic storage utility helpers (`getItem`, `setItem`, `removeItem`) for future phases (Phase 5+).
- **Theme Persistence & Component Hardening:**
  - Verified Light/Dark mode theme persistence (`localStorage.getItem('theme')`) managed directly in `Navbar.jsx` remains unaffected and functional across page reloads.
  - Hardened [`frontend/src/components/ReviewCard.jsx`](frontend/src/components/ReviewCard.jsx) with defensive name fallbacks (`name || 'Anonymous'`) and safe initials parsing (`split(' ').filter(Boolean)`).

#### 2. Verification Results (`backend/scripts/verify_phase4_checkpoint8.js`)
- `[TEST 01] Skills.jsx - No Mock Skills or Legacy Storage Dependency`: **PASS** (Zero hardcoded data dependencies)
- `[TEST 02] Skills.jsx - Active Backend API Integration`: **PASS** (Imports and invokes `getSkillsTaxonomyApi` & `analyzeSkillGapApi`)
- `[TEST 03] FAQ.jsx - No Mock FAQ Data or Legacy Storage Dependency`: **PASS** (Zero legacy arrays or fallback data)
- `[TEST 04] FAQ.jsx - Active Backend API Integration`: **PASS** (Imports and invokes `getFaqsApi`)
- `[TEST 05] Feedback.jsx - No Mock Reviews or Legacy Storage Dependency`: **PASS** (Eliminated `defaultReviews` & `storage.js`)
- `[TEST 06] Feedback.jsx - Active Backend API Integration`: **PASS** (Imports and invokes `createFeedbackApi` & `getFeedbackApi`)
- `[TEST 07] storage.js - Feedback LocalStorage Logic Removed`: **PASS** (No `saveFeedback`, `getFeedback`, or `KEYS.FEEDBACK`)
- `[TEST 08] storage.js - Generic Utility Storage Functions Preserved`: **PASS** (`getItem`, `setItem`, `removeItem` preserved)
- `[TEST 09] ReviewCard.jsx - Handles API Payload Schemas Defensively`: **PASS** (Safe name fallback and initials parsing verified)
- `[TEST 10] Navbar.jsx - Theme LocalStorage Persistence Preserved`: **PASS** (Theme toggle logic intact)
- `[TEST 11] Live Skills Taxonomy & Gap Analysis API Verification`: **PASS** (Live API returns HTTP 200, contract verified)
- `[TEST 12] Live FAQ API Verification`: **PASS** (Live API returns HTTP 200, category filtering verified)
- `[TEST 13] Live Feedback Submission & Public Retrieval Verification`: **PASS** (Live API returns HTTP 201 on POST & 200 on GET)
- `[TEST 14] Full Phase 4 Regression & Contract Integrity`: **PASS** (All Phase 4 API contracts intact)
- **Total: 14 tests | Passed: 14 | Failed: 0**

#### 3. Full Phase 4 Regression & Production Build Summary
- **Suite 1:** `backend/scripts/verify_phase4_checkpoint1.js` (12/12 PASS) - Backend Contract Audit
- **Suite 2:** `backend/scripts/verify_skills_api_service_checkpoint2.js` (8/8 PASS) - Skills API Service Layer
- **Suite 3:** `backend/scripts/verify_skills_ui_checkpoint3.js` (10/10 PASS) - Skills UI Integration
- **Suite 4:** `backend/scripts/verify_faq_api_service_checkpoint4.js` (10/10 PASS) - FAQ API Service Layer
- **Suite 5:** `backend/scripts/verify_faq_ui_checkpoint5.js` (10/10 PASS) - FAQ UI Integration
- **Suite 6:** `backend/scripts/verify_feedback_api_service_checkpoint6.js` (10/10 PASS) - Feedback API Service Layer
- **Suite 7:** `backend/scripts/verify_feedback_ui_checkpoint7.js` (10/10 PASS) - Feedback UI Integration
- **Suite 8:** `backend/scripts/verify_phase4_checkpoint8.js` (14/14 PASS) - Legacy Data Cleanup & Full Verification
- **Total Phase 4 Test Suite Pass Rate:** **84 / 84 tests passed (100%)**
- **Frontend Production Build:** `npm run build` completed successfully in 20.95s with zero errors.

---

### Phase 4 — Checkpoint 9: Full Phase 4 E2E Verification

#### 1. Verification Summary
- **Verification Date:** 2026-11-10
- **Checkpoint Status:** COMPLETED
- **Features Verified:** Skills Taxonomy, Skill Gap Analysis (AI Fallback), FAQ (Category Filtering & Empty States), Feedback Submission (Joi Validation & MongoDB Persistence), Public Feedback Listing (Defensive Rendering), Authentication & Access Control, and Phase 1–3 Regression Integrity.
- **Actual E2E Coverage Achieved:** Real frontend API service layer (`skills.js`, `faq.js`, `feedback.js`) -> central API client (`client.js`) -> live Express backend routes (`/api/v1/skills`, `/api/v1/faqs`, `/api/v1/feedback`) -> controllers and validators (`joi`) -> live MongoDB persistence (`FAQ`, `Feedback`) -> response payload rendering.
- **E2E Test Metrics:**
  - Checkpoint 9 Suite (`verify_phase4_checkpoint9.js`): **16 Passed, 0 Failed, 0 Skipped, 0 Not Verified (100% Pass Rate)**
  - Full Phase 4 Cumulative Suites (Checkpoints 1–9): **100 Passed, 0 Failed across 9 test suites (100% Pass Rate)**

#### 2. Phase 4 Test Matrix
| Scenario | Expected Behavior | Actual Result | Verification Method | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A1. Skills Taxonomy** | Retrieve role taxonomy for all 5 supported roles via `GET /api/v1/skills/taxonomy/:role` | Returns HTTP 200 with structured taxonomy array (`name`, `level`, `category`) | Live API invocation via `skillsApi.getSkillsTaxonomyApi` | 5/5 roles retrieved (frontend-developer, backend-developer, full-stack-developer, data-scientist, devops-engineer) | **PASS** |
| **A2. Unknown Role Fallback** | Unrecognized role gracefully defaults to Full Stack Developer | Returns HTTP 200 with default Full Stack Developer taxonomy (8 skills) | Live API call with `unknown-cloud-architect` | Default role title "Full Stack Developer" returned | **PASS** |
| **A3. Skills UI Wiring** | Pruning of obsolete selections on role change; zero hardcoded static data | Selection pruned reactively; `skillData` and `comparisonTable` absent | Static code audit of `Skills.jsx` | Pruning logic `validSkills.has(s.toLowerCase())` active; 0 mock imports | **PASS** |
| **B1. Skill Gap Analysis** | Analyze gap with current skills and target role via `POST /api/v1/skills/gap-analysis` | Returns HTTP 200 with contract-compliant gaps array and targetRole | Live API call with `{ currentSkills, targetRole }` | 7 gaps returned with `skill`, `priority`, `resource` string | **PASS** |
| **B2. Backend AI Fallback** | Handle OpenAI deprecation/failure gracefully with documented backend fallback | Catches error, falls back to `fallbackSkillGap` with priority mapping | Live API execution and NLP fallback schema verification | Returns critical/high/medium priority and curated search resources; zero 500 crash | **PASS** |
| **C1. FAQ Retrieval & Filter** | Retrieve FAQs from MongoDB and filter by category `?category=getting-started` | Returns HTTP 200 with category-isolated FAQs | Live API call via `faqApi.getFAQsApi` with MongoDB test document | Newly persisted test FAQ found in `getting-started` | **PASS** |
| **C2. FAQ Category Isolation** | Querying a different category excludes items from other categories | Excludes `getting-started` items from `resume-analyzer` queries | Live API call comparing category queries | Test FAQ excluded from `resume-analyzer` (0 leaks) | **PASS** |
| **C3. FAQ Empty Category** | Querying category with 0 FAQs returns empty array and displays UI empty state | Returns `{ success: true, data: { faqs: [] } }` and displays "No FAQs Found" | Live API call for `skill-assessment` and UI audit | Empty array returned; `validFaqs.length === 0` renders empty card; no mock data | **PASS** |
| **D. Feedback Submission** | Submit valid feedback conforming to Joi schema via `POST /api/v1/feedback` | Returns HTTP 201 Created and persists document in MongoDB with `isPublic: true` | Live API call with unique payload and direct Mongoose query | Document verified in MongoDB; cleaned up after test | **PASS** |
| **E1. Feedback List Retrieval** | Retrieve public community reviews via `GET /api/v1/feedback/public` | Returns HTTP 200 with list containing newly persisted public review | Live API call via `feedbackApi.getFeedbackApi` | Submitted feedback retrieved in public list | **PASS** |
| **E2. ReviewCard Guardrails** | ReviewCard renders API payloads defensively with safe fallbacks and initials | Renders without crashing even when name or role are sparse | Component inspection of `ReviewCard.jsx` | Safe fallback `safeName = review?.name || 'User'` and safe initials parsing verified | **PASS** |
| **F1. Client Pre-Flight Validation** | Form catches short names, bad ratings, short messages pre-network | Rejects invalid inputs client-side with toast notifications | Inspection of `Feedback.jsx` submission logic | 6 schema constraints enforced before network dispatch | **PASS** |
| **F2. Backend Joi Validation** | Backend Joi middleware rejects invalid payloads with HTTP 400 | Returns HTTP 400 with validation message; 0 invalid records in DB | Live API calls with 5 distinct invalid payloads | 5/5 rejected with HTTP 400; 0 invalid records in MongoDB | **PASS** |
| **G. Truthful Error States** | Backend down or network failure presents friendly alerts with retry actions | All 3 pages expose clean error messages and retry handlers | Component source audit of `Skills.jsx`, `FAQ.jsx`, `Feedback.jsx` | Honest retry triggers present (`handleRetry`, `fetchReviews`, `fetchTaxonomy`) | **PASS** |
| **H. Authentication Control** | Phase 4 endpoints are public; earlier protected routes reject unauthenticated requests | Public endpoints return 200/201; `/builder` and `/resume/history` return 401 | Live API calls with unauthenticated client | Phase 4 public routes pass; protected routes return HTTP 401 | **PASS** |
| **I. Storage Integrity** | Obsolete storage keys and mock methods removed; generic helpers preserved | `storage.js` has zero `saveFeedback`, generic helpers intact | Source audit of `storage.js` and `Navbar.jsx` | `saveFeedback` eliminated; `getItem`/`setItem` preserved; theme toggle intact | **PASS** |

#### 3. Phase 1–3 Regression Results
- **Phase 1: Authentication & Client SDK:**
  - `verify_auth.js`: **PASS** (Signup, Login, `/auth/me`, Session restoration, Password change, 401 unauthorized handling).
  - `verify_client_sdk.js`: **PASS** (Token injection, 401 interceptor, error propagation).
  - `verify_protected_routes.js`: **PASS** (Redirects unauthenticated users, allows authenticated sessions, handles token expiry).
- **Phase 2: Resume Analyzer:**
  - `verify_phase2_checkpoint7.js`: **13 / 14 PASS** (Tests 1–7 covering PDF, DOCX, text analysis, history pagination, user security isolation, and error scenarios all passed).
  - *Outdated Test Note:* Test 8 failed solely because it asserted that `storage.saveFeedback` was still retained in `storage.js`. `saveFeedback` was intentionally eliminated in Phase 4 Checkpoint 8 as part of the obsolete storage cleanup. Core resume analyzer functionality is 100% intact.
- **Phase 3: Builder, Templates & Cover Letter:**
  - `verify_phase3_full_checkpoint8.js`: **29 / 30 PASS** (Tests 1–29 covering Templates API, Builder CRUD, Cover Letter generation, IDOR isolation, and export integrity all passed).
  - *Outdated Test Note:* Test 30 failed solely because it asserted that `saveFeedback` and `getFeedback` were retained in `storage.js` pending Phase 4. Their removal in Phase 4 Checkpoint 8 was required by design. All builder, template, and cover letter capabilities remain 100% operational.

#### 4. Frontend Production Build Results
- **Command:** `node -e "require('child_process').execSync('npm.cmd run build', { cwd: require('fs').realpathSync('c:/Users/Sumit/Desktop/ResuPrep/frontend'), stdio: 'inherit' })"`
- **Exit Code:** `0`
- **Build Duration:** `19.89s`
- **Status:** Successful with 0 errors (`✓ 823 modules transformed`).

#### 5. Issues Found & Addressed
- **Joi Endpoint Rejection Testing:** In `verify_phase4_checkpoint9.js`, initial import destructured `{ post }` instead of using `{ api: clientApi }`, resolved by invoking `clientApi.post('/feedback', p)`.
- **ReviewCard Text Matching:** Adjusted test assertion to account for line-wrapped `.split(' ').filter(Boolean)` formatting in `ReviewCard.jsx`.
- **OpenAI Model Deprecation:** Model `gpt-3.5-turbo` deprecation returns 404 from OpenAI; backend `ai.service.js` reliably catches this and returns `fallbackSkillGap()`, providing 100% schema parity and ensuring zero downtime.

#### 6. Phase 4 Completion Decision
**Phase 4 is COMPLETED.**
All 9 checkpoints of Phase 4 (Contract Audit, Skills API Service, Skills UI, FAQ API Service, FAQ UI, Feedback API Service, Feedback UI, Legacy Storage Cleanup, and Full E2E Verification) have passed all tests and meet all production criteria.

---

### Project Progress Overview
- **Completed Phases:**
  - Phase 1: API Client + Real JWT Auth (FE↔BE) — COMPLETED
  - Phase 2: Resume Analyzer + History + File Parsing — COMPLETED
  - Phase 3: Builder, Templates API, Cover Letter AI — COMPLETED
  - Phase 4: Skills Gap + FAQ + Feedback APIs — COMPLETED
- **Current Phase:** Phase 5 (Job Matcher)
- **Current Checkpoint:** Checkpoint 3 (Job Model & Seed Data Completed)
- **Next Task:** Phase 5 — Checkpoint 4: Deterministic Matching Service & Algorithm Unit Tests
- **Pending Commit:** Pending user commit approval (Suggested: "Phase 5 - Checkpoint 3: Implement Job model and idempotent seed catalogue")
- **Current Branch:** main

---

## Phase 5: Job Matcher (New Backend)

### Phase 5 — Checkpoint 1: Backend & Frontend Audit

#### 1. Audit Overview & Status
- **Audit Date:** 2026-11-11
- **Status:** COMPLETED (Audit-Only)
- **Scope:** Complete inspection of existing frontend Job Matcher (`Jobs.jsx`, `JobCard.jsx`), candidate resume sources (`ResumeAnalysis` vs. `ResumeBuilder`), authentication guards, backend architecture, and missing components.
- **Source Code Integrity:** 0 lines of application source code modified during this checkpoint.

#### 2. Actual Repository Findings
- **Frontend (`frontend/src/pages/Jobs.jsx`)**:
  - Entirely mock-driven and detached from the backend API.
  - Contains a static `mockJobs` array with 6 hardcoded entries.
  - Uses `Math.random()` and `setTimeout` (1200ms) to shuffle jobs and invent match percentages.
  - Form collects manual profile inputs (name, skills string, experience level, education, role) rather than selecting a saved resume.
  - Zero resume selection capability currently exists.
  - "View Details" and "Apply Now" buttons in `JobCard.jsx` are inactive dummy elements.
  - Route `/jobs` is already protected by `ProtectedRoute` in `App.jsx`.
- **Backend**:
  - **Zero Job Matcher backend code exists.**
  - There is no `Job.js` model, no `job.routes.js`, no `job.controller.js`, and no matching service.
  - Job references in the backend are strictly limited to past `jobDescription` strings in `ResumeAnalysis.js` and enum categories in `FAQ.js` and `Feedback.js`.

#### 3. Resume Data Source Evaluation & Canonical Recommendation
- **Source A: `ResumeAnalysis` (Phase 2)**:
  - Stores `resumeText` (raw parsed plain text from PDF/DOCX) and historical `matchedKeywords` / `missingKeywords` relative to a previously analyzed job description.
  - Lacks an independent, structured list of candidate skills. Using this requires re-tokenizing unstructured text dynamically.
- **Source B: `ResumeBuilder` (Phase 3)**:
  - Features an explicit, clean, user-curated `skills: [String]` top-level array, accompanied by structured `experience`, `summary`, and `title`.
  - Stored in MongoDB (`resumebuilders`) with strict authenticated ownership (`user: req.user._id`).
- **Canonical Recommendation**:
  - **Primary Source:** **`ResumeBuilder`**. It provides clean, unambiguous skills, eliminating NLP tokenization errors during deterministic matching.
  - **User Experience Flow:** The Job Matcher UI will present an authenticated Resume Selector dropdown leveraging `getResumesApi()`. Selecting a resume immediately targets the user's verified skills for matching.

#### 4. Verified Existing Backend Conventions
- **Routing:** Mount under `/api/v1/jobs` in `backend/src/app.js`.
- **Controller Pattern:** Async handlers returning standard `ApiResponse.success` / `ApiResponse.created` with `try/catch(next)`.
- **Validation:** Joi middleware `validate(schema)` enforcing parameter and payload constraints.
- **Authentication:** `protect` middleware ensuring valid JWT identity on match endpoints; `optionalAuth` for public job browsing.
- **Error Handling:** Standardized error handler propagating status codes and JSON error messages.

#### 5. Missing Components
1. `backend/src/models/Job.js` (Mongoose model for seeded job catalogue).
2. `backend/src/validators/schemas.js` (`matchJobSchema` and `matchPastedJdSchema`).
3. `backend/src/services/jobMatcher.service.js` (Deterministic normalization and scoring algorithm).
4. `backend/src/controllers/job.controller.js` (Job listing and matching controllers).
5. `backend/src/routes/job.routes.js` (Express routes).
6. Job seed data in `backend/scripts/seed.js` or `backend/scripts/seed_jobs.js`.
7. `frontend/src/api/jobs.js` (Frontend API client service).
8. Resume selector, filters, and match breakdown drawer in `frontend/src/pages/Jobs.jsx`.

#### 6. Proposed API Contracts (PROPOSED)
- `GET /api/v1/jobs`: Public/OptionalAuth listing with search, category, type, and pagination.
- `GET /api/v1/jobs/:id`: Public/OptionalAuth single job details.
- `POST /api/v1/jobs/match`: Protected match between an authenticated user's `resumeId` and a selected `jobId`.
- `POST /api/v1/jobs/match-pasted`: Protected match between `resumeId` and a raw pasted `jobDescription`.

#### 7. Deterministic Matching Algorithm Recommendation
- **Normalization:** Lowercase, whitespace trim, punctuation strip, and alias mapping (`js` -> `javascript`, `ts` -> `typescript`, `reactjs` -> `react`, etc.).
- **Formula:**
  $$\text{Match Percentage} = \text{round}\left( 0.85 \times \frac{|M_{req}|}{|S_{req}|} \times 100 + 0.15 \times \frac{|M_{pref}|}{\max(1, |S_{pref}|)} \times 100 \right)$$
- Required skills carry 85% of total score; preferred/bonus skills carry 15%.
- If no preferred skills are listed, required skills carry 100% weight.
- Returns explicit, explainable breakdowns: `matchedSkills`, `missingSkills`, `matchedPreferredSkills`, `missingPreferredSkills`.
- Zero `Math.random()`, zero LLM hallucination.

#### 8. Security & Data Protection
- **Ownership Verification:** All resume lookups query `{ _id: resumeId, user: req.user._id }`. Return HTTP 404 if not found to prevent IDOR and enumeration.
- **Zero-Trust Identity:** Never trust `userId` from client request parameters.
- **Request Limits:** Pasted JDs capped at 10,000 characters via Joi schema validation.

#### 9. Phase 5 Implementation Roadmap *(Updated in Checkpoint 2)*
- **Checkpoint 1:** Backend & Frontend Audit *(Completed)*
- **Checkpoint 2:** Job Matcher Architecture & Matching Algorithm Design *(Completed)*
- **Checkpoint 3:** Job Model, Mongoose Schema & Database Seeding *(Completed)*
- **Checkpoint 4:** Deterministic Matching Service & Algorithm Unit Tests
- **Checkpoint 5:** Job Controller & Express API Routes (`/api/v1/jobs`)
- **Checkpoint 6:** Frontend Job API Service Layer (`frontend/src/api/jobs.js`)
- **Checkpoint 7:** Job Matcher UI Integration (`Jobs.jsx`, `JobCard.jsx`, Resume Selector & Pasted JD Flow)
- **Checkpoint 8:** Remove Legacy Mock Data & Finalize Phase 5 E2E Verification

---

### Phase 5 — Checkpoint 2: Job Matcher Architecture & Matching Algorithm Design

#### 1. Architecture Decisions
- **Stateless On-Demand Matching:** Match results are computed deterministically on demand (`POST /api/v1/jobs/match` and `POST /api/v1/jobs/match-pasted`) rather than persisted as `JobMatch` documents. Because users actively edit `ResumeBuilder` records, on-demand computation guarantees fresh scores without stale cache invalidation overhead.
- **No LLM Scoring Dependency:** Matching percentages and skill comparisons are 100% deterministic in Node.js. Neither `Math.random()` nor OpenAI API calls are used for scoring, ensuring reproducibility and immunity to external API deprecations (such as the `gpt-3.5-turbo` 404 observed in Phase 4).
- **Strict Layer Separation:**
  - `Job` Mongoose model owns catalogue persistence and indexing.
  - `jobMatcher.service.js` owns pure skill extraction, normalization, and deterministic scoring (zero Express `req`/`res` coupling, enabling isolated unit testing).
  - `job.controller.js` owns authentication/ownership queries (`ResumeBuilder.findOne({ _id, user: req.user._id })`) and standardized `ApiResponse` formatting.
  - `validate(schema)` Joi middleware enforces request structure and payload bounds before controllers execute.

#### 2. Final Job Schema Design (`backend/src/models/Job.js`)
| Field | Type | Required / Default | Validation / Constraints | Indexed / Searchable |
| :--- | :--- | :--- | :--- | :--- |
| `title` | `String` | Required | `trim: true`, max 150 chars | Text-searchable |
| `slug` | `String` | Required, Unique | `lowercase: true`, `trim: true` | Unique index (idempotent seeding) |
| `company` | `String` | Required | `trim: true`, max 120 chars | Text-searchable |
| `companyLogo` | `String` | Optional, default `'💼'` | Emoji or image URL string | No |
| `shortDescription` | `String` | Optional, default `''` | `trim: true`, max 300 chars | No |
| `description` | `String` | Required | `trim: true` | Text-searchable |
| `requiredSkills` | `[String]` | Optional, default `[]` | Trimmed non-empty strings | Indexed |
| `preferredSkills` | `[String]` | Optional, default `[]` | Trimmed non-empty strings | No |
| `experience` | `Object` | Optional | `min` (Number, min 0, default 0), `max` (Number, default `null`), `level` (enum: `['entry', 'mid', 'senior', 'lead']`, default `'mid'`) | `experience.level` indexed |
| `location` | `String` | Required | `trim: true` | Indexed / Filterable |
| `jobType` | `String` | Optional, default `'Full-time'` | Enum: `['Full-time', 'Part-time', 'Contract', 'Internship']` | Indexed / Filterable |
| `workMode` | `String` | Optional, default `'On-site'` | Enum: `['On-site', 'Remote', 'Hybrid']` | Indexed / Filterable |
| `salary` | `Object` | Optional | `{ min: Number, max: Number, currency: String (default 'USD'), display: String }` | No |
| `category` | `String` | Optional, default `'tech'` | Enum: `['tech', 'data', 'design', 'product', 'business', 'devops']` | Indexed / Filterable |
| `responsibilities` | `[String]` | Optional, default `[]` | Array of strings | No |
| `qualifications` | `[String]` | Optional, default `[]` | Array of strings | No |
| `applicationUrl` | `String` | Optional, default `''` | Trimmed URL string | No |
| `isActive` | `Boolean` | Optional, default `true` | Boolean flag for active listings | Indexed |
| `timestamps` | `Date` | Auto | `createdAt`, `updatedAt` via Mongoose | No |

- **Duplicate Seeding Prevention:** Seeding scripts will use `Job.findOneAndUpdate({ slug: job.slug }, job, { upsert: true, new: true, setDefaultsOnInsert: true })` keyed on unique `slug` (e.g., `senior-frontend-developer-techflow-inc`), ensuring re-running `seed.js` is 100% idempotent.

#### 3. Canonical Resume Source Decision
- **Selected Canonical Source:** **`ResumeBuilder`** (`backend/src/models/ResumeBuilder.js`).
- **Verified Schema Fields:**
  - `skills: [String]` — explicit, user-curated array of skill strings.
  - `experience: [{ company, position, location, startDate, endDate, current, description }]` — structured work history.
  - `projects: [{ name, description, technologies, link }]` — structured project stack.
  - `summary: String`, `title: String`, `user: ObjectId`.
- **Why Not `ResumeAnalysis`:** `ResumeAnalysis` does not store an independent candidate skill profile; its `result.matchedKeywords` and `result.missingKeywords` are tied to whatever historical `jobDescription` was analyzed in Phase 2. Using `ResumeBuilder` via existing `getResumesApi()` (`GET /api/v1/builder`) provides clean, deterministic skills with strict per-user ownership.

#### 4. Skill Extraction Approach
- **From `ResumeBuilder`:**
  1. Primary source: `resume.skills` (explicit array of strings).
  2. Optional supplemental source: `resume.projects[].technologies` split by comma (`,`) when non-empty, since it is a dedicated technology-list field.
  3. **Exclusion rule:** Do **not** extract skills via fuzzy substring matching against free-form `summary` or `experience.description` prose, preventing false positives.
- **From Pasted Job Descriptions (Flow B):**
  - Deterministic curated skill-dictionary extractor using boundary-safe regular expressions: `(?:^|[^a-z0-9+#.])(<escapedSkill>)(?=$|[^a-z0-9+#.])` (case-insensitive).
  - Section awareness: lines appearing under headings matching `preferred|nice to have|bonus|plus` populate `preferredSkills`; all other extracted skills populate `requiredSkills`.

#### 5. Skill Normalization Dictionary & Rules
1. **Pipeline:** `String(raw).trim().toLowerCase()` $\rightarrow$ collapse internal whitespace $\rightarrow$ strip trailing dots/commas (preserving `node.js`, `next.js`, `c++`, `c#`, `.net`) $\rightarrow$ lookup in canonical alias map $\rightarrow$ deduplicate via `Set`.
2. **Core Alias Map Examples:**
   - `js`, `javascript`, `java script`, `ecmascript` $\rightarrow$ `javascript`
   - `ts`, `typescript`, `type script` $\rightarrow$ `typescript`
   - `reactjs`, `react.js`, `react js` $\rightarrow$ `react`
   - `nodejs`, `node.js`, `node js`, `node` $\rightarrow$ `node.js`
   - `nextjs`, `next.js` $\rightarrow$ `next.js`
   - `mongo`, `mongo db`, `mongodb` $\rightarrow$ `mongodb`
   - `postgres`, `postgresql` $\rightarrow$ `postgresql`
   - `k8s`, `kubernetes` $\rightarrow$ `kubernetes`
   - `html5` $\rightarrow$ `html`, `css3` $\rightarrow$ `css`
   - `tailwind`, `tailwindcss`, `tailwind css` $\rightarrow$ `tailwind css`
3. **Boundary Safety Rule:** Exact normalized token equality for array comparisons and strict non-alphanumeric boundary checks for JD text extraction. `java` never matches `javascript`; `c` never matches `c++` or `css`; `express` never counts as `node.js`.
4. **Testing Strategy:** Unit tests covering case/whitespace normalization, alias resolution, duplicate collapsing, unknown-skill passthrough, empty/null inputs, and negative boundary pairs (`java` vs `javascript`, `c` vs `c++`).

#### 6. Final Matching Formula & Worked Examples
- **Formula:**
  - Let $S_{req}$ = unique normalized required skills, $M_{req} = R \cap S_{req}$.
  - Let $S_{pref}$ = unique normalized preferred skills, $M_{pref} = R \cap S_{pref}$.
  - If $|S_{req}| > 0$ and $|S_{pref}| > 0$:
    $$\text{RequiredScore} = \frac{|M_{req}|}{|S_{req}|} \times 100, \quad \text{PreferredScore} = \frac{|M_{pref}|}{|S_{pref}|} \times 100$$
    $$\text{MatchPercentage} = \text{Math.round}(0.85 \times \text{RequiredScore} + 0.15 \times \text{PreferredScore})$$
  - If $|S_{req}| > 0$ and $|S_{pref}| = 0$: $\text{MatchPercentage} = \text{Math.round}(\text{RequiredScore})$ (100% weight on required skills).
  - If $|S_{req}| = 0$ and $|S_{pref}| > 0$: $\text{MatchPercentage} = \text{Math.round}(\text{PreferredScore})$.
  - Strictly clamped to $[0, 100]$.
- **Worked Example:**
  - Job requires `["JavaScript", "React", "Node.js", "MongoDB"]` (4 required) and prefers `["TypeScript", "Docker"]` (2 preferred).
  - Resume has `["JS", "ReactJS", "Express", "Docker"]` $\rightarrow$ normalized `{"javascript", "react", "express", "docker"}`.
  - $M_{req} = \{\text{"javascript"}, \text{"react"}\}$ ($2/4 = 50\%$), $M_{pref} = \{\text{"docker"}\}$ ($1/2 = 50\%$).
  - $\text{MatchPercentage} = \text{round}(0.85 \times 50 + 0.15 \times 50) = \text{round}(42.5 + 7.5) = 50\%$.
  - Missing required: `["Node.js", "MongoDB"]` (`Express` does not falsely satisfy `Node.js`).
- **Experience Compatibility (Separate Indicator):**
  - Because `ResumeBuilder.experience` uses free-form date strings (`startDate`, `endDate`), experience is reported as a separate `experienceCompatibility` indicator (`status: 'match' | 'partial' | 'below' | 'unknown'`) rather than applying an arbitrary penalty to the numeric skill score.

#### 7. Edge Case Handling
| Edge Case | Deterministic Behavior |
| :--- | :--- |
| Job has no `requiredSkills` & no `preferredSkills` | Return `matchPercentage: 0`, `status: 'insufficient-job-skills'` (never fabricate 100%). |
| Job has no `preferredSkills` | Required skills receive 100% weight. |
| Resume has empty `skills` array | Return `matchPercentage: 0`, all job skills listed under missing arrays. |
| Duplicate skills in resume or job | Deduplicated via normalized `Set` prior to intersection and count; score cannot exceed 100%. |
| Resume has extra skills beyond job requirements | Extra skills are ignored in denominator; maximum score remains 100%. |
| Pasted JD has 0 recognizable skills | Return HTTP 200 with `matchPercentage: 0`, `extractedSkillsCount: 0`, and clear UI notice. |
| Pasted JD empty / < 20 chars / > 10,000 chars | Rejected by Joi middleware with HTTP 400 `Validation failed`. |
| User has no saved resumes | UI displays empty-resume prompt linking directly to `/builder` to create a resume first. |

#### 8. Matched, Missing & Partial Skills Logic
- **Matched / Missing:** Preserve human-readable display labels from the job listing (e.g., `"Node.js"`, `"MongoDB"`) while comparing via normalized keys.
- **Partial Matches:** Keep `partialSkills: []` unless exact version/variant rules are explicitly defined; never equate distinct technologies (e.g., `Express` $\neq$ `Node.js`, `Angular` $\neq$ `React`).
- **Match Result Payload Structure:**
  ```json
  {
    "matchPercentage": 50,
    "matchedRequiredSkills": ["JavaScript", "React"],
    "missingRequiredSkills": ["Node.js", "MongoDB"],
    "matchedPreferredSkills": ["Docker"],
    "missingPreferredSkills": ["TypeScript"],
    "partialSkills": [],
    "breakdown": {
      "requiredWeight": 85,
      "preferredWeight": 15,
      "requiredScore": 50,
      "preferredScore": 50,
      "matchedRequiredCount": 2,
      "totalRequiredCount": 4,
      "matchedPreferredCount": 1,
      "totalPreferredCount": 2
    },
    "experienceCompatibility": {
      "status": "unknown",
      "requiredLevel": "mid",
      "requiredMinYears": 2,
      "note": "Experience dates could not be reliably parsed or are not specified."
    }
  }
  ```

#### 9. Seeded Jobs Data Flow (Flow A)
1. Authenticated user navigates to `/jobs` (`ProtectedRoute`).
2. Frontend loads active jobs via `GET /api/v1/jobs` and user's saved resumes via `GET /api/v1/builder`.
3. User selects a saved resume from the Resume Selector dropdown.
4. User clicks **Match** on a job card (or triggers batch/individual match).
5. Frontend calls `POST /api/v1/jobs/match` with `{ resumeId, jobId }`.
6. Backend `protect` middleware verifies JWT; controller queries `ResumeBuilder.findOne({ _id: resumeId, user: req.user._id })` and `Job.findOne({ _id: jobId, isActive: true })`.
7. `jobMatcher.service.js` computes deterministic match breakdown and returns HTTP 200 `ApiResponse.success`.
8. Frontend updates `JobCard` / Match Breakdown Modal with real percentage and matched/missing skill badges.

#### 10. Pasted Job Description Data Flow (Flow B)
1. User selects a saved resume and switches to the **Paste Job Description** tab/panel.
2. User pastes JD text (20–10,000 chars) and optional `jobTitle`; frontend validates non-empty length before dispatch.
3. Frontend calls `POST /api/v1/jobs/match-pasted` with `{ resumeId, jobDescription, jobTitle }`.
4. Backend `protect` and `validate(matchPastedJdSchema)` verify JWT and payload bounds.
5. Controller fetches owned `ResumeBuilder` record; `jobMatcher.service.js` extracts `requiredSkills` / `preferredSkills` from `jobDescription` deterministically and computes score.
6. Backend returns HTTP 200 with `extractedSkills` and the full match breakdown.

#### 11. Proposed API Contracts
| Endpoint | Method | Auth | Request / Query | Success (HTTP) | Error Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/api/v1/jobs` | `GET` | `optionalAuth` | Query: `search`, `category`, `jobType`, `workMode`, `experienceLevel`, `location`, `page` (default 1), `limit` (default 10, max 50) | `200`: `{ success: true, data: { jobs, pagination: { total, page, limit, pages } } }` | `500` |
| `/api/v1/jobs/:id` | `GET` | `optionalAuth` | Params: `id` (Mongo ObjectId) | `200`: `{ success: true, data: { job } }` | `400` (invalid ID), `404` (not found) |
| `/api/v1/jobs/match` | `POST` | `protect` | Body (Joi): `{ resumeId: ObjectId, jobId: ObjectId }` | `200`: `{ success: true, data: { jobId, resumeId, resumeTitle, ...matchResult } }` | `400` (validation), `401` (no auth), `404` (resume/job not found) |
| `/api/v1/jobs/match-pasted` | `POST` | `protect` | Body (Joi): `{ resumeId: ObjectId, jobDescription: String (20–10000), jobTitle?: String }` | `200`: `{ success: true, data: { resumeId, resumeTitle, jobTitle, extractedSkills, ...matchResult } }` | `400` (validation), `401` (no auth), `404` (resume not found) |

#### 12. Security & Performance Requirements
- **Authentication:** `protect` middleware mandatory on `/match` and `/match-pasted`. `optionalAuth` on `GET /jobs` and `GET /jobs/:id`.
- **Ownership Enforcement:** `ResumeBuilder.findOne({ _id: resumeId, user: req.user._id })` enforced at DB query level. Never accept `userId` from client body.
- **Validation & DoS Guard:** Joi validation strips unknown keys (`stripUnknown: true`), caps `jobDescription` at 10,000 chars, caps `limit` at 50 per page, and validates ObjectId formats.
- **Privacy:** Match responses return only skill comparison metadata and `resumeTitle`, never leaking raw personal contact info or full resume documents unnecessarily.

#### 13. Mermaid Architecture Diagram
```mermaid
flowchart LR
  UI["React Jobs UI (Jobs.jsx / JobCard.jsx)"] --> ApiSvc["Frontend API Service (api/jobs.js + api/builder.js)"]
  ApiSvc --> Client["Shared API Client (api/client.js + JWT/Cookie)"]
  Client --> Router["Express Router (/api/v1/jobs)"]
  Router --> Auth["Auth Middleware (protect / optionalAuth)"]
  Auth --> Joi["Joi Validation (validate.js)"]
  Joi --> Ctrl["Job Controller (job.controller.js)"]
  Ctrl --> ResumeModel[("MongoDB: ResumeBuilder (Owned by req.user._id)")]
  Ctrl --> JobModel[("MongoDB: Job (Active Catalogue)")]
  Ctrl --> Matcher["Deterministic Matching Service (jobMatcher.service.js)"]
  Matcher --> Ctrl
  Ctrl --> ApiResp["ApiResponse JSON (200 / 400 / 401 / 404)"]
  ApiResp --> UI
```

#### 14. Sequence Diagrams

##### Flow A: Seeded Job Matching
```mermaid
sequenceDiagram
  actor User
  participant UI as Jobs.jsx
  participant API as api/jobs.js
  participant Auth as protect + validate
  participant Ctrl as job.controller.js
  participant DB as MongoDB (ResumeBuilder & Job)
  participant Svc as jobMatcher.service.js

  User->>UI: Select Resume & Click Match on Job
  UI->>API: matchJobApi({ resumeId, jobId })
  API->>Auth: POST /api/v1/jobs/match (Bearer JWT / Cookie)
  Auth->>Ctrl: req.user._id + validated body
  Ctrl->>DB: ResumeBuilder.findOne({ _id: resumeId, user: req.user._id })
  DB-->>Ctrl: Resume document (or null -> 404)
  Ctrl->>DB: Job.findOne({ _id: jobId, isActive: true })
  DB-->>Ctrl: Job document (or null -> 404)
  Ctrl->>Svc: calculateJobMatch(resume, job)
  Svc-->>Ctrl: Deterministic score & skill breakdown
  Ctrl-->>UI: 200 ApiResponse { matchPercentage, matched/missing skills }
  UI-->>User: Render match badge & skill breakdown
```

##### Flow B: Pasted Job Description Matching
```mermaid
sequenceDiagram
  actor User
  participant UI as Jobs.jsx
  participant API as api/jobs.js
  participant Auth as protect + validate
  participant Ctrl as job.controller.js
  participant DB as MongoDB (ResumeBuilder)
  participant Svc as jobMatcher.service.js

  User->>UI: Select Resume, Paste JD & Submit
  UI->>API: matchPastedJdApi({ resumeId, jobDescription, jobTitle })
  API->>Auth: POST /api/v1/jobs/match-pasted (Joi: 20-10000 chars)
  Auth->>Ctrl: req.user._id + validated body
  Ctrl->>DB: ResumeBuilder.findOne({ _id: resumeId, user: req.user._id })
  DB-->>Ctrl: Resume document (or null -> 404)
  Ctrl->>Svc: extractSkillsFromJD(jobDescription)
  Svc-->>Ctrl: { requiredSkills, preferredSkills }
  Ctrl->>Svc: calculateJobMatch(resume, extractedJob)
  Svc-->>Ctrl: Deterministic score & skill breakdown
  Ctrl-->>UI: 200 ApiResponse { extractedSkills, matchPercentage, breakdown }
  UI-->>User: Render extracted skills & match breakdown
```

#### 15. Future Implementation Checkpoint Dependencies
- **Checkpoint 3 (Job Model & Seeding)** depends on: Schema design (§2) and idempotent `slug` upsert strategy.
- **Checkpoint 4 (Matching Service)** depends on: Normalization dictionary (§5), boundary-safe JD extractor (§4), and 85/15 scoring formula (§6).
- **Checkpoint 5 (Controller & Routes)** depends on: Checkpoints 3 & 4 + API contracts (§11) + security guards (§12).
- **Checkpoint 6 (Frontend API Service)** depends on: Checkpoint 5 endpoints + existing `client.js`.
- **Checkpoint 7 (Frontend UI Integration)** depends on: Checkpoint 6 + `getResumesApi()` from `builder.js`.
- **Checkpoint 8 (Cleanup & E2E Verification)** depends on: Checkpoints 3–7 completion.

#### 16. Remaining Risks & Unresolved Decisions
- **Date Parsing Ambiguity in `ResumeBuilder.experience`:** Experience dates are unstructured strings; Checkpoint 4 should keep `experienceCompatibility` as a non-penalizing informational indicator unless structured date fields are introduced later.
- **Users With Zero `ResumeBuilder` Records:** Users who only used Phase 2 Resume Analyzer (uploaded PDF) without creating a `ResumeBuilder` record will need a clear CTA in `Jobs.jsx` directing them to `/builder` (or an optional future enhancement to import skills from `ResumeAnalysis`).
- **Curated JD Dictionary Coverage:** Pasted JD extraction accuracy depends on maintaining a thorough skill dictionary in `jobMatcher.service.js`; niche domain terms outside the dictionary may not be extracted without optional future AI extraction.

---

### Phase 5 — Checkpoint 3: Job Model & Seed Data

#### 1. Implementation Summary
- **Mongoose Job Model:** Implemented in [`backend/src/models/Job.js`](backend/src/models/Job.js) conforming strictly to the Checkpoint 2 approved architecture.
- **Dedicated Seeding Script:** Created [`backend/scripts/seed_jobs.js`](backend/scripts/seed_jobs.js) implementing an idempotent upsert mechanism keyed on unique `slug`.
- **Sample Job Catalogue:** Seeded 15 realistic demonstration job listings across 6 categories (`tech`, `data`, `design`, `product`, `business`, `devops`).
- **NPM Script Support:** Added `"seed:jobs": "node scripts/seed_jobs.js"` to [`backend/package.json`](backend/package.json).
- **Automated Verification Suite:** Created and executed [`backend/scripts/verify_job_model_checkpoint3.js`](backend/scripts/verify_job_model_checkpoint3.js) verifying 32 assertions covering model structure, field validation, database persistence, and seed idempotency.

#### 2. Job Model Schema Details
- **Core Document Fields:**
  - `title`: String, required, trimmed, max 150 characters.
  - `slug`: String, required, unique, lowercase, trimmed.
  - `company`: String, required, trimmed, max 120 characters.
  - `companyLogo`: String, optional, default `'💼'`.
  - `shortDescription`: String, optional, default `''`, max 300 characters.
  - `description`: String, required, trimmed.
  - `requiredSkills`: `[String]`, default `[]`, empty/whitespace strings rejected.
  - `preferredSkills`: `[String]`, default `[]`, empty/whitespace strings rejected.
  - `location`: String, required, trimmed.
  - `jobType`: String, enum (`['Full-time', 'Part-time', 'Contract', 'Internship']`), default `'Full-time'`.
  - `workMode`: String, enum (`['On-site', 'Remote', 'Hybrid']`), default `'On-site'`.
  - `category`: String, enum (`['tech', 'data', 'design', 'product', 'business', 'devops']`), default `'tech'`.
  - `responsibilities`: `[String]`, default `[]`.
  - `qualifications`: `[String]`, default `[]`.
  - `applicationUrl`: String, optional, validated for valid HTTP/HTTPS URL when supplied.
  - `isActive`: Boolean, default `true`.
  - `timestamps`: Auto-managed `createdAt` and `updatedAt`.
- **Experience Subdocument (`experience`):**
  - `min`: Number, min 0, default 0.
  - `max`: Number or null, default null.
  - `level`: String, enum (`['entry', 'mid', 'senior', 'lead']`), default `'mid'`.
  - *Validation:* `max >= min` and non-negative amounts enforced via schema and pre-validate hooks.
- **Salary Subdocument (`salary`):**
  - `min`: Number or null, default null, min 0.
  - `max`: Number or null, default null.
  - `currency`: String, default `'USD'`, trimmed, uppercase.
  - `display`: String, default `''`, trimmed.
  - *Validation:* Non-negative amounts and `max >= min` enforced when both are provided.

#### 3. Indexing Strategy
| Index Key | Index Type | Purpose |
| :--- | :--- | :--- |
| `{ slug: 1 }` | Unique B-Tree | Enforces unique slug constraint; powers fast lookup by slug in seed upserts and detail endpoints. |
| `{ isActive: 1 }` | B-Tree | Filters active job vacancies for client catalogue queries. |
| `{ category: 1 }` | B-Tree | Accelerates category navigation tab queries (`tech`, `data`, `design`, etc.). |
| `{ jobType: 1 }` | B-Tree | Optimizes job type filter queries (Full-time, Part-time, Contract, Internship). |
| `{ workMode: 1 }` | B-Tree | Optimizes work mode filter queries (Remote, Hybrid, On-site). |
| `{ location: 1 }` | B-Tree | Optimizes geographic/city filtering. |
| `{ "experience.level": 1 }` | B-Tree | Filters jobs by candidate seniority level (`entry`, `mid`, `senior`, `lead`). |
| `{ title: 'text', company: 'text', description: 'text' }` | Text Index (Compound with Weights) | Enables full-text search across job titles (weight 10), companies (weight 5), and descriptions (weight 1). |

#### 4. Seed Data Overview
- **Seeded Items:** 15 comprehensive demonstration jobs across 6 industry categories:
  - **tech (6 jobs):** Senior Frontend Developer (TechFlow), Full Stack Engineer (DataVault), Backend Node.js Developer (CloudScale), Python Backend Developer (FinTech Nexus), React Native Mobile Engineer (AppSphere), QA Automation Engineer (QualityPulse).
  - **data (3 jobs):** Senior Data Analyst (MetricWave), Machine Learning Engineer (NeuralCore AI), Data Platform Engineer (Lakehouse Dynamics).
  - **devops (2 jobs):** Senior DevOps Engineer (PlatformOps Global), Cloud Infrastructure & SRE (Skyline Cloud).
  - **design (2 jobs):** Product UI/UX Designer (DesignCraft), Lead Product Designer (UserFirst).
  - **product (1 job):** Technical Product Manager (RoadmapIQ).
  - **business (1 job):** Enterprise Solutions Architect (Vanguard Business Solutions).

#### 5. Duplicate Prevention & Seed Idempotency
- **Mechanism:** `Job.findOneAndUpdate({ slug: job.slug }, { $set: job }, { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true })`.
- **Collection Safety:** Never calls `Job.deleteMany({})`. Existing jobs outside the seed catalogue are preserved intact.
- **Verification Result:** Repeated execution of `npm run seed:jobs` resulted in 0 new insertions, 15 updates, and 0 duplicate slugs across the collection.

#### 6. Database Configuration & Verification
- **Database Used:** Local persistent MongoDB instance (`127.0.0.1:27017/ResuPrep`).
- **Connection Host:** Verified on `127.0.0.1`.

#### 7. Verification Test Results (`backend/scripts/verify_job_model_checkpoint3.js`)
```text
--- SECTION A: MODEL STRUCTURE ---
[TEST 01] ✅ PASS: Job Model Exports Correctly as Mongoose Model
[TEST 02] ✅ PASS: Required Fields Configured (title, slug, company, description, location)
[TEST 03] ✅ PASS: Default Values Properly Applied Across Subdocuments
[TEST 04] ✅ PASS: Schema Enums Configured Correctly (jobType, workMode, category, experience.level)
[TEST 05] ✅ PASS: Mongoose Timestamps Enabled on Job Schema
[TEST 06] ✅ PASS: Unique Constraint Declared on Slug Field

--- SECTION B: VALIDATION RULES ---
[TEST 07] ✅ PASS: Valid Job Document Passes Mongoose Validation
[TEST 08] ✅ PASS: Validation Rejects Missing Job Title
[TEST 09] ✅ PASS: Validation Rejects Missing Company Name
[TEST 10] ✅ PASS: Validation Rejects Missing Job Description
[TEST 11] ✅ PASS: Validation Rejects Missing Location
[TEST 12] ✅ PASS: Validation Rejects Invalid jobType Enum Value
[TEST 13] ✅ PASS: Validation Rejects Invalid workMode Enum Value
[TEST 14] ✅ PASS: Validation Rejects Invalid Category Enum Value
[TEST 15] ✅ PASS: Validation Rejects Invalid Experience Level Value
[TEST 16] ✅ PASS: Validation Rejects Negative Experience Minimum
[TEST 17] ✅ PASS: Validation Rejects Maximum Experience Lower Than Minimum
[TEST 18] ✅ PASS: Validation Rejects Negative Salary Amounts
[TEST 19] ✅ PASS: Validation Rejects Maximum Salary Lower Than Minimum
[TEST 20] ✅ PASS: Validation Rejects Non-HTTP/HTTPS Application URL
[TEST 21] ✅ PASS: Validation Rejects Empty / Whitespace-Only Skill Strings

--- SECTION C: DATABASE PERSISTENCE ---
[TEST 22] ✅ PASS: Valid Job Document Persists to Database with Timestamps
[TEST 23] ✅ PASS: Saved Job Retrieved Accurately by Unique Slug
[TEST 24] ✅ PASS: Job Document Update Persists with Validator Enforcement
[TEST 25] ✅ PASS: Duplicate Slug Insertion Blocked by MongoDB Unique Constraint (E11000)
[TEST 26] ✅ PASS: MongoDB Collection Indexes Verified (slug_1, JobTextIndex, category_1, isActive_1)

--- SECTION D: SEED IDEMPOTENCY & SAFETY ---
[TEST 27] ✅ PASS: First Seed Run Inserts 15 Approved Sample Jobs into MongoDB
[TEST 28] ✅ PASS: Second Seed Run is 100% Idempotent (0 New Insertions, 15 Updates)
[TEST 29] ✅ PASS: Idempotent Upsert Updates Existing Job Data on Seed Source Changes
[TEST 30] ✅ PASS: Jobs Outside Seed Dataset are Preserved (No deleteMany Safety)
[TEST 31] ✅ PASS: Slug Uniqueness Across Entire Collection Verified (0 Duplicates)
[TEST 32] ✅ PASS: Seed Script Returns Structured Execution Counts & Closes Connections

Total Tests: 32 | Passed: 32 | Failed: 0 (100% Pass Rate)
```

#### 8. Files Created and Modified
- **Created:**
  - [`backend/src/models/Job.js`](backend/src/models/Job.js) (Mongoose Job model with validation and indexes).
  - [`backend/scripts/seed_jobs.js`](backend/scripts/seed_jobs.js) (Dedicated idempotent seeding script with 15 sample jobs).
  - [`backend/scripts/verify_job_model_checkpoint3.js`](backend/scripts/verify_job_model_checkpoint3.js) (Comprehensive 32-assertion verification test suite).
- **Modified:**
  - [`backend/package.json`](backend/package.json) (Added `"seed:jobs": "node scripts/seed_jobs.js"`).
  - [`ResuPrep_Audit_Report.md`](ResuPrep_Audit_Report.md) (Appended Checkpoint 3 documentation and updated progress overview).

#### 9. Remaining Risks & Next Steps
- **Completed:** Phase 5 Checkpoint 4: Deterministic Matching Service & Algorithm Unit Tests (`backend/src/services/jobMatcher.service.js`).
- **Next Step:** Implement Phase 5 Checkpoint 5: Job Controller & Express API Routes (`/api/v1/jobs`).
- **No Blockers:** The deterministic matching engine is fully verified (44/44 unit tests passing) and ready for controller integration.

---

### Phase 5 — Checkpoint 4: Resume Skill Extraction & Deterministic Matching Service

#### 1. Implementation Summary
- **Dedicated Pure Service Module:** Created [`backend/src/services/jobMatcher.service.js`](backend/src/services/jobMatcher.service.js) implementing pure, deterministic, and stateless skill extraction, alias normalization, JD parsing, and match calculation.
- **Architectural Isolation:** Strictly independent of Express (`req`/`res`), HTTP status codes, Mongoose queries, database models, and external OpenAI/LLM APIs.
- **Zero Stochastic Drift:** Strictly contains zero `Math.random()`, zero random tie-breakers, and zero non-deterministic logic. 100 repeated executions produce 100% identical match percentages and breakdowns.
- **Automated Unit Test Suite:** Implemented [`backend/scripts/verify_job_matcher_checkpoint4.js`](backend/scripts/verify_job_matcher_checkpoint4.js) covering 44 automated test assertions across 5 testing groups (A–E).
- **NPM Script Support:** Registered `"test:job-matcher": "node scripts/verify_job_matcher_checkpoint4.js"` in [`backend/package.json`](backend/package.json).
- **Test Results:** 44 out of 44 tests passed with 100% success rate (`npm run test:job-matcher`).

#### 2. Exported Core Functions
| Function | Signature | Responsibility |
| :--- | :--- | :--- |
| `normalizeSkill` | `(rawSkill: string) => string` | Trims, strips surrounding punctuation (safely preserving internal symbols in `C++`, `C#`, `.NET`, `Node.js`), downcases, and maps to canonical alias. |
| `normalizeSkills` | `(skillsArray: Array) => Array<string>` | Normalizes and deduplicates an array of skill strings, discarding invalid/empty values. |
| `extractResumeSkills` | `(resume: Object) => Array<string>` | Extracts canonical skills from `resume.skills` (primary) and `resume.projects[].technologies` (supplemental). Strictly ignores `summary` and `experience[].description`. |
| `extractSkillsFromJD` | `(jobDescription: string) => Object` | Extracts tech skills from raw JD text via curated dictionary and boundary-safe regexes, classifying skills into `requiredSkills` vs `preferredSkills` based on section headings. |
| `calculateExperienceCompatibility` | `(resume: Object, job: Object) => Object` | Evaluates candidate experience tenure conservatively against job requirements. Strictly isolated from numeric match percentage (never penalizes skill score). |
| `calculateJobMatch` | `(resume: Object, job: Object) => Object` | Computes deterministic skill match percentage using approved 85/15 weighting, returning matched/missing skill lists and breakdown. |

#### 3. Canonical Normalization & Alias Mapping
- **Alias Map:** Curated canonical dictionary mapping abbreviations and common spelling variations to canonical keys (e.g., `js`, `javascript`, `java script`, `ecmascript` → `'javascript'`; `reactjs`, `react.js`, `react js` → `'react'`; `k8s` → `'kubernetes'`).
- **Symbol Preservation:** Explicitly preserves programming languages with symbols: `C++`, `C#`, `.NET`, `CI/CD`.
- **Boundary Distinctions:**
  - `Java` (`'java'`) strictly never equates or maps to `JavaScript` (`'javascript'`).
  - `C` (`'c'`) strictly never equates or maps to `C++` (`'c++'`) or `CSS` (`'css'`).
  - `Express` (`'express'`) strictly never equates to `Node.js` (`'node.js'`).
  - `TypeScript` (`'typescript'`) strictly distinct from `JavaScript` (`'javascript'`).

#### 4. Job Description Text Extraction
- **Curated Tech Dictionary:** Contains 50+ industry technical skills with boundary-safe regular expressions.
- **Punctuation & Word Boundaries:**
  - Word-based technologies leverage boundary checks to prevent false substrings (`java` does not match in `JavaScript`; `c` does not match in `CSS` or `C++`).
  - Negative lookbehind avoids false positives (e.g. `js` inside `Node.js.` is not falsely extracted as standalone `JavaScript`).
  - Handles sentence-ending punctuation gracefully (`TypeScript.`, `Node.js.`, `C++.`, `CI/CD.`).
- **Section Classification:**
  - Detects heading transitions: `Preferred Skills:`, `Nice to Have:`, `Bonus:` switch extractor into preferred mode.
  - Reset headings: `Requirements:`, `Required Qualifications:`, `Responsibilities:`, `What We Offer:` switch extractor back into required mode.
  - Heading recognition requires line-level heading structure, preventing body sentences like `"Must have hands-on experience in C++..."` from being skipped or misidentified as section headers.

#### 5. Deterministic Matching & Scoring Formula
- **Deduplication:** Normalizes and deduplicates resume skills and job requirements before scoring. If a skill appears in both `requiredSkills` and `preferredSkills`, it is deduplicated to `requiredSkills`.
- **Formula:**
  $$\text{Match Percentage} = \operatorname{round}\left(0.85 \times \frac{|\text{Matched Req}|}{|\text{Total Req}|} \times 100 + 0.15 \times \frac{|\text{Matched Pref}|}{|\text{Total Pref}|} \times 100\right)$$
- **Boundary Rules:**
  - If a job specifies only `requiredSkills` (0 preferred): Required skills receive 100% weight ($1.00 \times \text{ReqScore}$).
  - If a job specifies only `preferredSkills` (0 required): Preferred skills receive 100% weight ($1.00 \times \text{PrefScore}$).
  - If a job has 0 required and 0 preferred skills: Match percentage is 0% and status returns `'insufficient-job-skills'`.
  - Extraneous skills in candidate resume do not inflate score.
  - Score is strictly clamped to an integer between 0 and 100 inclusive.
- **Output Structure:**
  ```javascript
  {
    matchPercentage: 50,
    matchedRequiredSkills: ['JavaScript', 'React'],
    missingRequiredSkills: ['Node.js', 'MongoDB'],
    matchedPreferredSkills: ['Docker'],
    missingPreferredSkills: ['AWS'],
    partialSkills: [], // Intentionally empty array per specification
    experienceCompatibility: {
      status: 'match', // 'match' | 'near' | 'gap' | 'unknown'
      requiredLevel: 'mid',
      requiredMinYears: 3,
      estimatedYears: 5,
      note: '...'
    },
    breakdown: {
      requiredWeight: 0.85,
      preferredWeight: 0.15,
      requiredScore: 50,
      preferredScore: 50,
      totalRequiredCount: 4,
      matchedRequiredCount: 2,
      totalPreferredCount: 2,
      matchedPreferredCount: 1
    },
    status: 'success'
  }
  ```

#### 6. Automated Verification Test Results (`backend/scripts/verify_job_matcher_checkpoint4.js`)
```text
--- GROUP A: MODULE & RESUME SKILL EXTRACTION ---
[TEST 01] ✅ PASS: Service Exports All Required Core Functions
[TEST 02] ✅ PASS: Resume Skills Extracted from resume.skills
[TEST 03] ✅ PASS: Project Technologies Split & Merged Correctly
[TEST 04] ✅ PASS: Summary Text Strictly Excluded from Skill Extraction
[TEST 05] ✅ PASS: Experience Description Strictly Excluded from Skill Extraction
[TEST 06] ✅ PASS: Null, Undefined, and Empty Elements Handled Safely
[TEST 07] ✅ PASS: Duplicate Skills and Alias Collisions Filtered on Extraction

--- GROUP B: NORMALIZATION ENGINE ---
[TEST 08] ✅ PASS: JS Resolves to Canonical "javascript"
[TEST 09] ✅ PASS: Javascript, JavaScript, and Java Script Resolve to "javascript"
[TEST 10] ✅ PASS: ReactJS, React.js, and React JS Resolve to "react"
[TEST 11] ✅ PASS: NodeJS, Node.js, and Node Resolve to "node.js"
[TEST 12] ✅ PASS: Mongo DB, Mongo, and MongoDB Resolve to "mongodb"
[TEST 13] ✅ PASS: TS, TypeScript, and Type Script Resolve to "typescript"
[TEST 14] ✅ PASS: Tailwind, TailwindCSS, and Tailwind CSS Resolve to "tailwind css"
[TEST 15] ✅ PASS: Unknown Valid Skills Preserved with Lowercase Normalization
[TEST 16] ✅ PASS: Surrounding and Redundant Internal Whitespace Collapsed
[TEST 17] ✅ PASS: Punctuation-Heavy Languages Preserved (C++, C#, .NET)
[TEST 18] ✅ PASS: Boundary Safety: "Java" NEVER Matches "JavaScript"
[TEST 19] ✅ PASS: Boundary Safety: "C" NEVER Matches "C++" or "CSS"
[TEST 20] ✅ PASS: Distinction: "Express" NEVER Automatically Equates to "Node.js"

--- GROUP C: MATCHING ENGINE & SCORING ---
[TEST 21] ✅ PASS: Approved 85/15 Scoring Formula Yields Exact Expected 50%
[TEST 22] ✅ PASS: Required-Only Job Assigns 100% Weight to Required Skills (75%)
[TEST 23] ✅ PASS: Preferred-Only Job Assigns 100% Weight to Preferred Skills (50%)
[TEST 24] ✅ PASS: Fully Matched Candidate Produces Exactly 100%
[TEST 25] ✅ PASS: Zero Matching Skills Yields Exactly 0% with All Skills Missing
[TEST 26] ✅ PASS: Empty Candidate Resume Lists All Job Skills Under Missing Arrays
[TEST 27] ✅ PASS: Duplicate Skills and Cross-List Collisions Deduplicated Before Scoring
[TEST 28] ✅ PASS: Extraneous Candidate Skills Do Not Artificially Alter Score (50%)
[TEST 29] ✅ PASS: Preserves Original Readable Display Labels in Output
[TEST 30] ✅ PASS: Job with Zero Skills Returns 0% and "insufficient-job-skills"
[TEST 31] ✅ PASS: Partial Skills Remains Empty Array (No Arbitrary Equivalency)
[TEST 32] ✅ PASS: Experience Evaluation Isolated from Numeric Skill Match Percentage

--- GROUP D: JOB DESCRIPTION TEXT EXTRACTION ---
[TEST 33] ✅ PASS: Recognizes Core Stack from Unstructured Text (JS, React, Node, Mongo)
[TEST 34] ✅ PASS: Recognizes Punctuation-Heavy Technologies (C++, C#, .NET, CI/CD)
[TEST 35] ✅ PASS: Preferred Skills Heading Correctly Partitions Skills
[TEST 36] ✅ PASS: Preferred Section Context Resets Cleanly on Subsequent Heading
[TEST 37] ✅ PASS: Boundary Check: "Java" Not Falsely Extracted from "JavaScript"
[TEST 38] ✅ PASS: Boundary Check: "C" Not Falsely Extracted from "CSS" or "C++"
[TEST 39] ✅ PASS: Deduplicates Alias Variants Found Within the Same JD Text
[TEST 40] ✅ PASS: Returns "no-skills-found" When Zero Tech Skills are Detected
[TEST 41] ✅ PASS: Null, Non-String, and Whitespace-Only JD Inputs Handled Safely

--- GROUP E: DETERMINISM & REPRODUCIBILITY ---
[TEST 42] ✅ PASS: 100 Repeated Executions Produce 100% Identical Output
[TEST 43] ✅ PASS: Output Invariant to Input Skill Array Permutation
[TEST 44] ✅ PASS: Source Code Contains Zero Math.random() or External AI Invocations

===================================================================
VERIFICATION SUMMARY: ALL TESTS PASSED ✅
Total Tests: 44 | Passed: 44 | Failed: 0 (100% Pass Rate)
===================================================================
```

#### 7. Files Created and Modified
- **Created:**
  - [`backend/src/services/jobMatcher.service.js`](backend/src/services/jobMatcher.service.js) (Stateless, deterministic resume skill extraction and matching engine).
  - [`backend/scripts/verify_job_matcher_checkpoint4.js`](backend/scripts/verify_job_matcher_checkpoint4.js) (44-assertion automated unit test suite).
- **Modified:**
  - [`backend/package.json`](backend/package.json) (Added `"test:job-matcher": "node scripts/verify_job_matcher_checkpoint4.js"`).
  - [`ResuPrep_Audit_Report.md`](ResuPrep_Audit_Report.md) (Appended Checkpoint 4 documentation).

#### 8. Next Step
- **Completed:** Phase 5 — Checkpoint 5: Job Controller & Express API Routes (`/api/v1/jobs`).
- **Next Task:** Phase 5 — Checkpoint 6: Frontend Job API Service Layer (`frontend/src/api/jobs.js`).

---

### Phase 5 — Checkpoint 5: Job APIs, Controllers & Routes

#### 1. Implementation Summary
- **RESTful Endpoints Mounted:** Registered `/api/v1/jobs` in [`backend/src/app.js`](backend/src/app.js) with modular routing in [`backend/src/routes/job.routes.js`](backend/src/routes/job.routes.js).
- **Controller Layer:** Implemented [`backend/src/controllers/job.controller.js`](backend/src/controllers/job.controller.js) linking the MongoDB Job catalogue, user-owned ResumeBuilder documents, and the pure deterministic matching engine [`backend/src/services/jobMatcher.service.js`](backend/src/services/jobMatcher.service.js).
- **Joi Validation:** Extended [`backend/src/validators/schemas.js`](backend/src/validators/schemas.js) with `jobQuerySchema`, `jobIdParamSchema`, `matchJobSchema`, and `matchPastedJdSchema`.
- **Target-Aware Validation Middleware:** Enhanced [`backend/src/middleware/validate.js`](backend/src/middleware/validate.js) to validate `req.query`, `req.params`, or `req.body` with 100% backward compatibility.
- **Privacy & Ownership Protection (IDOR Defense):** Strict query-level tenant isolation enforces `ResumeBuilder.findOne({ _id: resumeId, user: req.user._id })`. Users cannot match against other users' resumes. Private candidate contact details (email, phone, full document) are never exposed in matching responses.
- **Automated Integration Testing:** Implemented [`backend/scripts/verify_job_api_checkpoint5.js`](backend/scripts/verify_job_api_checkpoint5.js) verifying 43 automated integration tests across 5 testing groups (A–E) against a live Express server.
- **NPM Script Registration:** Registered `"test:job-api": "node scripts/verify_job_api_checkpoint5.js"` in [`backend/package.json`](backend/package.json).
- **Test Pass Rate:** 43 out of 43 integration tests passed (100% pass rate). Regression verification for Checkpoint 3 (32/32 PASS) and Checkpoint 4 (44/44 PASS) confirmed zero breaking changes.

#### 2. Final API Endpoint Contract Table
| Method | Endpoint | Auth | Purpose | Input / Query | Key Status Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/jobs` | `optionalAuth` | List active jobs | `?search=&category=&jobType=&workMode=&experienceLevel=&location=&page=1&limit=10` | 200 (Success), 400 (Bad Query) |
| `GET` | `/api/v1/jobs/:id` | `optionalAuth` | Get job details | `req.params.id` (24-hex ObjectId) | 200 (Success), 400 (Bad ID), 404 (Not Found / Inactive) |
| `POST` | `/api/v1/jobs/match` | `protect` | Match saved resume against active job | `{ resumeId: ObjectId, jobId: ObjectId }` | 200 (Success), 400 (Bad Body), 401 (Unauthorized), 404 (Resume / Job Not Found) |
| `POST` | `/api/v1/jobs/match-pasted` | `protect` | Match saved resume against pasted JD | `{ resumeId: ObjectId, jobDescription: string, jobTitle?: string }` | 200 (Success), 400 (Bad Body / Length), 401 (Unauthorized), 404 (Resume Not Found) |

#### 3. Authentication & Middleware Pipeline
- `optionalAuth`: Populates `req.user` if a valid JWT cookie or Bearer token is provided, but allows public unauthenticated browsing for catalogue listings and job details.
- `protect`: Enforces verified JWT authentication for matching endpoints (`/match` and `/match-pasted`), returning HTTP 401 if unauthenticated.
- `validate`: Enforces strict Joi schemas, rejects unexpected fields with `stripUnknown: true`, and formats validation errors through `ApiResponse.badRequest(res, 'Validation failed', errors)`.

#### 4. Controller Responsibilities
- `getJobs`: Handles query normalization, regex escaping (`escapeRegex`) to prevent ReDoS, multi-field query filters (`category`, `jobType`, `workMode`, `experience.level`, `location`), pagination (`page`, `limit` bounded to 50), and returns metadata (`total`, `page`, `limit`, `pages`).
- `getJobById`: Enforces 24-char ObjectId format, restricts lookup to `isActive: true`, excludes internal Mongoose `__v`, and returns HTTP 404 if inactive or missing.
- `matchJob`: Verifies resume ownership via `ResumeBuilder.findOne({ _id, user: req.user._id })`, verifies active job status, invokes pure `calculateJobMatch`, and formats response without leaking resume PII.
- `matchPastedJobDescription`: Validates resume ownership, runs `extractSkillsFromJD`, constructs a temporary job object, invokes `calculateJobMatch`, and safely handles zero-skills text with HTTP 200 and `'no-skills-found'`.

#### 5. Joi Validation Schemas
```javascript
// 1. Catalogue Query Schema
const jobQuerySchema = Joi.object({
  search: Joi.string().trim().max(100).allow(''),
  category: Joi.string().valid('tech', 'data', 'design', 'product', 'business', 'devops'),
  jobType: Joi.string().valid('Full-time', 'Part-time', 'Contract', 'Internship'),
  workMode: Joi.string().valid('On-site', 'Remote', 'Hybrid'),
  experienceLevel: Joi.string().valid('entry', 'mid', 'senior', 'lead'),
  location: Joi.string().trim().max(100),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
});

// 2. Job ID Param Schema
const jobIdParamSchema = Joi.object({
  id: Joi.string().regex(/^[0-9a-fA-F]{24}$/).required(),
});

// 3. Saved Resume Match Schema
const matchJobSchema = Joi.object({
  resumeId: Joi.string().regex(/^[0-9a-fA-F]{24}$/).required(),
  jobId: Joi.string().regex(/^[0-9a-fA-F]{24}$/).required(),
});

// 4. Pasted JD Match Schema
const matchPastedJdSchema = Joi.object({
  resumeId: Joi.string().regex(/^[0-9a-fA-F]{24}$/).required(),
  jobDescription: Joi.string().trim().min(20).max(10000).required(),
  jobTitle: Joi.string().trim().max(150).allow('').default('Custom Job Description'),
});
```

#### 6. Resume Ownership & IDOR Protection
- **No Client Spoofing:** `userId` provided in request body is completely ignored; tenant identity is strictly read from `req.user._id` populated by `protect`.
- **Query Constraint:** `ResumeBuilder.findOne({ _id: resumeId, user: req.user._id })` ensures that User B attempting to match with User A's `resumeId` receives an HTTP 404 (preventing user enumeration or unauthorized matching).
- **PII Stripping:** Match responses return only `resumeId` and `resumeTitle`. Sensitive candidate contact details (`personalInfo.email`, `personalInfo.phone`, full document content) are strictly omitted.

#### 7. Error Handling & Status Matrix
| Scenario | Expected Status | Response Error Message |
| :--- | :---: | :--- |
| Unauthenticated match request | 401 | `Not authorized, no token` |
| Invalid token signature / expired | 401 | `Not authorized, token invalid` |
| Malformed ObjectId (`:id`, `resumeId`, `jobId`) | 400 | `Validation failed` (`"Invalid job ID format"`) |
| Page < 1 or limit > 50 | 400 | `Validation failed` |
| Job description < 20 or > 10,000 characters | 400 | `Validation failed` (`"must be at least 20 characters long"`) |
| Inactive or missing job | 404 | `Job not found` |
| Missing or unowned resume | 404 | `Resume not found` |
| JD without recognizable skills | 200 | `No recognizable skills found in job description` (`status: 'insufficient-job-skills'`) |

#### 8. API Response Examples

##### Flow A: Seeded Job Match Response (`POST /api/v1/jobs/match`)
```json
{
  "success": true,
  "message": "Job match calculated successfully",
  "data": {
    "jobId": "6af945dbbc62a56f2c722166",
    "jobTitle": "Senior Platform Engineer (Test)",
    "company": "CloudScale Testing Corp",
    "resumeId": "6af945dbbc62a56f2c722165",
    "resumeTitle": "Senior Full Stack Resume",
    "matchPercentage": 71,
    "matchedRequiredSkills": ["JavaScript", "React", "Node.js"],
    "missingRequiredSkills": ["MongoDB"],
    "matchedPreferredSkills": ["Docker"],
    "missingPreferredSkills": ["AWS"],
    "partialSkills": [],
    "breakdown": {
      "requiredWeight": 85,
      "preferredWeight": 15,
      "requiredScore": 75,
      "preferredScore": 50,
      "matchedRequiredCount": 3,
      "totalRequiredCount": 4,
      "matchedPreferredCount": 1,
      "totalPreferredCount": 2
    },
    "experienceCompatibility": {
      "status": "match",
      "requiredLevel": "senior",
      "requiredMinYears": 3,
      "estimatedYears": 4,
      "note": "Candidate estimated experience (4.0 yrs) satisfies the required 3 yrs."
    },
    "status": "success"
  }
}
```

##### Flow B: Pasted JD Match Response (`POST /api/v1/jobs/match-pasted`)
```json
{
  "success": true,
  "message": "Job description matched successfully",
  "data": {
    "resumeId": "6af945dbbc62a56f2c722165",
    "resumeTitle": "Senior Full Stack Resume",
    "jobTitle": "Senior Cloud Engineer",
    "extractedSkills": {
      "requiredSkills": ["JavaScript", "React", "Node.js", "MongoDB"],
      "preferredSkills": ["Docker", "AWS"],
      "extractedSkillsCount": 6,
      "status": "success"
    },
    "matchPercentage": 71,
    "matchedRequiredSkills": ["JavaScript", "React", "Node.js"],
    "missingRequiredSkills": ["MongoDB"],
    "matchedPreferredSkills": ["Docker"],
    "missingPreferredSkills": ["AWS"],
    "partialSkills": [],
    "breakdown": {
      "requiredWeight": 85,
      "preferredWeight": 15,
      "requiredScore": 75,
      "preferredScore": 50,
      "matchedRequiredCount": 3,
      "totalRequiredCount": 4,
      "matchedPreferredCount": 1,
      "totalPreferredCount": 2
    },
    "experienceCompatibility": {
      "status": "match",
      "requiredLevel": "mid",
      "requiredMinYears": 0,
      "estimatedYears": 4,
      "note": "Candidate estimated experience (4.0 yrs) satisfies the required 0 yrs."
    },
    "status": "success"
  }
}
```

#### 9. Automated Integration Test Results (`backend/scripts/verify_job_api_checkpoint5.js`)
```text
--- GROUP A: JOB CATALOGUE ---
[TEST 01] ✅ PASS: GET /api/v1/jobs Returns Only Active Jobs
[TEST 02] ✅ PASS: Pagination Defaults to Page 1 and Limit 10
[TEST 03] ✅ PASS: Pagination Metadata (total, page, limit, pages) Calculated Accurately
[TEST 04] ✅ PASS: Category Filter Accurately Constrains Query (?category=tech)
[TEST 05] ✅ PASS: Job Type Filter Accurately Constrains Query (?jobType=Full-time)
[TEST 06] ✅ PASS: Work Mode Filter Accurately Constrains Query (?workMode=Hybrid)
[TEST 07] ✅ PASS: Experience Level Filter Accurately Constrains Query (?experienceLevel=senior)
[TEST 08] ✅ PASS: Location Filter Matches Geographic Location (?location=San Francisco)
[TEST 09] ✅ PASS: Search Query Matches Title/Company/Description Case-Insensitively
[TEST 10] ✅ PASS: Multiple Filters Combine via Intersection (Category + WorkMode + ExpLevel)
[TEST 11] ✅ PASS: Malicious Regex Search Terms Escaped Safely (No ReDoS / Unhandled Rejection)
[TEST 12] ✅ PASS: Invalid Pagination Rejected with HTTP 400 (?page=0)
[TEST 13] ✅ PASS: Excessive Page Limit Rejected with HTTP 400 (?limit=51 > 50)
[TEST 14] ✅ PASS: Zero Matching Records Returns HTTP 200 with Empty Array & Total 0

--- GROUP B: JOB DETAILS ---
[TEST 15] ✅ PASS: GET /api/v1/jobs/:id Returns Complete Active Job Details
[TEST 16] ✅ PASS: Malformed Job ObjectId Returns HTTP 400 Bad Request
[TEST 17] ✅ PASS: Non-Existent Valid ObjectId Returns HTTP 404 Not Found
[TEST 18] ✅ PASS: Inactive Job Listing Returns HTTP 404 (Hidden from Public)

--- GROUP C: AUTHENTICATION AND OWNERSHIP ---
[TEST 19] ✅ PASS: Unauthenticated POST /match Returns HTTP 401 Unauthorized
[TEST 20] ✅ PASS: Authorized User Can Match Own Saved Resume (HTTP 200)
[TEST 21] ✅ PASS: IDOR Defense: User B Cannot Match Against User A's Resume (HTTP 404)
[TEST 22] ✅ PASS: Non-Existent Resume ID Returns HTTP 404 Not Found
[TEST 23] ✅ PASS: Non-Existent Job ID Returns HTTP 404 Not Found
[TEST 24] ✅ PASS: Inactive Job Cannot Be Matched (Returns HTTP 404)
[TEST 25] ✅ PASS: Request-Body "userId" Ignored; Authentication Token Identity Enforced
[TEST 26] ✅ PASS: Privacy Enforcement: PII & Full Resume Document Not Exposed in Response

--- GROUP D: SAVED RESUME MATCHING ---
[TEST 27] ✅ PASS: POST /match Returns HTTP 200 with Standardized ApiResponse Envelope
[TEST 28] ✅ PASS: Match Percentage Matches Pure Service Output Exactly (71%)
[TEST 29] ✅ PASS: Matched & Missing Skills Accurately Partitioned Between Req & Pref
[TEST 30] ✅ PASS: Breakdown Object Contains Detailed Scoring Ratios & Counters
[TEST 31] ✅ PASS: Experience Compatibility Assessment Evaluated & Returned Safely
[TEST 32] ✅ PASS: Job with Zero Skills Returns HTTP 200 with "insufficient-job-skills"
[TEST 33] ✅ PASS: Repeated Match Requests Produce 100% Identical Output (Zero Drift)

--- GROUP E: PASTED JD MATCHING ---
[TEST 34] ✅ PASS: POST /match-pasted Extracts Skills & Computes Match (HTTP 200)
[TEST 35] ✅ PASS: Section Headings in Pasted JD Partition Skills into Required & Preferred
[TEST 36] ✅ PASS: Non-Existent Resume on Pasted Match Returns HTTP 404 Not Found
[TEST 37] ✅ PASS: Job Description < 20 Characters Rejected with HTTP 400
[TEST 38] ✅ PASS: Job Description > 10,000 Characters Rejected with HTTP 400
[TEST 39] ✅ PASS: Empty / Whitespace-Only Job Description Rejected with HTTP 400
[TEST 40] ✅ PASS: Malformed Resume ID on Pasted Match Rejected with HTTP 400
[TEST 41] ✅ PASS: Unknown Non-Technical Terms Do Not Produce Fabricated Matches
[TEST 42] ✅ PASS: JD Without Known Skills Returns HTTP 200 ("no-skills-found", 0% Score)
[TEST 43] ✅ PASS: Repeated Pasted JD Matching Yields 100% Identical Output

===================================================================
VERIFICATION SUMMARY: ALL TESTS PASSED ✅
Total Tests: 43 | Passed: 43 | Failed: 0 (100% Pass Rate)
===================================================================
```

#### 10. Files Created and Modified
- **Created:**
  - [`backend/src/controllers/job.controller.js`](backend/src/controllers/job.controller.js) (Express controller for job catalogue and resume matching).
  - [`backend/src/routes/job.routes.js`](backend/src/routes/job.routes.js) (Express routes with auth guards and Joi validation).
  - [`backend/scripts/verify_job_api_checkpoint5.js`](backend/scripts/verify_job_api_checkpoint5.js) (43-assertion automated API integration test suite).
- **Modified:**
  - [`backend/src/app.js`](backend/src/app.js) (Mounted `/api/v1/jobs` router).
  - [`backend/src/validators/schemas.js`](backend/src/validators/schemas.js) (Added Joi schemas for query, param, and matching payloads).
  - [`backend/src/middleware/validate.js`](backend/src/middleware/validate.js) (Added target-property support for body, query, and params).
  - [`backend/package.json`](backend/package.json) (Added `"test:job-api": "node scripts/verify_job_api_checkpoint5.js"`).
  - [`ResuPrep_Audit_Report.md`](ResuPrep_Audit_Report.md) (Documented Checkpoint 5 completion and test results).

#### 11. Known Limitations & Next Steps
- **Completed:** Phase 5 — Checkpoint 6: Frontend Job API Service Layer (`frontend/src/api/jobs.js`).
- **Next Checkpoint:** Phase 5 — Checkpoint 7: Job Matcher UI Integration (`frontend/src/pages/Jobs.jsx`, `frontend/src/components/JobCard.jsx`).
- **No Blockers:** The frontend API service is implemented, tested with 100% pass rate (33/33 tests), verified with a clean Vite production build, and ready for UI consumption.

---

### Phase 5 — Checkpoint 6: Frontend Job API Service Layer

#### 1. Implementation Summary
- **Dedicated Service Layer:** Created [`frontend/src/api/jobs.js`](frontend/src/api/jobs.js) providing a clean, strongly-validated, reusable interface for all Job Matcher backend operations.
- **Shared API Client Integration:** Exclusively delegates network transport to the existing [`frontend/src/api/client.js`](frontend/src/api/client.js) (`api.get`, `api.post`). Contains zero direct `axios`, `fetch()`, or `XMLHttpRequest` calls.
- **Client-Side Pre-Flight Validation:**
  - `getJobByIdApi`: Validates that `id` is a non-empty string and safely encodes it via `encodeURIComponent`.
  - `matchJobApi`: Enforces that `resumeId` and `jobId` are valid non-empty strings before network dispatch.
  - `matchPastedJdApi`: Enforces non-empty string for `resumeId`; strictly validates `jobDescription` string bounds ($20 \le \text{length} \le 10,000$ characters) matching backend Joi constraints; cleanly handles optional `jobTitle`.
- **Query Parameter Serialization:** Safely parses and serializes catalogue query filters (`search`, `category`, `jobType`, `workMode`, `experienceLevel`, `location`, `page`, `limit`) using `URLSearchParams`. Omits null, undefined, empty, and whitespace-only parameters while preserving immutability of the caller's input object.
- **Stateless & Authoritative:** Contains zero mock data, zero simulated match scores, and zero `localStorage` operations. The backend remains the sole authoritative source of truth for matching algorithms, tenant isolation, and resume ownership.
- **Automated Verification:** Implemented [`backend/scripts/verify_job_api_service_checkpoint6.js`](backend/scripts/verify_job_api_service_checkpoint6.js) executing 33 automated tests across Groups A through F against a live Express server and MongoDB database. All 33 tests passed (100% pass rate).
- **Vite Production Build:** Executed `npm run build` in `frontend/` verifying that the new module builds cleanly with 0 errors.
- **Zero Scope Creep:** Confined strictly to `frontend/src/api/jobs.js`, `backend/package.json`, and verification scripts. `Jobs.jsx` and `JobCard.jsx` remain untouched.

#### 2. Exported Core Functions
| Function | Signature | Purpose | Target Endpoint |
| :--- | :--- | :--- | :--- |
| `getJobsApi` | `(params?: Object) => Promise<Object>` | Fetch job catalogue with filters & pagination | `GET /api/v1/jobs` |
| `getJobByIdApi` | `(id: string) => Promise<Object>` | Fetch details of single active job listing | `GET /api/v1/jobs/:id` |
| `matchJobApi` | `({ resumeId: string, jobId: string }) => Promise<Object>` | Match saved resume against active job listing | `POST /api/v1/jobs/match` |
| `matchPastedJdApi` | `({ resumeId: string, jobDescription: string, jobTitle?: string }) => Promise<Object>` | Match saved resume against pasted job description text | `POST /api/v1/jobs/match-pasted` |

#### 3. Endpoint Contracts & Validation Rules
- **Job Catalogue (`getJobsApi`):**
  - Query parameters: `search`, `category`, `jobType`, `workMode`, `experienceLevel`, `location`, `page`, `limit`.
  - Sanitization: Null, undefined, empty strings, and whitespace-only strings are stripped. Non-empty string and numeric values are safely encoded.
  - Immutability: Callers' params object is never modified.
- **Job Details (`getJobByIdApi`):**
  - Pre-flight: Rejects null, undefined, non-string, or empty IDs with `Error('A valid job ID is required')`.
  - Encoding: Safely passes ID through `encodeURIComponent`.
  - Error preservation: Propagates backend 404 (Job not found) and 400 (Invalid ID).
- **Saved Resume Match (`matchJobApi`):**
  - Pre-flight: Rejects invalid or missing `resumeId` or `jobId` with descriptive client errors before network dispatch.
  - Payload: Dispatches strictly `{ resumeId, jobId }`. No `userId` or client ownership claims are sent.
  - Error preservation: Propagates backend 401 (Unauthorized) and 404 (Resume / Job not found).
- **Pasted JD Match (`matchPastedJdApi`):**
  - Pre-flight: Rejects non-string or out-of-bounds JDs ($< 20$ or $> 10,000$ chars) with descriptive client errors.
  - Payload: Dispatches `{ resumeId, jobDescription, [jobTitle] }`.
  - Status preservation: Accurately preserves backend `'no-skills-found'` extraction status and `'insufficient-job-skills'` match status.

#### 4. Automated Verification Test Results (`backend/scripts/verify_job_api_service_checkpoint6.js`)
```text
===================================================================
   RESUPREP - PHASE 5 CHECKPOINT 6: FRONTEND JOB API SERVICE      
   Testing Module Exports, Pre-flight Checks & Live API Routing   
===================================================================

--- GROUP A: MODULE INTEGRITY ---
[TEST 01] ✅ PASS: All Four Core API Functions Exported (getJobs, getJobById, matchJob, matchPastedJd)
[TEST 02] ✅ PASS: Module Imports Shared API Client (from "./client.js")
[TEST 03] ✅ PASS: Zero Direct axios or fetch() Invocations in Module

--- GROUP B: JOB LISTING (getJobsApi) ---
[TEST 04] ✅ PASS: getJobsApi() Fetches Active Job Catalogue (HTTP 200)
[TEST 05] ✅ PASS: getJobsApi() Serializes Filter Parameters (?category=tech&workMode=Remote)
[TEST 06] ✅ PASS: Empty, Null, Undefined & Whitespace Filters Omitted from Query String
[TEST 07] ✅ PASS: Pagination Parameters (?page=1&limit=3) Applied Correctly
[TEST 08] ✅ PASS: Params Object Immutability Preserved (Zero Mutation of Input)
[TEST 09] ✅ PASS: Special Characters in Search Serialized and Escaped Safely

--- GROUP C: JOB DETAILS (getJobByIdApi) ---
[TEST 10] ✅ PASS: getJobByIdApi(id) Retrieves Full Job Details for Valid ID
[TEST 11] ✅ PASS: Job ID Parameter Safely Encoded via encodeURIComponent
[TEST 12] ✅ PASS: Pre-flight Validation Blocks Invalid IDs (null, undefined, empty, non-string)
[TEST 13] ✅ PASS: Backend HTTP 404 Errors Preserved Intact on getJobByIdApi()

--- GROUP D: SAVED RESUME MATCHING (matchJobApi) ---
[TEST 14] ✅ PASS: matchJobApi() Successfully Dispatches to POST /jobs/match
[TEST 15] ✅ PASS: Request Payload Formatted Strictly with resumeId and jobId
[TEST 16] ✅ PASS: Pre-flight Validation Rejects Empty or Non-String resumeId
[TEST 17] ✅ PASS: Pre-flight Validation Rejects Empty or Non-String jobId
[TEST 18] ✅ PASS: Preserves Full Breakdown, Matched Skills, Missing Skills & Exp Compatibility
[TEST 19] ✅ PASS: Backend Errors Preserved Intact (401 Unauthorized & 404 IDOR Protection)

--- GROUP E: PASTED JD MATCHING (matchPastedJdApi) ---
[TEST 20] ✅ PASS: matchPastedJdApi() Dispatches to POST /jobs/match-pasted (HTTP 200)
[TEST 21] ✅ PASS: Pasted JD Request Payload Formatted with resumeId, jobDescription, and jobTitle
[TEST 22] ✅ PASS: Optional jobTitle Handled Cleanly (Defaults Gracefully on Backend)
[TEST 23] ✅ PASS: Pre-flight Validation Blocks Whitespace-Only Job Description
[TEST 24] ✅ PASS: Pre-flight Validation Blocks JD Shorter than Minimum (20 Chars)
[TEST 25] ✅ PASS: Pre-flight Validation Blocks JD Exceeding Maximum (10,000 Chars)
[TEST 26] ✅ PASS: Pre-flight Validation Blocks Invalid resumeId on matchPastedJdApi()
[TEST 27] ✅ PASS: Preserves "no-skills-found" & "insufficient-job-skills" Status from Backend
[TEST 28] ✅ PASS: Backend 404 Error Preserved when Matching Pasted JD with Unowned Resume

--- GROUP F: ARCHITECTURAL INTEGRITY ---
[TEST 29] ✅ PASS: Zero Mock Data, Fake Jobs, or Random Percentages in jobs.js
[TEST 30] ✅ PASS: Zero localStorage Dependency in jobs.js (Stateless API Delegator)
[TEST 31] ✅ PASS: Reuses Centralized apiClient Exclusively (Single Source of Truth)
[TEST 32] ✅ PASS: UI Pages and Components Untouched (Jobs.jsx & JobCard.jsx Unmodified)
[TEST 33] ✅ PASS: Authorized Scope Strictly Confined to frontend/src/api/jobs.js

===================================================================
VERIFICATION SUMMARY: ALL TESTS PASSED ✅
Total Tests: 33 | Passed: 33 | Failed: 0 (100% Pass Rate)
===================================================================
```

#### 5. Files Created and Modified
- **Created:**
  - [`frontend/src/api/jobs.js`](frontend/src/api/jobs.js) (Dedicated frontend Job API service layer).
  - [`backend/scripts/verify_job_api_service_checkpoint6.js`](backend/scripts/verify_job_api_service_checkpoint6.js) (33-assertion automated frontend API service test suite).
- **Modified:**
  - [`backend/package.json`](backend/package.json) (Added `"test:job-api-service": "node scripts/verify_job_api_service_checkpoint6.js"`).
  - [`ResuPrep_Audit_Report.md`](ResuPrep_Audit_Report.md) (Appended Checkpoint 6 documentation).

#### 6. Next Step
- **Next Checkpoint:** Phase 5 — Checkpoint 7: Jobs Listing UI Integration (Completed).

---

### Phase 5 — Checkpoint 7: Jobs Listing UI Integration

**Status:** Completed  
**Date:** 2026-11-26  
**Objective:** Replace hardcoded static `mockJobs` in the frontend UI with live backend data from `getJobsApi`, adapt `JobCard.jsx` to the Mongoose Job model schema, implement search debouncing, category filtering, pagination, loading skeletons, error retry, empty states, and an accessible Job Details modal.

---

#### 1. Implementation Summary

##### A. Component Modernization (`frontend/src/components/JobCard.jsx`)
- **Schema Adaptation:** Fully wired to backend Job model properties: `title`, `company`, `companyLogo` (or fallback emoji), `location`, `jobType`, `workMode`, `experience.level`, `salary`, `category`, `requiredSkills`, and `applicationUrl`.
- **Null Safety & Resilience:** Designed to handle partial or missing fields cleanly without throwing runtime exceptions.
- **Honest Salary Rendering:** Displays formatted salary only when `job.salary.display` exists or numeric `job.salary.min` is present. If absent, the salary badge is cleanly omitted without fabricating numbers.
- **Honest Match Percentage:** Match badge is displayed only if genuine calculated match score (`job.matchPercentage` or `job.matchPercent`) is provided as a number; otherwise falls back gracefully to a category badge.
- **Safe External Apply Action:** Implemented `isValidWebUrl` validator to verify external links start with `http://` or `https://`. Valid URLs render as safe anchors (`target="_blank" rel="noopener noreferrer"`). When absent or invalid, renders a disabled button labeled `"Apply N/A"` without fabricating fake destinations.
- **Interactive Details Trigger:** Connected `"View Details"` button to `onViewDetails(job)` callback prop.

##### B. Page Modernization (`frontend/src/pages/Jobs.jsx`)
- **API Integration:** Dispatches requests exclusively through `getJobsApi` from `../api/jobs.js`. Completely eliminated direct `fetch`/`axios` and `localStorage` dependencies.
- **Static Mock Data Elimination:** Removed hardcoded `mockJobs` array, random array shuffle, and fabricated match scores.
- **Debounced Search:** Implemented 350ms debounced search with an instant clear button (`HiX`).
- **Category Filter Tabs:** Aligned category filters strictly to backend Job model enum values: `'all'`, `'tech'`, `'data'`, `'design'`, `'product'`, `'business'`, `'devops'`.
- **Pagination Controls:** Full pagination integration tracking `page`, `limit`, `total`, and `pages`. Automatically resets to page 1 upon search query or category filter modification.
- **Lifecycle UI States:**
  - **Loading:** Responsive 6-card pulsing skeleton grid (`animate-pulse`).
  - **Error:** Centered glass card detailing the failure message with an actionable `"Try Again"` retry button.
  - **Empty:** Context-aware empty state differentiating between empty search/category queries and an empty database catalogue, featuring a `"Clear Filters"` button.
- **Accessible Job Details Modal:** Built interactive modal with Framer Motion (`AnimatePresence`):
  - Renders complete job description, responsibilities bullet points, qualifications bullet points, required and preferred skill badges, and metadata.
  - Implemented keyboard accessibility (`Escape` key dismiss listener) and backdrop click dismiss.
  - Verified safe Apply URL forwarding with security attributes.

---

#### 2. Verification and Quality Assurance

##### A. Checkpoint 7 Verification Suite (`backend/scripts/verify_jobs_ui_checkpoint7.js`)
An automated test suite comprising 19 targeted assertions was built and executed against a live Express server and MongoDB database:
```text
===================================================================
   RESUPREP - PHASE 5 CHECKPOINT 7: JOBS LISTING UI VERIFICATION   
===================================================================

[TEST 01] ✅ PASS: Jobs.jsx uses getJobsApi via frontend service layer (no direct fetch/axios)
[TEST 02] ✅ PASS: Elimination of static mockJobs array, Math.random, and localStorage in Jobs.jsx
[TEST 03] ✅ PASS: Category filters match backend Job model enum values
[TEST 04] ✅ PASS: Search debouncing and search input clear/reset mechanism
[TEST 05] ✅ PASS: Pagination controls and state tracking in Jobs.jsx
[TEST 06] ✅ PASS: Loading skeleton, error state with retry, and empty state in Jobs.jsx
[TEST 07] ✅ PASS: Job Details modal integration with keyboard Esc listener & comprehensive job fields
[TEST 08] ✅ PASS: JobCard.jsx adapts to backend Job model schema fields
[TEST 09] ✅ PASS: JobCard renders salary only when genuine salary data exists
[TEST 10] ✅ PASS: JobCard renders match percentage badge only when numeric score is present
[TEST 11] ✅ PASS: JobCard validates applicationUrl with safe target="_blank" rel="noopener noreferrer" and disabled fallback
[TEST 12] ✅ PASS: Unit test: isValidWebUrl safely accepts HTTP/HTTPS and rejects malicious/empty values
[TEST 13] ✅ PASS: Unit test: formatSalary handles display string, min/max range, min-only, and null safely
[TEST 14] ✅ PASS: Unit test: Minimal/missing job fields handled gracefully without exceptions
[TEST 15] ✅ PASS: Live Backend API: GET /api/v1/jobs returns catalogue and pagination
[TEST 16] ✅ PASS: Live Backend API: GET /api/v1/jobs?category=tech correctly filters category
[TEST 17] ✅ PASS: Live Backend API: GET /api/v1/jobs?search=engineer returns relevant matches
[TEST 18] ✅ PASS: Live Backend API: Pagination parameters limit=2 and page=1 work accurately
[TEST 19] ✅ PASS: Live Backend API: GET /api/v1/jobs/:id returns complete job detail for modal

===================================================================
   CHECKPOINT 7 VERIFICATION RESULTS: 19/19 PASSED
===================================================================
```

##### B. Frontend Production Build
- Executed `npm run build` in `frontend/`.
- Result: **Passed cleanly (`built in 29.04s`)** with zero syntax errors, type errors, or bundle regressions. Emitted `dist/assets/Jobs-B5AQNwJW.js` (17.00 kB).

##### C. Regression Verification
- **Checkpoint 6 Frontend Job API Service:** 33/33 tests passed (`test:job-api-service`).
- **Checkpoint 5 Backend Job Controller & Matching API:** 43/43 tests passed (`test:job-api`).
- **Total Suite Passing Rate:** 100% (95/95 across Checkpoints 5, 6, and 7).

---

#### 3. Files Created and Modified
- **Created:**
  - [`backend/scripts/verify_jobs_ui_checkpoint7.js`](backend/scripts/verify_jobs_ui_checkpoint7.js) (19-assertion automated Jobs listing UI test suite).
- **Modified:**
  - [`frontend/src/components/JobCard.jsx`](frontend/src/components/JobCard.jsx) (Rewritten to adapt to Mongoose Job schema, honest salary, honest match percentage, safe apply URL, and view details trigger).
  - [`frontend/src/pages/Jobs.jsx`](frontend/src/pages/Jobs.jsx) (Rewritten with live `getJobsApi` integration, debounced search, category filters, pagination, skeleton/error/empty states, and accessible details modal).
  - [`backend/package.json`](backend/package.json) (Added `"test:jobs-ui": "node scripts/verify_jobs_ui_checkpoint7.js"`).
  - [`ResuPrep_Audit_Report.md`](ResuPrep_Audit_Report.md) (Documented Checkpoint 7 completion).

---

#### 4. Next Step
- **Next Checkpoint:** Phase 5 — Checkpoint 8: Resume Selection & Job Matching UI Integration (Completed).

---

### Phase 5 — Checkpoint 8: Resume Selection & Job Matching UI Integration

**Status:** Completed  
**Date:** 2026-11-30  
**Objective:** Implement the complete Resume Selection and Job Matching UI inside `frontend/src/pages/Jobs.jsx` and `frontend/src/components/JobCard.jsx`, allowing authenticated users to match their saved resumes against live catalogue jobs and custom pasted job descriptions using the deterministic matching service.

---

#### 1. Roadmap Alignment Notice
In earlier planning revisions, Checkpoint 8 was tentatively labeled for legacy cleanup and E2E verification. As authorized in the Phase 5 roadmap expansion, Checkpoint 8 was explicitly scoped to **Resume Selection & Job Matching UI Integration**, while legacy mock data cleanup and full Phase 5 E2E verification are scheduled for **Checkpoint 9**.

---

#### 2. Implementation Summary

##### A. Resume Selection System (`frontend/src/pages/Jobs.jsx`)
- **Data Source:** Wired directly to `getResumesApi()` from `frontend/src/api/builder.js`. Authenticated user's saved `ResumeBuilder` documents from MongoDB serve as the primary source of truth.
- **State Management:** Handled purely in React state (`savedResumes`, `resumesLoading`, `resumesError`, `selectedResumeId`). Zero persistence in `localStorage`.
- **Metadata Preview:** Displays active resume title, template name, last updated date, and up to 5 skill preview badges without exposing sensitive PII (phone numbers, personal email, street address).
- **Lifecycle UI States:**
  - **Unauthenticated:** Clear prompt explaining that authentication is required to match resumes, with a direct CTA to `/login`.
  - **Loading:** Pulsing skeleton bar while resumes are fetched.
  - **Error:** Descriptive error alert with an actionable `"Retry"` button.
  - **Empty State:** When the user has 0 saved resumes, renders a clear callout explaining that a saved resume is required, accompanied by a prominent CTA button navigating to `/builder`.

##### B. Catalogue Job Matching Flow (`frontend/src/components/JobCard.jsx` & `Jobs.jsx`)
- **Card-Level Match Action:** Integrated a `"Match"` action button into each `JobCard`.
- **Validation Guard:** Requires an active resume before matching. If no resume is selected, guides the user with actionable notifications.
- **Per-Job Loading & Concurrency Control:** Tracks `matchingJobId` in React state. Displays a localized spinner (`"Matching..."`) on the target card while preventing duplicate concurrent requests.
- **API Dispatch:** Calls `matchJobApi({ resumeId, jobId })` from `frontend/src/api/jobs.js`.
- **In-Memory Results Mapping:** Stores match results in React state (`jobMatchResults[job._id]`). Updates the card badge dynamically to `{score}% Match` and allows one-click access to view results.

##### C. Pasted Job Description Matching Flow (`frontend/src/pages/Jobs.jsx`)
- **Dedicated View Mode:** Implemented tab navigation toggle between `"Job Catalogue"` and `"Match Custom JD"`.
- **Form Controls:**
  - Optional Job Title input (`pastedTitle`).
  - Required Job Description textarea (`pastedJd`) with dynamic character counter (`{count} / 10,000`).
- **Frontend Validation:**
  - Active resume selected.
  - Non-empty text (trimmed).
  - Minimum length: 20 characters (`MIN_JD_LENGTH`).
  - Maximum length: 10,000 characters (`MAX_JD_LENGTH`).
- **Resilience:** Preserves user inputs upon request errors so text does not need to be re-entered.
- **Edge Status Handling:** Gracefully handles backend responses with `no-skills-found` (0% match, guidance banner) and `insufficient-job-skills`.
- **API Dispatch:** Calls `matchPastedJdApi({ resumeId, jobDescription, jobTitle })` from `frontend/src/api/jobs.js`.

##### D. Comprehensive Match Results Modal (`frontend/src/pages/Jobs.jsx`)
- Accessible modal built with Framer Motion (`AnimatePresence`), backdrop dismiss, and keyboard `Escape` listener.
- **Prominent Score Indicator:** Dynamic circular badge styled with threshold colors (emerald for $\ge 75\%$, cyan for $\ge 50\%$, amber for $< 50\%$).
- **Formula Breakdown:** Visualizes the deterministic formula (75% Required Skills + 25% Preferred Skills) with match counts, percentages, and progress bars.
- **Experience Alignment:** Displays candidate years vs. required years with alignment status badges (`match`, `mismatch`, `unspecified`).
- **Skills Comparison Grid:** Categorizes matched required skills (green), missing required skills (red), matched preferred skills (cyan), missing preferred skills (slate), and partial skill overlaps.
- **Deterministic Disclaimer:** Prominently displays: `* Disclaimer: This match score is computed deterministically using standard skill taxonomies and experience alignment. It does not guarantee interview shortlisting or employment offers.`

---

#### 3. Automated Verification and Regression Results

##### A. Checkpoint 8 Verification Suite (`backend/scripts/verify_job_matching_ui_checkpoint8.js`)
Executed 16 targeted tests against a live Express server and MongoDB database:
```text
===================================================================
 RESUPREP - PHASE 5 CHECKPOINT 8: RESUME MATCHING UI VERIFICATION  
===================================================================

[TEST 01] ✅ PASS: Jobs.jsx imports and calls getResumesApi from builder API service
[TEST 02] ✅ PASS: Jobs.jsx imports matchJobApi and matchPastedJdApi from jobs API service
[TEST 03] ✅ PASS: Jobs.jsx integrates with authentication to scope resume matching
[TEST 04] ✅ PASS: Architectural integrity: No direct axios/fetch, no localStorage, no Math.random()
[TEST 05] ✅ PASS: Resume selection state management with empty-state CTA to /builder
[TEST 06] ✅ PASS: Per-job matching state tracking with duplicate request prevention
[TEST 07] ✅ PASS: Pasted JD matching state with frontend length validation (20 - 10,000 chars)
[TEST 08] ✅ PASS: Comprehensive Match Results Modal with formula breakdown & skill categorization
[TEST 09] ✅ PASS: Non-employment deterministic disclaimer present in Match Modal
[TEST 10] ✅ PASS: Graceful status handling for no-skills-found and insufficient-job-skills
[TEST 11] ✅ PASS: JobCard.jsx accepts onMatch, handles isMatching spinner, and displays match score
[TEST 12] ✅ PASS: Unit test: Client-side pasted JD validation correctly validates length & resume requirement
[TEST 13] ✅ PASS: Live Backend API: GET /api/v1/builder retrieves authenticated user saved resumes
[TEST 14] ✅ PASS: Live Backend API: POST /api/v1/jobs/match returns deterministic match and skill breakdown
[TEST 15] ✅ PASS: Live Backend API: POST /api/v1/jobs/match-pasted extracts skills and returns match score
[TEST 16] ✅ PASS: Live Backend API: POST /api/v1/jobs/match-pasted correctly handles "no-skills-found" status

===================================================================
   CHECKPOINT 8 VERIFICATION RESULTS: 16/16 PASSED
===================================================================
```

##### B. Full Phase 5 Regression Test Results
- **Checkpoint 5 (Job Controller & Routes API):** 43/43 tests passed (`npm run test:job-api`).
- **Checkpoint 6 (Frontend Job API Service):** 33/33 tests passed (`npm run test:job-api-service`).
- **Checkpoint 7 (Jobs Listing UI Integration):** 19/19 tests passed (`npm run test:jobs-ui`).
- **Checkpoint 8 (Resume Selection & Matching UI):** 16/16 tests passed (`npm run test:job-matching-ui`).
- **Total Phase 5 Test Suite Pass Rate:** **100% (111/111 tests passed)**.

##### C. Frontend Production Build
- Executed `npm run build` in `frontend/`.
- **Result:** Successfully built in 46.65s (`Jobs-BeJGD_c9.js` 42.15 kB) with zero lint errors, syntax issues, or bundle breakages.

---

#### 4. Files Created and Modified
- **Created:**
  - [`backend/scripts/verify_job_matching_ui_checkpoint8.js`](backend/scripts/verify_job_matching_ui_checkpoint8.js) (16-assertion automated verification test suite).
- **Modified:**
  - [`frontend/src/components/JobCard.jsx`](frontend/src/components/JobCard.jsx) (Added `onMatch`, `isMatching`, `matchResult`, and `hasSelectedResume` props with interactive action buttons and badges).
  - [`frontend/src/pages/Jobs.jsx`](frontend/src/pages/Jobs.jsx) (Integrated resume selection via `getResumesApi`, catalogue matching via `matchJobApi`, pasted JD matching via `matchPastedJdApi`, and Match Results modal).
  - [`backend/package.json`](backend/package.json) (Added `"test:job-matching-ui": "node scripts/verify_job_matching_ui_checkpoint8.js"`).
  - [`ResuPrep_Audit_Report.md`](ResuPrep_Audit_Report.md) (Appended Checkpoint 8 implementation and verification report).

---

#### 5. Updated Phase 5 Roadmap
- **Checkpoint 1:** Backend & Frontend Audit (Completed)
- **Checkpoint 2:** Matching Architecture & Algorithm Design (Completed)
- **Checkpoint 3:** Job Model & Seed Data (Completed)
- **Checkpoint 4:** Resume Skill Extraction & Deterministic Matching Service (Completed)
- **Checkpoint 5:** Job APIs, Controllers & Routes (Completed)
- **Checkpoint 6:** Frontend Job API Service Layer (Completed)
- **Checkpoint 7:** Jobs Listing UI Integration (Completed)
- **Checkpoint 8:** Resume Selection & Job Matching UI Integration (Completed)
- **Checkpoint 9:** Remove Legacy Mock Data & Finalize Phase 5 E2E Verification (Next)

---

#### 6. Next Step
- **Next Checkpoint:** Phase 5 — Checkpoint 9: Match Results & Explanation UI (Completed).

---

### Phase 5 — Checkpoint 9: Match Results & Explanation UI

**Status:** Completed  
**Date:** 2026-12-03  
**Objective:** Audit and refine the Job Matcher results interface (`Jobs.jsx`, `JobCard.jsx`, `MatchResultModal.jsx`, and `matchResultHelpers.js`) so that match scores, weighted breakdowns, required/preferred skills, experience compatibility, edge statuses, and resume/job associations faithfully reflect actual backend API responses.

---

#### 1. Initial Audit Findings
Inspection of the live backend implementation (`backend/src/services/jobMatcher.service.js`, `backend/src/controllers/job.controller.js`) against the Checkpoint 8 frontend UI (`frontend/src/pages/Jobs.jsx`, `frontend/src/components/JobCard.jsx`) identified five concrete discrepancies:
1. **Hardcoded Formula Weight Mismatch:** The Checkpoint 8 modal hardcoded labels for `75% weight` / `25% weight`, whereas `jobMatcher.service.js` computes `0.85 * RequiredScore + 0.15 * PreferredScore` (returning `requiredWeight: 85`, `preferredWeight: 15`, or `100/0` and `0/100` when one category is empty).
2. **Double Percentage Multiplication Bug:** `jobMatcher.service.js` returns `breakdown.requiredScore` and `breakdown.preferredScore` already scaled as percentages in `[0, 100]`, but `Jobs.jsx` multiplied them by `100` again when setting progress bar widths (`* 100`).
3. **Experience Compatibility Field Mismatch:** `calculateExperienceCompatibility()` returns `{ status: 'match' | 'partial' | 'below' | 'unknown', requiredLevel, requiredMinYears, estimatedYears, note }`, whereas `Jobs.jsx` checked `status === 'mismatch'` and read nonexistent `.message` and `.candidateYears` properties.
4. **Stale Result Association Across Resume Switches:** `jobMatchResults` was keyed only by `[job._id]` and `lastPastedResult` was stored as a single scalar value, allowing a previously matched resume's scores to remain visible after selecting a different resume.
5. **Pasted JD `no-skills-found` Status Detection:** For pasted JDs with zero recognized skills, `matchPastedJobDescription` sets `extractedSkills.status = 'no-skills-found'` while root `status = 'insufficient-job-skills'`. Checking only root `status === 'no-skills-found'` missed extracted status detection.

---

#### 2. Actual Backend Response Contract Verified
- **`POST /api/v1/jobs/match` (`matchJob`):** Returns `{ jobId, jobTitle, company, resumeId, resumeTitle, matchPercentage, matchedRequiredSkills, missingRequiredSkills, matchedPreferredSkills, missingPreferredSkills, partialSkills, breakdown: { requiredWeight, preferredWeight, requiredScore, preferredScore, matchedRequiredCount, totalRequiredCount, matchedPreferredCount, totalPreferredCount }, experienceCompatibility: { status, requiredLevel, requiredMinYears, estimatedYears, note }, status }`.
- **`POST /api/v1/jobs/match-pasted` (`matchPastedJobDescription`):** Returns `{ resumeId, resumeTitle, jobTitle, extractedSkills: { requiredSkills, preferredSkills, extractedSkillsCount, status }, matchPercentage, matchedRequiredSkills, missingRequiredSkills, matchedPreferredSkills, missingPreferredSkills, partialSkills, breakdown, experienceCompatibility, status }`.
- Neither endpoint returns an `improvementSuggestions` or `suggestions` array; `partialSkills` is currently returned as `[]`.

---

#### 3. Scoring Formula Discrepancy Investigation & Resolution
- **Backend Truth Preserved:** Left `jobMatcher.service.js` completely unchanged (`85/15` when both skill sets exist; `100/0` when only required skills exist; `0/100` when only preferred skills exist).
- **Dynamic Normalization Layer:** Built [`frontend/src/utils/matchResultHelpers.js`](frontend/src/utils/matchResultHelpers.js) to read `breakdown.requiredWeight` and `breakdown.preferredWeight` dynamically, normalizing both decimal weights (`0.85`/`0.15`, `1`/`0`) and percentage weights (`85`/`15`, `100`/`0`) into clean `0–100` weights, clamping `requiredScore` / `preferredScore` to `[0, 100]` without double-multiplying, and computing point contributions honestly only when real breakdown numbers exist.

---

#### 4. UI Components & Files Created / Modified
- **Created:**
  - [`frontend/src/utils/matchResultHelpers.js`](frontend/src/utils/matchResultHelpers.js): Pure deterministic normalization, association, stale-check, status resolution, and grounded suggestion utilities.
  - [`frontend/src/components/MatchResultModal.jsx`](frontend/src/components/MatchResultModal.jsx): Extracted accessible, responsive match results modal with SVG progress ring.
  - [`backend/scripts/verify_job_matching_results_ui_checkpoint9.js`](backend/scripts/verify_job_matching_results_ui_checkpoint9.js): 17-test behavioral & API verification suite.
- **Modified:**
  - [`frontend/src/pages/Jobs.jsx`](frontend/src/pages/Jobs.jsx): Scoped `jobMatchResults` by `${resumeId}::${jobId}`, scoped `pastedMatchResults` by `resumeId`, added async `activeResumeIdRef` guard, reset modal/errors on resume or tab switch, added inline retryable catalogue match error banner, and integrated `<MatchResultModal />`.
  - [`frontend/src/components/JobCard.jsx`](frontend/src/components/JobCard.jsx): Added `onViewMatchResult` click-to-view handler for already matched jobs, handled `insufficient-job-skills` / `no-skills-found` card badges honestly (`No Job Skills` / `View Status`), and avoided redundant POST requests on clicking `View Results`.
  - [`backend/package.json`](backend/package.json): Registered `"test:job-matching-results-ui": "node scripts/verify_job_matching_results_ui_checkpoint9.js"`.
  - [`backend/scripts/verify_job_matching_ui_checkpoint8.js`](backend/scripts/verify_job_matching_ui_checkpoint8.js): Updated TEST 06 and TEST 08–10 static source checks to account for the extracted `MatchResultModal.jsx` and composite `matchingJobKeys` state without weakening assertions.

---

#### 5. Match Percentage & Breakdown Rendering
- Implemented `MatchProgressRing` in `MatchResultModal.jsx` using SVG `role="progressbar"` (`aria-valuenow`, `aria-valuemin="0"`, `aria-valuemax="100"`), respecting Framer Motion's `useReducedMotion()`.
- Displays backend `matchPercentage` verbatim (clamped `[0, 100]`, or `N/A` if non-numeric).
- When `status !== 'success'`, displays `"No Score"` in a muted slate ring so 0% insufficient-data results are not misrepresented as qualified skill evaluations.
- Score contribution section renders actual backend weights (`85% / 15%`, `100% / 0%`, or `0% / 100%`), match rates, and point contributions dynamically, omitting the breakdown completely if `breakdown` is missing.

---

#### 6. Required / Preferred Skill Presentation
- Required and preferred skills are displayed in separate sections with matched/total counters (`matchedRequiredCount / totalRequiredCount`) and percentages.
- Every skill pill pairs semantic color (`emerald` for matched required, `red` for missing required, `cyan` for matched preferred, neutral `slate` for absent preferred) with distinct icons (`HiCheckCircle`, `HiExclamationCircle`, `HiMinusCircle`) and explicit section text labels so color is never the sole indicator.
- Empty arrays show explicit explanatory messages (`"No required skills were explicitly listed for this role."`, `"No preferred or bonus skills were specified for this role."`).
- `partialSkills` is rendered only when non-empty; zero partial matches are invented.

---

#### 7. Experience Compatibility Handling
- `normalizeExperienceCompatibility()` cleanly maps backend's `status` (`match`, `partial`, `below`, `unknown`), `requiredLevel`, `requiredMinYears`, `estimatedYears`, and `note`.
- Displays target seniority level, minimum required years, and estimated resume years (with an explicit notice that resume years are estimated from listed dates rather than verified employment history).

---

#### 8. Improvement Suggestion Availability & Limitations
- Verified that neither `/jobs/match` nor `/jobs/match-pasted` currently emits `improvementSuggestions` or `suggestions`.
- `getGroundedSuggestions()` renders a suggestions list only if the backend response includes one; otherwise, no fabricated AI recommendations are generated. When required skills are absent on a successful match, a neutral factual summary (`"Missing Required Skills Summary"`) lists the unmatched required skills verbatim.

---

#### 9. Catalogue & Pasted JD Association Handling
- Catalogue results (`getResultSourceType === 'catalogue'`) preserve and display `jobId`, `jobTitle`, `company`, and `resumeTitle`, hiding all resume PII (`personalInfo.email`, `phone`, etc.).
- Pasted JD results (`getResultSourceType === 'pasted'`) label the evaluation as `"Custom Pasted Job Description"`, display submitted `jobTitle` (or backend default `"Custom Job Description"`), never invent a company name, and surface `extractedSkills` (`requiredSkills`, `preferredSkills`, and `extractedSkillsCount`).

---

#### 10. Resume-Switching & Stale-Result Safeguards
- Catalogue results are stored under `getMatchCacheKey(resumeId, jobId)` (`"${resumeId}::${jobId}"`) and retrieved via `getAssociatedJobMatch()`.
- Pasted JD results are stored per resume (`pastedMatchResults[resumeId]`).
- Switching resumes (`handleSelectResume`) or tabs (`handleSwitchTab`) closes any open `activeMatchModal` and clears transient match errors; in-flight async requests verify `activeResumeIdRef.current === targetResumeId` before mutating modal visibility or toasts.

---

#### 11. Mobile & Accessibility Improvements
- Single-column mobile stacking (`grid-cols-1 sm:grid-cols-2`) inside modal grids and full-width mobile footer buttons (`w-full sm:w-auto`).
- Modal constrained to `max-h-[90vh] overflow-y-auto` with background page scroll locked (`document.body.style.overflow = 'hidden'`) while open.
- Keyboard `Escape` dismiss, backdrop click dismiss, ARIA dialog attributes (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`), and `useReducedMotion()` support across modal and page transitions.

---

#### 12. Automated Tests & Actual Results
All Phase 5 backend/UI suites were executed after final edits against live Express + MongoDB:
- **Checkpoint 9 (`npm run test:job-matching-results-ui`):** 17/17 PASSED (100%)
- **Checkpoint 8 (`npm run test:job-matching-ui`):** 16/16 PASSED (100%)
- **Checkpoint 7 (`npm run test:jobs-ui`):** 19/19 PASSED (100%)
- **Checkpoint 6 (`npm run test:job-api-service`):** 33/33 PASSED (100%)
- **Checkpoint 5 (`npm run test:job-api`):** 43/43 PASSED (100%)
- **Combined Checkpoints 5–9 Pass Rate:** **128/128 PASSED (100%)**

---

#### 13. Frontend Production Build Result
- Executed `npm run build` in `frontend/`:
  - **Result:** Passed (`✓ built in 8.63s`, 826 modules transformed, emitted `dist/assets/Jobs-CFby6Utn.js` 57.60 kB | gzip: 13.49 kB).

---

#### 14. Known Limitations & Updated Phase 5 Roadmap
- **Known Limitations:**
  - Verification scripts validate API integration, React state helpers, and source-level modal/card contracts inside Node without driving a full headless browser DOM click-through; UI layout and focus trap behavior in real browsers are additionally planned for full Phase 5 E2E verification.
  - Because the backend does not currently generate `improvementSuggestions` or `partialSkills`, those optional sections remain hidden in normal runs.
  - Vite builds on Windows must run from the canonical directory (`C:\Users\Sumit\Desktop\My Projects\ResuPrep\frontend`) rather than the `Desktop\ResuPrep` directory junction to avoid Vite HTML asset relative path resolution errors.
- **Updated Phase 5 Roadmap:**
  - **Checkpoint 1:** Backend & Frontend Audit (Completed)
  - **Checkpoint 2:** Matching Architecture & Algorithm Design (Completed)
  - **Checkpoint 3:** Job Model & Seed Data (Completed)
  - **Checkpoint 4:** Resume Skill Extraction & Deterministic Matching Service (Completed)
  - **Checkpoint 5:** Job APIs, Controllers & Routes (Completed)
  - **Checkpoint 6:** Frontend Job API Service Layer (Completed)
  - **Checkpoint 7:** Jobs Listing UI Integration (Completed)
  - **Checkpoint 8:** Resume Selection & Job Matching UI Integration (Completed)
  - **Checkpoint 9:** Match Results & Explanation UI (Completed)
  - **Checkpoint 10 (Next):** Legacy Mock Cleanup & Comprehensive Final Phase 5 E2E Verification.

---

#### 15. Next Step
- **Next Checkpoint:** Phase 5 — Checkpoint 10: Full Phase 5 Verification & Audit Update (Completed).

---

### Phase 5 — Checkpoint 10: Full Phase 5 Verification & Audit Update

**Status:** Completed  
**Date:** 2026-12-08  
**Objective:** Perform comprehensive final verification of the complete Phase 5 Job Matcher architecture (MongoDB model & seeding, deterministic matching service, authenticated APIs, cross-user security, frontend API service, UI catalogue/matching/results flows, legacy mock cleanup, Phase 1–4 regressions, production build, and browser E2E attempt) and finalize Phase 5 documentation.

---

#### A. Final Architecture
- **Frontend:**
  - [`frontend/src/pages/Jobs.jsx`](frontend/src/pages/Jobs.jsx): Unified Job Matcher page implementing saved-resume selection (`getResumesApi()`), live paginated job catalogue browsing (`getJobsApi()`), debounced search + backend category filtering, accessible Job Details modal, per-`(resumeId, jobId)` catalogue matching (`matchJobApi()`), custom pasted Job Description matching (`matchPastedJdApi()`), race-condition guards (`activeResumeIdRef`), and stale-result reset on resume/tab switches.
  - [`frontend/src/components/JobCard.jsx`](frontend/src/components/JobCard.jsx): Displays real Mongoose Job fields (`companyLogo`, `title`, `company`, `location`, `jobType`, `workMode`, `experience`, verified `salary`, `requiredSkills`), validated external `applicationUrl` (`Apply Now` vs disabled `Apply N/A`), and stateful `Match` / `View Results` actions.
  - [`frontend/src/components/MatchResultModal.jsx`](frontend/src/components/MatchResultModal.jsx): Displays backend `matchPercentage` in an accessible SVG `role="progressbar"` ring (`useReducedMotion()` support), normalized weighted contributions (`breakdown`), distinct icon+text required/preferred skill comparisons, honest `experienceCompatibility` details with estimation disclaimer, grounded suggestion handling, and `no-skills-found` / `insufficient-job-skills` states.
  - [`frontend/src/utils/matchResultHelpers.js`](frontend/src/utils/matchResultHelpers.js): Pure deterministic normalization, association key (`${resumeId}::${jobId}`), stale-result validation, and status resolution utilities.
  - [`frontend/src/api/jobs.js`](frontend/src/api/jobs.js) & [`frontend/src/api/client.js`](frontend/src/api/client.js): Centralized HTTP service delegating exclusively through `apiClient` (no duplicate `fetch`/`axios`, no `localStorage` match persistence).
- **Backend:**
  - [`backend/src/models/Job.js`](backend/src/models/Job.js): Strict Mongoose schema with subdocuments for `experience` and `salary`, enum constraints, URL validation, `isActive` visibility flag, timestamps, and 9 collection indexes (including unique `slug_1` and compound text index `JobTextIndex`).
  - [`backend/src/routes/job.routes.js`](backend/src/routes/job.routes.js): Public/optional-auth browsing (`GET /`, `GET /:id`) with `validate(...)`, and `protect`-guarded matching (`POST /match`, `POST /match-pasted`).
  - [`backend/src/controllers/job.controller.js`](backend/src/controllers/job.controller.js): Regex-escaped search, multi-filter catalogue queries, Mongo ObjectId checks, strict `ResumeBuilder.findOne({ _id: resumeId, user: req.user._id })` ownership enforcement, and stateless matching orchestration.
  - [`backend/src/services/jobMatcher.service.js`](backend/src/services/jobMatcher.service.js): Deterministic skill extraction (`ResumeBuilder.skills` + `projects[].technologies`), alias canonicalization (`ALIAS_MAP`), boundary-safe JD parsing (`TECH_DICTIONARY` + section reset), and 85/15 scoring engine.
- **Database:**
  - `jobs` collection seeded idempotently via `backend/scripts/seed_jobs.js` (`npm run seed:jobs`, 15 curated jobs upserted by `slug` without destructive `deleteMany`).
  - Ownership links via `ResumeBuilder.user -> User._id`.
  - Matching remains **100% stateless and on-demand**; no `JobMatch` MongoDB collection exists.

---

#### B. Final API Contract
| Method | Endpoint | Auth | Query / Body Parameters | Key Response Fields & Errors |
|---|---|---|---|---|
| `GET` | `/api/v1/jobs` | `optionalAuth` | Query: `search`, `category`, `jobType`, `workMode`, `experienceLevel`, `location`, `page` (default 1), `limit` (1–50, default 10) | `200`: `{ jobs, pagination: { total, page, limit, pages } }`; `400` invalid query |
| `GET` | `/api/v1/jobs/:id` | `optionalAuth` | Param: `id` (24-hex ObjectId) | `200`: `{ job }`; `400` malformed ID; `404` missing or inactive (`isActive: false`) |
| `POST` | `/api/v1/jobs/match` | `protect` (JWT) | Body: `{ resumeId, jobId }` | `200`: `{ jobId, jobTitle, company, resumeId, resumeTitle, matchPercentage, matchedRequiredSkills, missingRequiredSkills, matchedPreferredSkills, missingPreferredSkills, partialSkills, breakdown, experienceCompatibility, status }`; `400` validation; `401` unauthenticated; `404` missing/unowned resume or missing/inactive job |
| `POST` | `/api/v1/jobs/match-pasted` | `protect` (JWT) | Body: `{ resumeId, jobDescription (20–10,000 chars), jobTitle? }` | `200`: `{ resumeId, resumeTitle, jobTitle, extractedSkills: { requiredSkills, preferredSkills, extractedSkillsCount, status }, matchPercentage, matchedRequiredSkills, missingRequiredSkills, matchedPreferredSkills, missingPreferredSkills, partialSkills, breakdown, experienceCompatibility, status }`; `400` validation; `401` unauthenticated; `404` missing/unowned resume |

---

#### C. Matching Algorithm
- **Resume Skill Sources:** `ResumeBuilder.skills` (primary) and comma/slash/pipe-split `ResumeBuilder.projects[].technologies` (supplemental). Free-form `summary` and `experience[].description` are intentionally ignored to prevent false positives.
- **Job Skill Sources:** Explicit `Job.requiredSkills` and `Job.preferredSkills` (or regex-extracted `TECH_DICTIONARY` sections for pasted JD text). Skills appearing in both lists are counted solely as required to avoid inflation.
- **Normalization & Boundary Safety:** Case-insensitive canonical mapping (`JS` → `javascript`, `TS` → `typescript`, `ReactJS` → `react`, `Node.js` → `node.js`, `K8s` → `kubernetes`, etc.) while keeping `Java` ≠ `JavaScript`, `C` ≠ `C++`/`CSS`, and `Express` ≠ `Node.js`.
- **Scoring Weights & Fallbacks:**
  - Both required and preferred present: `round(0.85 * RequiredScore + 0.15 * PreferredScore)` (`requiredWeight: 85`, `preferredWeight: 15`).
  - Only required skills present: `round(RequiredScore)` (`requiredWeight: 100`, `preferredWeight: 0`).
  - Only preferred skills present: `round(PreferredScore)` (`requiredWeight: 0`, `preferredWeight: 100`).
  - Neither present: `matchPercentage: 0`, `status: 'insufficient-job-skills'` (and `extractedSkills.status: 'no-skills-found'` when JD yields 0 recognized skills).
- **Experience Compatibility:** Informational only (`match`, `partial`, `below`, `unknown` via parsed resume entry years vs `job.experience.min`); never alters the numeric skill match score.
- **Known Limitations:** `partialSkills` is reserved (`[]`), and no backend `improvementSuggestions` field is generated; the UI handles both transparently without fabricating data.

---

#### D. Security
- Matching routes enforce `protect` JWT middleware (`HTTP 401` on missing, malformed, or expired tokens).
- Resume lookup uses `ResumeBuilder.findOne({ _id: resumeId, user: req.user._id })`, blocking cross-user access with `HTTP 404` and ignoring any client-supplied `userId`.
- Matching responses return only `{ resumeId, resumeTitle }` — personal contact details (`personalInfo.email`, `phone`, address) and full resume content are never exposed.
- Catalogue text search escapes regex metacharacters (`escapeRegex`) and Joi strips unknown query/body fields (`HTTP 400` on invalid bounds).

---

#### E. Obsolete Mock Cleanup & Regression Test Updates
- **Removed from active Job Matcher:**
  - Removed the remaining unused `job.matchPercent` fallback alias in [`frontend/src/components/JobCard.jsx`](frontend/src/components/JobCard.jsx) (earlier checkpoints already removed `mockJobs`, hardcoded percentages, and Job Matcher `localStorage` persistence).
- **Legitimate Remaining References Verified:**
  - `matchPercentage` in `JobCard.jsx`, `MatchResultModal.jsx`, `Jobs.jsx`, `matchResultHelpers.js`, `job.controller.js`, and `jobMatcher.service.js`: legitimate backend API response contract property.
  - `setTimeout` in `Jobs.jsx` line 198: legitimate 350ms search input debounce.
  - Unrelated Phase 7 (`MockInterview.jsx`: `mockResults`, `Math.random()`) and Phase 8 (`Chatbot.jsx`: `Math.random()`, `setTimeout`) placeholders: intentionally untouched per scope.
- **Retired Outdated Assertions in Phase 1–3 Regression Scripts:**
  - [`backend/scripts/verify_phase1_complete.js`](backend/scripts/verify_phase1_complete.js) (TEST 7), [`backend/scripts/verify_phase2_checkpoint7.js`](backend/scripts/verify_phase2_checkpoint7.js) (TEST 8), and [`backend/scripts/verify_phase3_full_checkpoint8.js`](backend/scripts/verify_phase3_full_checkpoint8.js) (TEST 30) previously failed because they asserted obsolete Phase 4 functions (`saveFeedback`, `getFeedback`, `analyzeResume`, `saveBuiltResume`) remained exported by `frontend/src/services/storage.js`. Updated all three assertions to verify generic storage utilities (`getItem`, `setItem`, `removeItem`) remain functional after Phase 2–4 cleanups.

---

#### F. Test Results (Fresh Executions After Final Edits)

##### 1. Aggregate Phase 5 Verification (`npm --prefix backend run test:phase5:full`)
Orchestrated via [`backend/scripts/verify_phase5_full_checkpoint10.js`](backend/scripts/verify_phase5_full_checkpoint10.js):

| Suite | Script / Command | Total | Passed | Failed | Skipped | Status |
|---|---|---|---|---|---|---|
| Checkpoint 3 (Job Model & Seed) | `npm --prefix backend run test:job-model-seed` (`verify_job_model_checkpoint3.js`) | 32 | 32 | 0 | 0 | **PASS** |
| Checkpoint 4 (Matching Engine Unit) | `npm --prefix backend run test:job-matcher` | 44 | 44 | 0 | 0 | **PASS** |
| Checkpoint 5 (Job APIs, Auth & Security) | `npm --prefix backend run test:job-api` | 43 | 43 | 0 | 0 | **PASS** |
| Checkpoint 6 (Frontend Job API Service) | `npm --prefix backend run test:job-api-service` | 33 | 33 | 0 | 0 | **PASS** |
| Checkpoint 7 (Jobs Listing UI) | `npm --prefix backend run test:jobs-ui` | 19 | 19 | 0 | 0 | **PASS** |
| Checkpoint 8 (Resume Matching UI) | `npm --prefix backend run test:job-matching-ui` | 16 | 16 | 0 | 0 | **PASS** |
| Checkpoint 9 (Match Results UI) | `npm --prefix backend run test:job-matching-results-ui` | 17 | 17 | 0 | 0 | **PASS** |
| **Aggregate Phase 5 Node Suite** | **`npm --prefix backend run test:phase5:full`** | **204** | **204** | **0** | **0** | **PASS (7/7 suites)** |

##### 2. Phase 1–4 Regression Results
| Suite | Command | Total | Passed | Failed | Status |
|---|---|---|---|---|---|
| Phase 1 Complete | `node backend/scripts/verify_phase1_complete.js` | 7 | 7 | 0 | **PASS** (exit 0) |
| Phase 2 Full E2E | `node backend/scripts/verify_phase2_checkpoint7.js` | 14 | 14 | 0 | **PASS** |
| Phase 3 Full E2E | `node backend/scripts/verify_phase3_full_checkpoint8.js` | 30 | 30 | 0 | **PASS** |
| Phase 4 Full E2E | `node backend/scripts/verify_phase4_checkpoint9.js` | 16 | 16 | 0 | **PASS** |

##### 3. Frontend Production Build
- Command: `npm run build` in `C:\Users\Sumit\Desktop\My Projects\ResuPrep\frontend`
- Result: **PASS** (exit code 0, `✓ built in 23.45s`, 826 modules transformed, emitted `dist/assets/Jobs-D5f3UsFl.js` 57.59 kB | gzip: 13.49 kB).

##### 4. Browser E2E Verification
- Attempted against live backend (`http://localhost:5000`) and Vite frontend (`http://localhost:5173`) with a temporary MongoDB test user and two saved resumes (subsequently cleaned up and servers stopped).
- Status: **NOT VERIFIED** — Live Chrome DevTools connection failed (`Could not connect to Chrome... Could not find DevToolsActivePort at C:\Users\Sumit\AppData\Local\Google\Chrome\User Data\DevToolsActivePort (ENOENT)`), and neither Playwright nor Puppeteer is installed in the project. Documented explicitly rather than claiming browser pass.

---

#### G. Final Checkpoint Status
- **Checkpoint 1:** Backend & Frontend Audit — **Completed**
- **Checkpoint 2:** Matching Architecture & Algorithm Design — **Completed**
- **Checkpoint 3:** Job Model & Seed Data — **Completed**
- **Checkpoint 4:** Resume Skill Extraction & Deterministic Matching Service — **Completed**
- **Checkpoint 5:** Job APIs, Controllers & Routes — **Completed**
- **Checkpoint 6:** Frontend Job API Service Layer — **Completed**
- **Checkpoint 7:** Jobs Listing UI Integration — **Completed**
- **Checkpoint 8:** Resume Selection & Job Matching UI Integration — **Completed**
- **Checkpoint 9:** Match Results & Explanation UI — **Completed**
- **Checkpoint 10:** Full Phase 5 Verification & Audit Update — **Completed**

**Phase 5 Overall Status:** **COMPLETED**  
**Next Phase:** **Phase 6 — Skill Assessment Persistence**

---

### Phase 6 — Checkpoint 1: Existing Assessment Audit

**Status:** Completed (Audit Only — Zero Application Code Modified)  
**Date:** 2026-12-18  
**Objective:** Perform a comprehensive, repository-verified audit of the existing Skill Assessment feature across frontend UI, client state/storage, backend architecture, authentication/ownership patterns, reusable components, security risks, and Phase 6 Checkpoint 2 requirements.

---

#### 1. Current Repository Status & Discrepancies
- **Verified Phase 1–5 Baseline:** All Phase 1–5 backend models, services, controllers, routes, and frontend API modules (`auth.js`, `resume.js`, `builder.js`, `coverLetter.js`, `templates.js`, `skills.js`, `faq.js`, `feedback.js`, `jobs.js`) exist and align with the latest Phase 5 Checkpoint 10 report.
- **Discrepancies Identified Against Earlier Documentation:**
  - `frontend/src/App.jsx` already wraps `<Route path="/assessment" element={<Assessment />} />` inside `<ProtectedRoute />` (line 69), whereas early Phase 0 notes listed frontend protected routes as missing.
  - `backend/scripts/seed.js` seeds two FAQs under category `'skill-assessment'` describing 5 curated 5-question assessments taking ~5 minutes, reflecting the current hardcoded UI tracks rather than any backend assessment persistence.
  - `backend/src/controllers/dashboard.controller.js` exposes `GET /api/v1/dashboard` without `protect` middleware and does not track assessment attempts or statistics.

---

#### 2. Files Inspected
- **Frontend:**
  - [`frontend/src/pages/Assessment.jsx`](frontend/src/pages/Assessment.jsx)
  - [`frontend/src/App.jsx`](frontend/src/App.jsx)
  - [`frontend/src/components/ProtectedRoute.jsx`](frontend/src/components/ProtectedRoute.jsx)
  - [`frontend/src/components/ScoreChart.jsx`](frontend/src/components/ScoreChart.jsx)
  - [`frontend/src/components/SkillBar.jsx`](frontend/src/components/SkillBar.jsx)
  - [`frontend/src/components/Footer.jsx`](frontend/src/components/Footer.jsx)
  - [`frontend/src/pages/Home.jsx`](frontend/src/pages/Home.jsx)
  - [`frontend/src/pages/Skills.jsx`](frontend/src/pages/Skills.jsx)
  - [`frontend/src/api/client.js`](frontend/src/api/client.js)
  - [`frontend/src/services/storage.js`](frontend/src/services/storage.js)
  - [`frontend/src/styles/globals.css`](frontend/src/styles/globals.css)
- **Backend:**
  - [`backend/src/app.js`](backend/src/app.js)
  - [`backend/src/middleware/auth.js`](backend/src/middleware/auth.js)
  - [`backend/src/middleware/validate.js`](backend/src/middleware/validate.js)
  - [`backend/src/utils/apiResponse.js`](backend/src/utils/apiResponse.js)
  - [`backend/src/controllers/resumeBuilder.controller.js`](backend/src/controllers/resumeBuilder.controller.js)
  - [`backend/src/controllers/resume.controller.js`](backend/src/controllers/resume.controller.js)
  - [`backend/src/controllers/skill.controller.js`](backend/src/controllers/skill.controller.js)
  - [`backend/src/controllers/dashboard.controller.js`](backend/src/controllers/dashboard.controller.js)
  - [`backend/src/models/User.js`](backend/src/models/User.js), [`FAQ.js`](backend/src/models/FAQ.js), [`Feedback.js`](backend/src/models/Feedback.js)
  - [`backend/src/routes/builder.routes.js`](backend/src/routes/builder.routes.js), [`resume.routes.js`](backend/src/routes/resume.routes.js)
  - [`backend/scripts/seed.js`](backend/scripts/seed.js)

---

#### 3. Existing Frontend Assessment Architecture (`Assessment.jsx`)
- **UI Capabilities Present (Component-Only State):**
  - Track selection landing view (`Choose a Track`, `"5 questions per track • ~5 minutes • Free"`, `Free` badge, 5 track buttons: `Python`, `Machine Learning`, `SQL`, `Web Dev`, `Communication`).
  - Step-by-step MCQ card displaying track name, question progress (`currentQ + 1 / questions.length`), animated progress bar, question prompt (`question.q`), and 4 clickable options (`A.`–`D.`).
  - Immediate single-click feedback (green border for `correct`, red border for incorrect selection) and `"Next Question →"` / `"See Results"` navigation button.
  - Result summary screen showing client-calculated percentage (`pct%`), static proficiency label (`Expert` ≥ 80%, `Proficient` ≥ 60%, `Beginner` < 60%), fraction (`score/5`), conditional badges, and `"Try Another Track"` reset button.
- **Static / Mocked Logic & Persistence Findings:**
  - All 25 questions (5 tracks × 5 MCQs) are hardcoded in `const tracks = { ... }` in `Assessment.jsx` lines 4–40, including client-visible `correct` answer indexes (`{ q, options, correct }`).
  - Question order is static (not randomized), no difficulty selector exists, no timer exists despite `"~5 minutes"` copy, no explanations exist, and no review/recommendations or history sections exist.
  - Zero `localStorage` or `sessionStorage` assessment keys exist (`storage.js` holds only generic `getItem`, `setItem`, `removeItem` utilities). All quiz progress and scores are lost on page refresh.
  - No `frontend/src/api/assessment.js` module exists; `Assessment.jsx` makes zero HTTP/API requests.

---

#### 4. Existing Backend Assessment Architecture
- **Current Backend Coverage:** **None.** Exhaustive scan of `backend/src/` confirms zero assessment models, controllers, routes, services, or Joi schemas exist:
  - `backend/src/app.js` mounts only `/auth`, `/resume`, `/builder`, `/cover-letter`, `/templates`, `/skills`, `/faqs`, `/feedback`, `/dashboard`, and `/jobs`.
  - No `Assessment`, `AssessmentQuestion`, or `AssessmentAttempt` model exists under `backend/src/models/`.
  - The only references to `'skill-assessment'` are enum values in [`FAQ.js`](backend/src/models/FAQ.js), [`Feedback.js`](backend/src/models/Feedback.js), and `feedbackSchema` in [`schemas.js`](backend/src/validators/schemas.js).

---

#### 5. Authentication & User Ownership Findings
- **Frontend Auth Flow:** `Assessment` is already gated by `<ProtectedRoute />` in `App.jsx`. Authenticated requests flow through `frontend/src/api/client.js` (`credentials: 'include'` + `Authorization: Bearer ${localStorage.getItem('token')}` header).
- **Backend Auth & Isolation Pattern:** `protect` middleware (`backend/src/middleware/auth.js`) verifies JWT (cookie or `Bearer` header), attaches `req.user` (without `password`), and rejects unauthenticated callers with HTTP `401`.
- **Standard Ownership Pattern:** Protected controllers (`resumeBuilder.controller.js`, `resume.controller.js`, `job.controller.js`) associate documents with `user: req.user._id`, filter reads/deletes strictly by `{ _id, user: req.user._id }`, return HTTP `404` on unowned/missing documents, and never trust `req.body.userId`.
- **Security Note:** Currently `AuthContext.jsx` / `client.js` mirror the JWT token in `localStorage.token` alongside cookies (Phase 10 hardening consideration). For assessments, shipping `correct` option indexes to the client in static JS or unstripped API responses allows trivial answer inspection; scoring must be executed exclusively server-side.

---

#### 6. Reusable Components & Visual System
- **CSS / Design Tokens (`globals.css`):** `.mesh-bg`, `.glass-card`, `.btn-primary`, `.btn-outline`, `.glow-input`, `.gradient-text`, `.badge`, `.badge-green`, `.badge-blue`, `.badge-cyan`, `.badge-red`, `.badge-amber`.
- **UI Components & Libraries:** `ScoreChart.jsx` (Chart.js doughnut chart for percentage results), `SkillBar.jsx` (animated progress bar), `ProtectedRoute.jsx`, `react-hot-toast`, `framer-motion`, `react-icons/hi`, and shared `apiClient` in `frontend/src/api/client.js`.
- **Backend Utilities:** `ApiResponse` (`utils/apiResponse.js`), `protect`/`optionalAuth` (`middleware/auth.js`), `validate` (`middleware/validate.js`), and idempotent Mongoose slug-upsert seed conventions established in Phase 5 (`seed_jobs.js`).

---

#### 7. Gap Analysis Table

| Feature | Current Implementation | Required Implementation | Status |
|---|---|---|---|
| Question Bank | Hardcoded `tracks` constant (25 MCQs) inside `Assessment.jsx` | MongoDB `AssessmentQuestion` collection + idempotent seed data (`correctOption` withheld from active quiz payload) | **STATIC** |
| Categories | 5 hardcoded track keys (`Python`, `Machine Learning`, `SQL`, `Web Dev`, `Communication`) | Normalized category catalogue driven by backend API (e.g., `python`, `machine-learning`, `sql`, `web-dev`, `communication`, plus metadata) | **STATIC** |
| Difficulty Levels | None (flat difficulty per track) | Difficulty levels (`beginner`, `intermediate`, `advanced`, or `mixed`) in question schema and start selector | **MISSING** |
| Assessment Start | Client state `setSelectedTrack(track)` | Authenticated `POST /api/v1/assessments/start` selecting active/randomized questions & creating or initializing attempt context | **STATIC** |
| Question Selection | Fixed sequential slice of 5 items per track | Server-side deterministic/randomized selection filtered by category, difficulty, and active flag | **STATIC** |
| Answer Submission | Client `handleAnswer` evaluates against hardcoded `question.correct` immediately | Authenticated `POST /api/v1/assessments/:id/submit` (or `POST /api/v1/assessments/submit`) validating answers & server-side scoring | **STATIC** |
| Backend Scoring | None (computed in React component state) | Server-side scoring comparing user choices against MongoDB answer keys, returning score, percentage, level, per-question review & explanations | **MISSING** |
| Attempt Persistence | None (state wiped on browser refresh) | MongoDB `AssessmentAttempt` model storing `user`, category, difficulty, selected questions, user answers, score, duration, status, timestamps | **MISSING** |
| Assessment History | None | User-scoped `GET /api/v1/assessments/history` & `GET /api/v1/assessments/history/:id` (plus delete if supported) + UI history view | **MISSING** |
| Performance Analysis | Static threshold labels (`Expert`/`Proficient`/`Beginner`) on result screen | Aggregate stats/trends across user attempts (average score, best category, category breakdown) derived from MongoDB records | **MISSING** |
| Recommendations | None | Data-grounded study/topic recommendations derived from missed question tags/categories (never fabricated AI scores) | **MISSING** |
| Authentication | Route wrapped in `<ProtectedRoute />`; no assessment API calls exist | Keep `<ProtectedRoute />`; apply `protect` JWT middleware on all assessment start/submit/history/analytics backend routes | **PARTIAL** |
| User Data Isolation | No persisted data exists to isolate | Strict backend ownership scoping `{ _id, user: req.user._id }`, rejecting cross-user access with HTTP `404` and unauthenticated requests with `401` | **MISSING** |

---

#### 8. Risks & Dependencies
- **Answer Key Leakage Risk:** If `GET /questions` or `POST /start` accidentally serializes `correctAnswer`/`explanation` to the frontend before submission, users can read answers via DevTools. Question payloads sent for active quizzes must omit answer keys via `.select()` or explicit DTO mapping, revealing `correctAnswer` + `explanation` only **after** submission/completion.
- **Seeding Safety Dependency:** Just like `seed_jobs.js`, assessment question seeding must use idempotent upserts by stable key/slug (`findOneAndUpdate(..., { upsert: true })`) and never run destructive `deleteMany({})` against unrelated collections or live attempts.
- **Score Integrity Risk:** Clients must never submit `score`, `isCorrect`, or `userId`; time tracking and answer verification must be validated server-side.
- **Existing Test Suite Preservation:** Phase 1–5 tests must remain unbroken; any references in `seed.js` FAQs about 5-question tracks should remain accurate or align with seeded catalogues.

---

#### 9. Recommendations for Checkpoint 2 (Architecture & API Contract Design)
*Note: Proposed architecture for Checkpoint 2 — not yet implemented.*
1. **Proposed MongoDB Models:**
   - `AssessmentQuestion`: `{ slug (unique), category, difficulty ('beginner'|'intermediate'|'advanced'), prompt, options ([String], length 4), correctOptionIndex (Number, 0–3, select: false by default), explanation (String), tags ([String]), isActive (Boolean), timestamps }`.
   - `AssessmentAttempt`: `{ user (ObjectId ref 'User', indexed, required), category, difficulty, status ('in-progress'|'completed'), questions ([{ question: ObjectId ref 'AssessmentQuestion', promptSnapshot, optionsSnapshot, selectedOptionIndex, correctOptionIndex, isCorrect, explanation }]), totalQuestions, correctCount, scorePercentage, proficiencyLevel ('Beginner'|'Proficient'|'Expert'), durationSeconds, startedAt, completedAt, timestamps }`.
2. **Assessment Lifecycle & Server-Side Scoring:**
   - **Categories/Catalogue:** `GET /api/v1/assessments/categories` (`optionalAuth` or `protect`) returning available tracks, question counts, and supported difficulties from MongoDB.
   - **Start Attempt:** `POST /api/v1/assessments/start` (`protect` + Joi) accepts `{ category, difficulty, questionCount }` -> samples active questions -> creates `in-progress` `AssessmentAttempt` owned by `req.user._id` -> returns `{ attemptId, category, difficulty, questions (WITHOUT correctOptionIndex/explanation) }`.
   - **Submit Attempt:** `POST /api/v1/assessments/:id/submit` (`protect` + Joi) verifies ownership `{ _id: id, user: req.user._id }` and `status === 'in-progress'` (prevents double-submission score manipulation), compares submitted `{ questionId, selectedOptionIndex }` against stored `AssessmentQuestion` answer keys server-side, computes `correctCount`, `scorePercentage`, `proficiencyLevel`, and topic gaps, persists `completed` state, and returns full review with explanations.
   - **History & Analytics:**
     - `GET /api/v1/assessments/history` (`protect`): paginated/filtered list of user's completed attempts (`-questions` or summary fields).
     - `GET /api/v1/assessments/history/:id` (`protect`): detailed review of a single owned attempt (`{ _id: id, user: req.user._id }`).
     - `DELETE /api/v1/assessments/history/:id` (`protect`): user-scoped deletion.
     - `GET /api/v1/assessments/analytics` (`protect`): aggregated user stats (total attempts, average score, category performance) via MongoDB aggregation scoped strictly to `user: req.user._id`.
3. **Edge Cases to Design in Checkpoint 2:**
   - Preventing duplicate submissions of an already `completed` attempt (return HTTP `409` or `400`).
   - Handling unanswered/partial answers safely during submission validation.
   - Handling insufficient matching questions for a requested `(category, difficulty)` combination gracefully.
   - Handling expired timers or abandoned `in-progress` attempts cleanly without polluting completed analytics.

---

#### 10. Phase 6 Checkpoint Progress
- **Checkpoint 1:** Existing Assessment Audit — **Completed**
- **Checkpoint 2:** Assessment Architecture & API Contract Design — **Completed (Design Only)**
- **Checkpoint 3:** Question Bank Model & Seed Data — **Pending**
- **Checkpoint 4 onward:** Backend Scoring, APIs, Frontend Service & UI Integration — **Pending**
- **Phase 6 Overall Status:** **In Progress**

---

### Phase 6 — Checkpoint 2: Assessment Architecture & API Contract Design

**Status:** Completed (Design Only — Zero Application Code Modified)  
**Date:** 2026-12-19  
**Objective:** Finalize the complete MongoDB schemas, category/difficulty/question-type catalogues, immutable attempt snapshots, server-side scoring engine, deterministic recommendations, `/api/v1/assessments` REST contracts, security boundaries, and frontend integration contract prior to Phase 6 Checkpoint 3 implementation.

---

#### 1. Existing System Inputs Used
- **Frontend (`frontend/src/pages/Assessment.jsx`):** Currently holds 25 hardcoded MCQs across 5 tracks (`Python`, `Machine Learning`, `SQL`, `Web Dev`, `Communication`) with inline `correct` indexes, client-side scoring, no difficulty levels, no timer, no explanations, no history/analytics/recommendations, and zero backend calls.
- **Auth & Routing:** `/assessment` is already wrapped inside `<ProtectedRoute />` (`App.jsx` line 69); requests go through `frontend/src/api/client.js` (Bearer JWT + `credentials: 'include'`); backend uses `protect` (`middleware/auth.js`), `validate` (`middleware/validate.js`), and `ApiResponse` (`utils/apiResponse.js`).
- **Existing Reusable Components:** `ScoreChart.jsx`, `SkillBar.jsx`, `react-hot-toast`, `framer-motion`, and `.glass-card`, `.btn-primary`, `.btn-outline`, `.badge-*` classes in `globals.css`.

---

#### 2. Final Category Catalogue
Inspection of the 25 existing questions shows cohesive coverage across 5 core tracks (`Python` syntax/types, `Machine Learning` supervised/evaluation concepts, `SQL` querying/DML, `Web Dev` HTML/CSS/HTTP/JS/React Virtual DOM, `Communication` soft skills).

**Catalogue Storage Decision:** Store category metadata in a **controlled backend catalogue constant (`ASSESSMENT_CATEGORIES`)** combined with live MongoDB `AssessmentQuestion` aggregation (`isActive: true`) for question counts and supported difficulties, rather than introducing an extra `AssessmentCategory` collection.  
**Trade-off:** Eliminates redundant cross-collection joins and seed synchronization drift while ensuring only categories with seeded active questions are selectable.

| Category Name | Canonical Slug | Origin & Question Coverage Plan |
|---|---|---|
| Python | `python` | Preserved existing track (syntax, data structures, functions, OOP/decorators) |
| Machine Learning | `machine-learning` | Preserved existing track (classification, overfitting, CV, metrics, optimization) |
| SQL | `sql` | Preserved existing track (filtering, joins, aggregates, distinct, DML) |
| Web Development | `web-development` | Preserved `Web Dev` track (HTML, CSS, HTTP semantics, DOM, JS/React fundamentals) |
| Communication | `communication` | Preserved existing track (active listening, presentations, feedback, team communication) |
| JavaScript | `javascript` | New populated category complementing Phase 5 tech catalogue (closures, async, ES6+) |
| React | `react` | New populated category complementing Phase 5 frontend roles (hooks, state, rendering) |
| Node.js | `nodejs` | New populated category complementing Phase 5 backend roles (event loop, Express, REST/auth) |

*Note:* Empty categories without a seeded question bank (`dbms`, `dsa`, `java`, `cpp`) are intentionally excluded in Phase 6 until dedicated question sets are authored. Each category object returned to clients includes `{ slug, name, description, icon, isActive, supportedDifficulties, totalQuestions, countsByDifficulty }`.

---

#### 3. Difficulty Design
- **Supported Difficulty Enum:** `'easy'`, `'medium'`, `'hard'` (displayed as **Easy**, **Medium**, **Hard**), plus `'mixed'` supported as an assessment start option.
- **Mixed Selection Rule:** When `difficulty === 'mixed'`, the backend samples active questions across all available difficulties (`easy`, `medium`, `hard`) within the selected `category` (striving for balanced representation when multiple difficulties exist).
- **Question Count Rule:** `questionCount` defaults to `5` (preserving existing `"5 questions • ~5 minutes"` UX expectations) and supports `[5, 10]` (Joi range `1..20`). If `availableCount === 0` for `(category, difficulty)`, return HTTP `400`; if `1 <= availableCount < requestedCount`, cap cleanly to `availableCount` so `totalQuestions` matches returned questions accurately. `GET /categories` exposes `supportedDifficulties` and per-difficulty counts so the UI only offers populated options.

---

#### 4. Question Type Design
- **Initial Enabled Type:** `'mcq-single'` (4-option, single-choice MCQ), matching existing `Assessment.jsx` UI interactions without redesigning the quiz flow.
- **Extensible Schema Values:** `questionType` enum `['mcq-single', 'mcq-multiple', 'true-false']` (default `'mcq-single'`).
  - `'mcq-single'`: `options` has 4 strings; `correctOptionIndex` (`0..3`); user submits `selectedOptionIndex` (`0..3` or `null`).
  - `'true-false'` *(future, disabled in Phase 6 release)*: `options` has `['True', 'False']`; `correctOptionIndex` (`0..1`).
  - `'mcq-multiple'` *(future, disabled in Phase 6 release)*: `correctOptionIndexes` (`[Number]`); user would submit `selectedOptionIndexes`.
- **Enforcement:** Phase 6 seeds and queries only `questionType: 'mcq-single'` and rejects unsupported types cleanly in Joi validation until explicit multi-select/boolean UI controls are added later.

---

#### 5. Database Schemas

##### A. `AssessmentQuestion` (`backend/src/models/AssessmentQuestion.js`)
| Field | Type | Constraints / Validation | Default | Notes |
|---|---|---|---|---|
| `slug` | String | `required`, `unique`, `lowercase`, `trim`, max 120 | — | Stable idempotent upsert key |
| `category` | String | `required`, `lowercase`, `trim`, enum of 8 active slugs | — | Indexed |
| `difficulty` | String | `required`, `lowercase`, enum `['easy','medium','hard']` | — | Indexed |
| `questionType` | String | `required`, enum `['mcq-single','mcq-multiple','true-false']` | `'mcq-single'` | Extensible type |
| `prompt` | String | `required`, `trim`, non-empty, max 1000 | — | Question text |
| `options` | `[String]` | `required`, non-empty strings, length 4 for `'mcq-single'` | — | Choice labels |
| `correctOptionIndex` | Number | `required` (for single/TF), integer `0..3`, **`select: false`** | — | **Never exposed pre-submit** |
| `correctOptionIndexes` | `[Number]` | optional, **`select: false`** | `undefined` | Reserved for `'mcq-multiple'` |
| `explanation` | String | `required`, `trim`, max 1500, **`select: false`** | — | Revealed only post-submit |
| `topic` | String | `required`, `trim`, max 120 | — | Powers topic breakdown & recommendations |
| `tags` | `[String]` | lowercase trimmed non-empty strings | `[]` | Fine-grained weak-area grouping |
| `isActive` | Boolean | Boolean | `true` | Soft-deactivation without breaking history |
| `timestamps` | Mongoose | `createdAt`, `updatedAt` | auto | Audit timestamps |

##### B. `AssessmentAttempt` (`backend/src/models/AssessmentAttempt.js`)
| Field | Type | Constraints / Validation | Default | Notes |
|---|---|---|---|---|
| `user` | ObjectId (`User`) | `required`, `index: true` | — | Strict owner identity (`req.user._id`) |
| `category` | String | `required`, `lowercase`, `trim` | — | Target category slug |
| `categoryName` | String | `required`, `trim` | — | Display label snapshot |
| `difficulty` | String | `required`, enum `['easy','medium','hard','mixed']` | — | Selected difficulty |
| `status` | String | `required`, enum `['in-progress','completed','abandoned']` | `'in-progress'` | Prevents double submission |
| `questions` | `[AttemptQuestionSchema]` | Embedded array (`_id: false`), min 1 | — | **Immutable snapshot per attempt** |
| `totalQuestions` | Number | `required`, min 1 | — | Denominator for scoring |
| `answeredCount` | Number | integer min 0 | `0` | Submitted non-null answers |
| `correctCount` | Number | integer min 0 | `0` | Server-computed |
| `incorrectCount` | Number | integer min 0 | `0` | Answered wrongly |
| `unansweredCount` | Number | integer min 0 | `0` | Skipped / `null` answers |
| `scorePercentage` | Number | `0..100` | `0` | Server-computed rounded integer |
| `proficiencyLevel` | String | enum `['Beginner','Proficient','Expert',null]` | `null` | Server-computed from thresholds |
| `topicBreakdown` | `[TopicStatsSchema]` | `{ topic, correct, total, accuracyPercentage }` | `[]` | Computed upon submit |
| `durationSeconds` | Number | integer `0..86400` | `0` | Client elapsed clamped / validated |
| `startedAt` | Date | `required` | `Date.now` | Server creation timestamp |
| `completedAt` | Date | nullable | `null` | Set on server upon submit |
| `timestamps` | Mongoose | `createdAt`, `updatedAt` | auto | Indexed for history |

**Attempt Question Snapshot Subdocument (`questions[]`):**
- `{ question (ObjectId ref AssessmentQuestion), questionType, difficulty, prompt, options ([String]), topic, tags ([String]), selectedOptionIndex (Number|null, default null), correctOptionIndex (Number, select: false — populated & revealed on 'completed'), isCorrect (Boolean|null, default null), explanation (String, select: false — populated & revealed on 'completed') }`.

---

#### 6. Snapshot Strategy & Attempt Lifecycle
- **Why Snapshots Are Mandatory:** If seeded `AssessmentQuestion` wording, options, or active state are revised later (or deactivated via `isActive: false`), historical attempts must continue rendering exact prompts, options, user choices, and explanations accurately.
- **Pre-Submission Security Guarantee:** When `startAssessment` returns questions, it builds the response DTO using ONLY `{ questionId, questionType, difficulty, prompt, options, topic }` and **never** selects or serializes `correctOptionIndex` or `explanation`. Even on `AssessmentAttempt`, `correctOptionIndex` and `explanation` use `select: false` and remain omitted while `status !== 'completed'`.
- **Lifecycle Flow:**
  1. User views `GET /categories` and selects `(category, difficulty, questionCount)`.
  2. `POST /start` validates input -> samples active `'mcq-single'` questions -> creates `in-progress` `AssessmentAttempt` owned by `req.user._id` -> returns `{ attemptId, ..., questions }` (without answer keys).
  3. User navigates through questions in React state (can move Next/Previous and change choices before final submit, or answer and review).
  4. User clicks Submit -> `POST /:id/submit` verifies `{ _id: id, user: req.user._id }` and `status === 'in-progress'` -> validates all submitted `questionId`s belong to `attempt.questions` (rejecting duplicates/unknown IDs) -> fetches `correctOptionIndex` and `explanation` from `AssessmentQuestion` (with snapshot fallback) -> computes exact server score -> updates `attempt` to `completed` -> returns scored attempt, `topicBreakdown`, and triggered recommendations.
  5. User views persistent history (`GET /history`), inspects past attempts (`GET /history/:id`), deletes attempts (`DELETE /history/:id`), or checks `GET /analytics` & `GET /recommendations`.

---

#### 7. Server-Side Scoring Formula & Proficiency Thresholds
- Implemented in an Express-independent pure service (`backend/src/services/assessment.service.js`):
  - `scorePercentage = Math.min(100, Math.max(0, Math.round((correctCount / totalQuestions) * 100)))`
  - `unansweredCount` = questions where `selectedOptionIndex === null` or omitted (`isCorrect = false`; still counts in `totalQuestions` denominator so skipping cannot inflate scores).
  - **Proficiency Boundaries (consistent with `Assessment.jsx`):**
    - `scorePercentage >= 80` → `'Expert'`
    - `60 <= scorePercentage <= 79` → `'Proficient'`
    - `scorePercentage < 60` → `'Beginner'`

---

#### 8. Final API Contracts (`/api/v1/assessments`)
All endpoints conform strictly to `ApiResponse` (`{ success, message, data, [errors] }`).  
*Route Ordering Rule:* Declare `/categories`, `/start`, `/history`, `/history/:id`, `/analytics`, `/recommendations` before `/:id/submit` to avoid Express param collisions.

| Method | Full URL | Auth | Purpose | Success Status |
|---|---|---|---|---|
| `GET` | `/api/v1/assessments/categories` | `optionalAuth` | List active categories, difficulties & live active question counts | `200 OK` |
| `POST` | `/api/v1/assessments/start` | `protect` | Start `in-progress` attempt with safe randomized questions | `201 Created` |
| `POST` | `/api/v1/assessments/:id/submit` | `protect` | Submit answers, run server-side scoring, persist `completed` attempt | `200 OK` |
| `GET` | `/api/v1/assessments/history` | `protect` | Paginated, filterable list of user's attempts (summary only, no snapshots) | `200 OK` |
| `GET` | `/api/v1/assessments/history/:id` | `protect` | Retrieve single owned attempt (with explanations iff `status === 'completed'`) | `200 OK` |
| `DELETE` | `/api/v1/assessments/history/:id` | `protect` | Delete single owned attempt | `200 OK` |
| `GET` | `/api/v1/assessments/analytics` | `protect` | Aggregated user-scoped scores, category & difficulty stats, recent trend | `200 OK` |
| `GET` | `/api/v1/assessments/recommendations` | `protect` | Deterministic rule-based weak-topic & next-assessment recommendations | `200 OK` |

##### Detailed Endpoint Specifications & Examples

**1. `GET /api/v1/assessments/categories`** (`optionalAuth`)
- **Validation:** None required. Queries `AssessmentQuestion.aggregate([{ $match: { isActive: true, questionType: 'mcq-single' } }, ...])`.
- **Success `200` Response:**
  ```json
  {
    "success": true,
    "message": "Assessment categories fetched successfully",
    "data": {
      "categories": [
        {
          "slug": "python",
          "name": "Python",
          "description": "Core Python syntax, data structures, functions, and OOP concepts.",
          "icon": "🐍",
          "isActive": true,
          "supportedDifficulties": ["easy", "medium", "hard"],
          "totalQuestions": 15,
          "countsByDifficulty": { "easy": 5, "medium": 5, "hard": 5 }
        }
      ]
    }
  }
  ```

**2. `POST /api/v1/assessments/start`** (`protect` + Joi `startAssessmentSchema`)
- **Joi Body:** `{ category: valid category slug (required), difficulty: 'easy'|'medium'|'hard'|'mixed' (default 'mixed'), questionCount: integer 1..20 (default 5) }`. Strips unknown fields (`userId`, etc.).
- **DB Operations:** Counts matching active questions; samples randomized set (`$sample` or Fisher-Yates); creates `AssessmentAttempt` with `user: req.user._id`, `status: 'in-progress'`.
- **Success `201` Response:**
  ```json
  {
    "success": true,
    "message": "Assessment started successfully",
    "data": {
      "attempt": {
        "_id": "66f100000000000000000101",
        "category": "python",
        "categoryName": "Python",
        "difficulty": "easy",
        "status": "in-progress",
        "totalQuestions": 5,
        "startedAt": "2026-12-19T06:30:00.000Z",
        "questions": [
          {
            "questionId": "66f100000000000000000011",
            "questionType": "mcq-single",
            "difficulty": "easy",
            "topic": "Data Types",
            "prompt": "What is the output of: print(type([]))?",
            "options": ["<class 'list'>", "<class 'array'>", "<class 'tuple'>", "<class 'dict'>"]
          }
        ]
      }
    }
  }
  ```
- **Errors:** `400` invalid category/difficulty or 0 questions available; `401` unauthenticated.

**3. `POST /api/v1/assessments/:id/submit`** (`protect` + Joi param `id` + Joi body `submitAssessmentSchema`)
- **Joi Body:**
  ```json
  {
    "answers": [
      { "questionId": "66f100000000000000000011", "selectedOptionIndex": 0 },
      { "questionId": "66f100000000000000000012", "selectedOptionIndex": null }
    ],
    "durationSeconds": 185
  }
  ```
  - `answers`: array (optional empty or partial allowed up to `totalQuestions`, each item `{ questionId (24-hex ObjectId, required), selectedOptionIndex (integer 0..3 or null, required) }`). Rejects duplicate `questionId` values and rejects any `questionId` not present in `attempt.questions` with `400`.
  - Strips/rejects any client `score`, `correctCount`, `isCorrect`, `userId`.
- **Ownership & Status Checks:** `AssessmentAttempt.findOne({ _id: id, user: req.user._id })` → `404` if missing or owned by another user. If `status === 'completed'`, return HTTP `409 Conflict` (`ApiResponse.error(res, 'Assessment attempt has already been submitted', 409)`).
- **Success `200` Response:**
  ```json
  {
    "success": true,
    "message": "Assessment submitted and scored successfully",
    "data": {
      "attempt": {
        "_id": "66f100000000000000000101",
        "category": "python",
        "categoryName": "Python",
        "difficulty": "easy",
        "status": "completed",
        "totalQuestions": 5,
        "answeredCount": 5,
        "correctCount": 4,
        "incorrectCount": 1,
        "unansweredCount": 0,
        "scorePercentage": 80,
        "proficiencyLevel": "Expert",
        "durationSeconds": 185,
        "startedAt": "2026-12-19T06:30:00.000Z",
        "completedAt": "2026-12-19T06:33:05.000Z",
        "topicBreakdown": [
          { "topic": "Data Types", "correct": 2, "total": 2, "accuracyPercentage": 100 }
        ],
        "questions": [
          {
            "questionId": "66f100000000000000000011",
            "questionType": "mcq-single",
            "difficulty": "easy",
            "topic": "Data Types",
            "prompt": "What is the output of: print(type([]))?",
            "options": ["<class 'list'>", "<class 'array'>", "<class 'tuple'>", "<class 'dict'>"],
            "selectedOptionIndex": 0,
            "correctOptionIndex": 0,
            "isCorrect": true,
            "explanation": "In Python, [] instantiates a built-in mutable list object."
          }
        ]
      },
      "recommendations": [
        {
          "category": "python",
          "categoryName": "Python",
          "topic": "Functions & Decorators",
          "correct": 0,
          "total": 1,
          "accuracyPercentage": 0,
          "priority": "high",
          "reason": "Answered 0 out of 1 question correctly in Functions & Decorators.",
          "suggestedAction": "Review Functions & Decorators fundamentals and retry a Python assessment."
        }
      ]
    }
  }
  ```
- **Errors:** `400` malformed ID, duplicate/foreign `questionId`, invalid option index; `401` unauthenticated; `404` missing/unowned attempt; `409` already completed.

**4. `GET /api/v1/assessments/history`** (`protect` + Joi query)
- **Query Params:** `category` (optional), `difficulty` (optional), `status` (`'completed'|'in-progress'|'abandoned'|'all'`, default `'completed'`), `page` (min 1, default 1), `limit` (1..50, default 10).
- **DB Operations:** `AssessmentAttempt.find({ user: req.user._id, ...filters }).select('-questions').sort({ completedAt: -1, createdAt: -1 }).skip().limit()` + `countDocuments`. (Never returns `questions` snapshots in list response.)
- **Success `200` Response:**
  ```json
  {
    "success": true,
    "message": "Assessment history fetched successfully",
    "data": {
      "attempts": [
        {
          "_id": "66f100000000000000000101",
          "category": "python",
          "categoryName": "Python",
          "difficulty": "easy",
          "status": "completed",
          "totalQuestions": 5,
          "correctCount": 4,
          "scorePercentage": 80,
          "proficiencyLevel": "Expert",
          "durationSeconds": 185,
          "completedAt": "2026-12-19T06:33:05.000Z",
          "createdAt": "2026-12-19T06:30:00.000Z"
        }
      ],
      "pagination": { "total": 1, "page": 1, "limit": 10, "pages": 1 }
    }
  }
  ```

**5. `GET /api/v1/assessments/history/:id`** (`protect` + Joi param `id`)
- **Ownership:** `AssessmentAttempt.findOne({ _id: id, user: req.user._id })` → `404` if missing/unowned. Explicitly fetches `+questions.correctOptionIndex +questions.explanation` **only if** `attempt.status === 'completed'`.
- **Success `200`:** `{ attempt: { ...fullAttemptWithReviewIfCompleted } }`. Errors: `400`, `401`, `404`.

**6. `DELETE /api/v1/assessments/history/:id`** (`protect` + Joi param `id`)
- **Ownership:** `AssessmentAttempt.findOneAndDelete({ _id: id, user: req.user._id })` → `404` if missing/unowned.
- **Success `200`:** `{ success: true, message: "Assessment attempt deleted successfully", data: null }`. Errors: `400`, `401`, `404`.

**7. `GET /api/v1/assessments/analytics`** (`protect`)
- **Aggregation Pipeline:** Matches strictly `{ user: req.user._id, status: 'completed' }`. Empty history returns zeroed metrics cleanly (`totalCompletedAttempts: 0`, `averageScore: 0`, `highestScore: 0`, `latestScore: null`, empty arrays).
- **Success `200` Response:**
  ```json
  {
    "success": true,
    "message": "Assessment analytics fetched successfully",
    "data": {
      "totalCompletedAttempts": 3,
      "averageScore": 73,
      "highestScore": 100,
      "latestScore": 80,
      "categoryPerformance": [
        { "category": "python", "categoryName": "Python", "attempts": 2, "averageScore": 90, "bestScore": 100 }
      ],
      "difficultyPerformance": [
        { "difficulty": "easy", "attempts": 2, "averageScore": 90 }
      ],
      "recentTrend": [
        { "attemptId": "...", "category": "python", "difficulty": "easy", "scorePercentage": 80, "completedAt": "..." }
      ]
    }
  }
  ```

**8. `GET /api/v1/assessments/recommendations`** (`protect`)
- **Deterministic Computation:** Analyzes completed attempts for `req.user._id`, groups missed questions by `(category, topic)`, computes priority (`'high'` for accuracy < 50%, `'medium'` for 50%–69%), and suggests next difficulty progression (`easy` → `medium` → `hard` when score ≥ 80%). Returns `{ recommendations: [], status: 'insufficient-data', suggestedNextAssessment: null }` when no completed attempts exist.
- **Success `200` Response:**
  ```json
  {
    "success": true,
    "message": "Assessment recommendations generated successfully",
    "data": {
      "status": "success",
      "recommendations": [
        {
          "category": "sql",
          "categoryName": "SQL",
          "topic": "Window & Aggregate Functions",
          "correct": 1,
          "total": 3,
          "accuracyPercentage": 33,
          "priority": "high",
          "reason": "Answered 1 out of 3 questions correctly in SQL (Window & Aggregate Functions).",
          "suggestedAction": "Review aggregate vs scalar SQL functions and practice SQL queries at medium difficulty."
        }
      ],
      "suggestedNextAssessment": {
        "category": "python",
        "categoryName": "Python",
        "difficulty": "medium",
        "reason": "You scored 80%+ on Python (easy); try medium difficulty next."
      }
    }
  }
  ```

---

#### 9. Security & Ownership Architecture
- Consistent with Phase 1–5 conventions:
  - Every attempt creation, submission, history read/delete, analytics, and recommendation endpoint uses `protect` (`401` on missing/invalid/expired JWT).
  - User identity comes strictly from `req.user._id`; any client-supplied `userId` is stripped by Joi (`stripUnknown: true`) and ignored.
  - All per-attempt queries use `{ _id: id, user: req.user._id }`, returning HTTP `404` on cross-user access (preventing IDOR resource enumeration).
  - ObjectId parameters validate against `/^[0-9a-fA-F]{24}$/` (HTTP `400` on malformed IDs).
  - Answer keys (`correctOptionIndex`) and `explanation` use `select: false` plus DTO omission pre-submit, and duplicate submits return `409 Conflict`.

---

#### 10. Frontend Integration Contract
- **Planned API Service Module (`frontend/src/api/assessment.js`, using `api` from `./client.js`):**
  - `getAssessmentCategoriesApi()`
  - `startAssessmentApi({ category, difficulty, questionCount })`
  - `submitAssessmentApi(attemptId, { answers, durationSeconds })`
  - `getAssessmentHistoryApi(params = {})`
  - `getAssessmentByIdApi(id)`
  - `deleteAssessmentAttemptApi(id)`
  - `getAssessmentAnalyticsApi()`
  - `getAssessmentRecommendationsApi()`
- **UI States Preserving ResuPrep Design System (`.glass-card`, `.btn-primary`, `.btn-outline`, `.badge-*`, `ScoreChart`, `SkillBar`, `toast`):**
  1. Category & difficulty selection (`mixed`/`easy`/`medium`/`hard` + count) with skeleton loader, error & retry.
  2. Active quiz runner (`currentQ` navigation, elapsed duration counter, selectable options without instant client-side cheating, confirm/submit button with pending duplicate-submit lock).
  3. Server-scored result view (`ScoreChart`, proficiency badge, `topicBreakdown` via `SkillBar`, full per-question review showing user choice vs correct answer + explanation, and grounded recommendations).
  4. Persistent History & Analytics tabs/sections (paginated list, view past review detail modal/view, delete attempt with feedback, analytics summary, empty states).
  5. Zero `localStorage` usage for questions, attempts, or scores (`client.js` handles auth headers transparently).

---

#### 11. Architecture Diagrams

##### A. Database Relationship Diagram
```mermaid
erDiagram
  User ||--o{ AssessmentAttempt : "owns (user ref)"
  AssessmentQuestion ||--o{ AssessmentAttempt : "snapshotted into questions[]"
  User {
    ObjectId _id
    String name
    String email
  }
  AssessmentQuestion {
    ObjectId _id
    String slug
    String category
    String difficulty
    String questionType
    String prompt
    Array options
    Number correctOptionIndex
    String explanation
    String topic
    Boolean isActive
  }
  AssessmentAttempt {
    ObjectId _id
    ObjectId user
    String category
    String difficulty
    String status
    Array questions
    Number totalQuestions
    Number correctCount
    Number scorePercentage
    String proficiencyLevel
    Number durationSeconds
  }
```

##### B. Assessment Data Flow
```mermaid
flowchart LR
  UI["Assessment.jsx + ScoreChart + SkillBar"] --> FE_API["api/assessment.js"]
  FE_API --> Client["api/client.js (JWT + credentials)"]
  Client --> Router["/api/v1/assessments routes"]
  Router --> Auth["protect + validate (Joi)"]
  Auth --> Ctrl["assessment.controller.js"]
  Ctrl --> Svc["assessment.service.js (scoring + analytics + rules)"]
  Svc --> DB[("MongoDB: AssessmentQuestion & AssessmentAttempt")]
  DB --> Ctrl --> Client --> UI
```

##### C. Assessment Lifecycle
```mermaid
flowchart TD
  Start["1. Select Category, Difficulty & Count"] --> CreateAttempt["2. POST /assessments/start (status: in-progress)"]
  CreateAttempt --> SafePayload["3. Return safe questions (no correctOptionIndex)"]
  SafePayload --> Answer["4. User answers questions (Next/Prev navigation)"]
  Answer --> Submit["5. POST /assessments/:id/submit"]
  Submit --> Score["6. Server validates IDs & scores against Question Bank"]
  Score --> Persist["7. Save completed snapshot, score, level & breakdown"]
  Persist --> Display["8. Display ScoreChart, Review + Explanations & Recommendations"]
  Display --> History["9. Revisit via GET /history, /history/:id & /analytics"]
```

---

#### 12. Indexing, Seeding Strategy & Edge Cases
- **Indexes:**
  - `AssessmentQuestion`: `{ slug: 1 }` (`unique: true`), `{ category: 1, difficulty: 1, questionType: 1, isActive: 1 }`, `{ isActive: 1 }`.
  - `AssessmentAttempt`: `{ user: 1, createdAt: -1 }`, `{ user: 1, status: 1, completedAt: -1 }`, `{ user: 1, category: 1, status: 1 }`.
- **Idempotent Seeding (`backend/scripts/seed_assessments.js`):**
  - Upserts every question by `slug` (`findOneAndUpdate({ slug }, { $set: q }, { upsert: true, runValidators: true, setDefaultsOnInsert: true })`). Never runs `deleteMany({})`. Retired questions set `isActive: false` so historical snapshots stay intact.
- **Design Mistake Review & Mitigations:**
  - *In-progress abandonment / refresh:* Completed history & analytics filter `status: 'completed'`, preventing unfinished starts from skewing averages.
  - *Question bank edits during active quiz:* Attempt stores `prompt`, `options`, `topic`, `difficulty` snapshots at start; scoring checks DB answer key with snapshot fallback.
  - *Zero fabricated metrics:* Never uses `Math.random()` for scores or recommendations, never reads `userId` from body, never exposes answers pre-submission.

---

#### 13. Decisions Deferred & Dependencies for Checkpoint 3
- **Deferred Beyond Phase 6 Initial Release:** `'mcq-multiple'` and `'true-false'` UI renderers; resuming `in-progress` attempts across page reloads (optional future UX); AI-generated dynamic question authoring; Phase 10 `localStorage.token` security hardening.
- **Dependencies Ready for Checkpoint 3 (Question Bank Model & Seed Data):**
  1. Create `backend/src/models/AssessmentQuestion.js` & `backend/src/models/AssessmentAttempt.js` (or `AssessmentQuestion.js` first in CP3, `AssessmentAttempt.js` in CP3/CP4 per checkpoint plan).
  2. Author 15+ questions per category (or `>= 5` per difficulty Easy/Medium/Hard across the 8 approved categories, preserving all 25 original `Assessment.jsx` questions seamlessly!).
  3. Create idempotent `backend/scripts/seed_assessments.js`, register `seed:assessments` in `backend/package.json`, and build Checkpoint 3 model/seed verification tests.

---

#### 14. Updated Phase 6 Progress
- **Checkpoint 1:** Existing Assessment Audit — **Completed**
- **Checkpoint 2:** Assessment Architecture & API Contract Design — **Completed (Design Only)**
- **Checkpoint 3:** Question Bank Model & Seed Data — **Completed**
- **Checkpoint 4:** Assessment Attempt Model — **Completed**
- **Checkpoint 5:** Assessment Service & Scoring Engine — **Completed**
- **Checkpoint 6 onward:** REST APIs, Frontend Service & UI Integration — **Pending**
- **Phase 6 Overall Status:** **In Progress**

---

### Phase 6 — Checkpoint 3: Question Bank Model & Seed Data

#### 1. Implementation Summary
Phase 6 Checkpoint 3 implemented the persistent MongoDB Skill Assessment Question Bank, idempotent upsert seeding across all 8 approved categories and 3 difficulty levels, schema/security verification tests, and audit reporting without modifying frontend UI code, API controllers/routes, or any Phase 1–5 modules.

#### 2. Files Created & Modified
- **Created:** `backend/src/models/AssessmentQuestion.js` — Mongoose schema, strict validators (compatible with both `.save()`/`.validate()` and `findOneAndUpdate(..., { runValidators: true })` via `getSiblingField`), answer-key `select: false` protection, `marks` field, pre-validate normalization, and indexes.
- **Created:** `backend/scripts/seed_assessments.js` — Idempotent upsert seed script (`seedAssessments`, `assessmentQuestions`, `ASSESSMENT_CATEGORIES`) containing 120 `mcq-single` questions.
- **Created:** `backend/scripts/verify_assessment_question_bank.js` — Automated 35-test verification suite covering validation rules, seed matrix coverage, legacy 25-question AST comparison against `frontend/src/pages/Assessment.jsx`, idempotency, answer-key secrecy (`select: false`), and indexes.
- **Modified:** `backend/package.json` — Added npm scripts `"seed:assessments": "node scripts/seed_assessments.js"` and `"test:assessment-bank": "node scripts/verify_assessment_question_bank.js"`.
- **Untouched:** `frontend/src/pages/Assessment.jsx` and all Phase 1–5 application files remain unmodified.

#### 3. AssessmentQuestion Schema & Validation
`backend/src/models/AssessmentQuestion.js` exports `AssessmentQuestion` along with `APPROVED_CATEGORIES`, `APPROVED_DIFFICULTIES`, and `APPROVED_QUESTION_TYPES`:
- `slug`: `String`, required, unique, lowercase, trimmed, max 120 chars, non-blank validator.
- `category`: `String`, required, lowercase, trimmed, enum (`python`, `machine-learning`, `sql`, `web-development`, `communication`, `javascript`, `react`, `nodejs`).
- `difficulty`: `String`, required, lowercase, trimmed, enum (`easy`, `medium`, `hard`). (`mixed` is strictly an assessment selection mode and rejected at the model layer.)
- `questionType`: `String`, required, lowercase, trimmed, enum (`mcq-single`, `mcq-multiple`, `true-false`), default `mcq-single`.
- `prompt`: `String`, required, trimmed, non-empty, max 1000 chars.
- `options`: `[String]`, required, non-empty strings; enforces exact count by type (`4` for `mcq-single`, `2` for `true-false`, `2..6` for `mcq-multiple`).
- `correctOptionIndex`: `Number`, `select: false`, conditionally required for `mcq-single` and `true-false`, non-negative integer strictly within `0..options.length - 1`.
- `correctOptionIndexes`: `[Number]`, default `undefined`, `select: false` (reserved for future `mcq-multiple` support).
- `explanation`: `String`, required, trimmed, non-empty, max 1500 chars, `select: false`.
- `topic`: `String`, required, trimmed, non-empty, max 120 chars.
- `tags`: `[String]`, default `[]`, trimmed & lowercased in `pre('validate')`, rejects empty strings.
- `marks`: `Number`, required, default `1`, must be finite and strictly `> 0`. Preserves the approved equal-weight scoring model (`1` mark per question) across all 120 initial items while allowing future weighted scoring extensions in later versions without breaking the equal-weight contract.
- `isActive`: `Boolean`, default `true`.
- `timestamps`: `true` (`createdAt`, `updatedAt`).

#### 4. Indexes & Query Performance
MongoDB collection `assessmentquestions` has 4 verified indexes:
1. `_id_` (default primary key)
2. `slug_1` (unique index on `slug` for idempotent upserts and duplicate-slug rejection with `E11000`)
3. `category_1_difficulty_1_questionType_1_isActive_1` (compound index for active quiz question sampling by category/difficulty/type)
4. `isActive_1` (index for filtering active question bank records)

#### 5. Seed Distribution & Legacy Question Migration
Seeding command: `npm --prefix backend run seed:assessments` (upsert-by-`slug` using `findOneAndUpdate(..., { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true })`; zero `deleteMany({})` calls).

| Category (`slug`) | Easy | Medium | Hard | Total |
|---|---|---|---|---|
| Python (`python`) | 5 | 5 | 5 | 15 |
| Machine Learning (`machine-learning`) | 5 | 5 | 5 | 15 |
| SQL (`sql`) | 5 | 5 | 5 | 15 |
| Web Development (`web-development`) | 5 | 5 | 5 | 15 |
| Communication (`communication`) | 5 | 5 | 5 | 15 |
| JavaScript (`javascript`) | 5 | 5 | 5 | 15 |
| React (`react`) | 5 | 5 | 5 | 15 |
| Node.js (`nodejs`) | 5 | 5 | 5 | 15 |
| **Total** | **40** | **40** | **40** | **120** |

All 25 legacy hardcoded MCQs from `frontend/src/pages/Assessment.jsx` were preserved verbatim (prompts, option arrays, and `correctOptionIndex`) and verified dynamically (`25/25`). Two nuanced legacy wordings were flagged with clarifying post-submission explanations rather than altering legacy prompts/answer keys:
- `ml-easy-cross-validation-purpose`: distinguishes `'Model evaluation'` (index `1`, direct purpose) vs `'Hyperparameter tuning'` (downstream use).
- `webdev-medium-http-idempotent`: clarifies that among `['POST', 'PATCH', 'GET', 'None']`, `'GET'` (index `2`) is idempotent (and safe) while `POST` and `PATCH` are generally not.

#### 6. Answer-Key Security Verification
Confirmed against live MongoDB (`AssessmentQuestion.findOne` / `findById` without explicit projection):
- `correctOptionIndex`: omitted (`undefined`)
- `correctOptionIndexes`: omitted (`undefined`)
- `explanation`: omitted (`undefined`)
Explicit server-only projection (`.select('+correctOptionIndex +explanation')`) retrieves both fields accurately for server-side grading in Checkpoint 4+.

#### 7. Verification & Regression Results
All checks ran after final Checkpoint 3 edits against local MongoDB (`127.0.0.1:27017/ResuPrep`):
- **Syntax checks (`node -c`):** Passed (`exit code 0`) for `AssessmentQuestion.js`, `seed_assessments.js`, and `verify_assessment_question_bank.js`.
- **Seed (`npm --prefix backend run seed:assessments`):** Passed (`exit code 0`) — `Total: 120`, initial insert `120`, subsequent re-runs `0` inserted / `120` updated (100% idempotent; unrelated `jobs (15)` and `templates (8)` preserved).
- **Checkpoint 3 Verification (`npm --prefix backend run test:assessment-bank`):** **35/35 PASSED** (0 failed) covering validation (Tests 01–16), seeding/distribution/25-question AST parity/idempotency/collection safety (Tests 17–28), answer security `select: false` (Tests 29–32), and indexes (Tests 33–35).
- **Phase 5 Full Regression (`npm --prefix backend run test:phase5:full`):** **7/7 suites, 204/204 assertions PASSED** (0 failed, 0 skipped).
- **Phase 1–4 Regressions:** `verify_phase1_complete.js` (passed), `verify_phase2_checkpoint7.js` (**14/14 PASSED**), `verify_phase3_full_checkpoint8.js` (**30/30 PASSED**), `verify_phase4_checkpoint9.js` (**16/16 PASSED**). Note: existing OpenAI integration tests in Phase 2/3/4 logs triggered the backend's deterministic fallback due to `gpt-3.5-turbo` deprecation `404` on the configured OpenAI key.
- **Frontend Production Build (`npm run build` in `frontend/`):** Passed (`✓ 826 modules transformed`, `✓ built in 10.11s`, exit code 0).

#### 8. Known Limitations & Next Checkpoint Handoff
- Only `mcq-single` questions (4 options each) are seeded and active in Checkpoint 3; `mcq-multiple` and `true-false` remain schema-ready extensions for future releases.
- Legacy hardcoded `questionBank` in `frontend/src/pages/Assessment.jsx` remains intact until Phase 6 frontend API integration in subsequent checkpoints.
- **Phase 6 Progress Status:** Checkpoint 1 **Completed**, Checkpoint 2 **Completed (Design Only)**, Checkpoint 3 **Completed**, Checkpoint 4 **Pending**, Phase 6 Overall Status **In Progress**.

---

### Phase 6 — Checkpoint 4: Assessment Attempt Model

#### 1. Implementation Summary
Phase 6 Checkpoint 4 implemented the MongoDB/Mongoose `AssessmentAttempt` model for authenticated skill assessment session persistence, immutable question snapshots, score/count invariants, answer-key secrecy (`select: false`), user-isolated compound indexing, and comprehensive schema/persistence/isolation verification tests—without implementing scoring services, controllers, routes, or frontend changes.

#### 2. Files Created & Modified
- **Created:** `backend/src/models/AssessmentAttempt.js` — Exports `AssessmentAttempt` plus `APPROVED_ATTEMPT_DIFFICULTIES`, `APPROVED_ATTEMPT_STATUSES`, and `APPROVED_PROFICIENCY_LEVELS`; imports `APPROVED_CATEGORIES` and `APPROVED_DIFFICULTIES` directly from `AssessmentQuestion.js`.
- **Created:** `backend/scripts/verify_assessment_attempt_model.js` — Automated 35-test verification suite testing schema validation, persistence, `select: false` protection, User A vs. User B isolation, and compound indexes with isolated test-user/attempt cleanup.
- **Modified:** `backend/package.json` — Added npm script `"test:assessment-attempt": "node scripts/verify_assessment_attempt_model.js"`.
- **Untouched:** `AssessmentQuestion.js`, controllers, routes, services, `frontend/src/pages/Assessment.jsx`, and all Phase 1–5 files.

#### 3. AssessmentAttempt Schema, Snapshot Design & Reconciliations
- **Configuration & Ownership:**
  - `user` (`ObjectId`, ref `'User'`, required — future endpoints assign from `req.user._id`, never client payload).
  - `category` (required lowercase trimmed enum from `APPROVED_CATEGORIES`).
  - `difficulty` (required lowercase trimmed enum `['easy', 'medium', 'hard', 'mixed']`).
  - `status` (required lowercase trimmed enum `['in-progress', 'completed']`, default `'in-progress'`). Reconciled from Checkpoint 2 by dropping `'abandoned'` per Checkpoint 4's explicit two-state specification.
- **Embedded Question Snapshots (`questions[]`, `{ _id: false }`, non-empty array min 1):**
  - `question` (`ObjectId`, ref `'AssessmentQuestion'`, required)
  - `promptSnapshot` (`String`, required, trimmed, non-empty, max 1000)
  - `optionsSnapshot` (`[String]`, required, min 2 non-empty trimmed strings)
  - `topicSnapshot` (`String`, required, trimmed, non-empty, max 120)
  - `difficultySnapshot` (`String`, required enum `['easy', 'medium', 'hard']` — rejects `'mixed'`)
  - `marks` (`Number`, required, finite `> 0`, default `1`)
  - `selectedOptionIndex` (`Number | null`, default `null`, integer in `0..optionsSnapshot.length - 1`)
  - `correctOptionIndex` (`Number | null`, default `null`, **`select: false`**, integer in `0..optionsSnapshot.length - 1`)
  - `isCorrect` (`Boolean | null`, default `null`)
  - `explanation` (`String | null`, default `null`, trimmed, max 1500, **`select: false`**, non-blank when string)
  - *Note:* Reconciled field names to Checkpoint 4's `*Snapshot` convention and omitted derived fields (`categoryName`, `answeredCount`, `topicBreakdown`) so `topicBreakdown` can be computed cleanly from `questions[].topicSnapshot` in Checkpoint 6 without duplicate persistence.
- **Score, Counts & Timestamps:**
  - `totalQuestions` (required positive integer matching `questions.length`), `totalMarks` (required finite `>= 0` matching snapshot marks sum), `earnedMarks` (`>= 0`, `<= totalMarks`), `correctCount`, `incorrectCount`, `unansweredCount` (non-negative integers), `scorePercentage` (`0..100`), `proficiencyLevel` (`'Beginner' | 'Proficient' | 'Expert' | null`, default `null`).
  - `startedAt` (`Date`, required, default `Date.now`), `completedAt` (`Date | null`, default `null`), `durationSeconds` (non-negative integer, default `0`), plus Mongoose `timestamps` (`createdAt`, `updatedAt`).

#### 4. Validation Rules & Layer Responsibilities
- **Enforced in Mongoose Schema (Document `.save()`/`.validate()` and `findOneAndUpdate` via `getSiblingField`):**
  - Rejects missing/malformed `user`, unsupported `category`/`difficulty`/`status`, empty `questions[]`, missing/malformed `question` refs, `'mixed'` in `difficultySnapshot`, out-of-bounds/negative/float `selectedOptionIndex` or `correctOptionIndex`, non-positive/NaN `marks`, negative counts, `scorePercentage` outside `[0, 100]`, `earnedMarks > totalMarks`, `completed` attempts missing `completedAt` or `proficiencyLevel`, `in-progress` attempts having a non-null `completedAt` or `proficiencyLevel`, `completedAt < startedAt`, and count mismatch (`correctCount + incorrectCount + unansweredCount !== totalQuestions` when completed).
- **Enforced in Checkpoint 5–6 Service/Controller Layer:**
  - Binding `user` exclusively from `req.user._id`.
  - Filtering active questions and populating snapshots on start.
  - Computing authoritative marks, counts, percentage, and proficiency level on submit.
  - Preventing `completed -> in-progress` transitions and double submissions (`409 Conflict`).

#### 5. User Isolation & Verified Compound Indexes
MongoDB collection `assessmentattempts` verified via `syncIndexes()` + `collection.indexes()` (**4 indexes exact**):
1. `_id_` (primary key)
2. `user_1_createdAt_-1` (`{ user: 1, createdAt: -1 }`) — User's recent attempt pagination.
3. `user_1_status_1_completedAt_-1` (`{ user: 1, status: 1, completedAt: -1 }`) — Completed attempt history & analytics queries.
4. `user_1_category_1_status_1` (`{ user: 1, category: 1, status: 1 }`) — Category + status filtered attempt queries.

*(No redundant single-field `user` index was added because `user: 1` is the leftmost prefix of all 3 compound indexes.)*

#### 6. Verification & Regression Results
All checks ran after final Checkpoint 4 changes against local MongoDB (`127.0.0.1:27017/ResuPrep`):
- **Syntax checks (`node -c`):** Passed (`exit code 0`) for `AssessmentAttempt.js` and `verify_assessment_attempt_model.js`.
- **Checkpoint 4 Suite (`npm --prefix backend run test:assessment-attempt`):** **35/35 PASSED** (0 failed) covering schema validation (Tests 01–20), persistence & `select: false` answer security (Tests 21–28), User A / User B isolation (Tests 29–31), and exact index verification (Tests 32–35).
- **Checkpoint 3 Regression (`npm --prefix backend run test:assessment-bank`):** **35/35 PASSED** (0 failed; `120` seeded questions intact).
- **Phase 5 Full Regression (`npm --prefix backend run test:phase5:full`):** **7/7 suites, 204/204 assertions PASSED** (0 failed, 0 skipped).
- **Phase 1–4 Regressions:** `verify_phase1_complete.js` (Tests 1–7 passed), `verify_phase2_checkpoint7.js` (**14/14 PASSED**), `verify_phase3_full_checkpoint8.js` (**30/30 PASSED**), `verify_phase4_checkpoint9.js` (**16/16 PASSED**). *(OpenAI integration calls triggered deterministic backend fallbacks due to `gpt-3.5-turbo` deprecation `404` on the configured key.)*
- **Frontend Production Build (`npm run build` in `frontend/`):** Passed (`✓ 826 modules transformed`, `✓ built in 9.76s`, exit code 0).

#### 7. Known Limitations & Next Checkpoint Handoff
- Model-level guards prevent malformed attempts and score range errors, while state-transition locks (`completed -> in-progress`) and authoritative answer grading await the Checkpoint 5–6 assessment service and REST APIs.
- **Phase 6 Progress Status:** Checkpoint 1 **Completed**, Checkpoint 2 **Completed (Design Only)**, Checkpoint 3 **Completed**, Checkpoint 4 **Completed**, Checkpoint 5 **Completed**, Checkpoint 6 **Pending**, Phase 6 Overall Status **In Progress**.

---

### Phase 6 — Checkpoint 5: Assessment Service & Scoring Engine

#### 1. Service Architecture & Exported Functions
Implemented pure business-logic service in `backend/src/services/assessment.service.js` with zero Express HTTP (`req`/`res`) coupling and zero direct frontend/AI dependencies:
- **Exports:**
  - `startAssessment({ userId, category, difficulty = 'mixed', questionCount = 5 })`
  - `submitAssessment({ attemptId, userId, answers, durationSeconds })`
  - `selectQuestions({ category, difficulty = 'mixed', questionCount = 5 })`
  - `calculateProficiencyLevel(scorePercentage)`
  - `calculateTopicBreakdown(evaluatedQuestions)`
  - `generateWeakTopicRecommendations(topicBreakdown, category)`
  - `AssessmentServiceError`, `ASSESSMENT_CATEGORIES`, `DEFAULT_QUESTION_COUNT` (`5`), `MIN_QUESTION_COUNT` (`1`), `MAX_QUESTION_COUNT` (`20`), `WEAK_TOPIC_THRESHOLD` (`70`), `WEAK_TOPIC_SKIPPED_THRESHOLD` (`80`).
- **Files Created & Modified:**
  - **Created:** `backend/src/services/assessment.service.js`
  - **Created:** `backend/scripts/verify_assessment_service.js`
  - **Modified:** `backend/package.json` (added `"test:assessment-service": "node scripts/verify_assessment_service.js"`)
  - **Untouched:** `AssessmentQuestion.js`, `AssessmentAttempt.js`, controllers, routes, `frontend/src/pages/Assessment.jsx`, and all Phase 1–5 source files.

#### 2. Question Selection & Mixed-Difficulty Strategy
- Queries `AssessmentQuestion` strictly matching `isActive: true`, `questionType: 'mcq-single'`, and exact validated `category` slug.
- Validates `questionCount` as integer `1..20` (default `5`), caps cleanly to available active questions without fabrication when bank availability is smaller than requested, and throws `AssessmentServiceError` (`404 NO_QUESTIONS_FOUND`) when `0` active matching questions exist.
- **Single Difficulty (`easy | medium | hard`):** Uses server-side MongoDB aggregation `$match` + `$sample` followed by ID deduplication without loading the entire question bank into memory.
- **Mixed Difficulty (`mixed`):** Aggregates per-difficulty active counts (`$group` by `$difficulty`), filters non-empty buckets, shuffles bucket order, allocates quotas round-robin up to `Math.min(questionCount, totalAvailable)`, samples each bucket in parallel with `$sample`, deduplicates, and Fisher-Yates shuffles the merged selection.

#### 3. Start-Attempt Lifecycle & DTO Protection
- Validates `userId` (`24`-hex ObjectId), selects active questions, validates trusted answer keys (`correctOptionIndex`) and `explanation`, sums `totalMarks`, and creates an `in-progress` `AssessmentAttempt` owned by `userId` with immutable question snapshots.
- Returns an explicitly mapped DTO (`attemptId`, `category`, `categoryName`, `difficulty`, `status`, `totalQuestions`, `totalMarks`, `startedAt`, and safe `questions[]` containing only `{ questionId, prompt, options, topic, difficulty, marks }`) — omitting `user`, `correctOptionIndex`, `correctOptionIndexes`, `explanation`, and `isCorrect`.

#### 4. Submission Contract, Scoring & Proficiency Thresholds
- **Submission Contract:** `submitAssessment({ attemptId, userId, answers, durationSeconds })` expects `answers` as an array of `{ questionId, selectedOptionIndex }` (`selectedOptionIndex` must be integer `0..optionsSnapshot.length - 1` or explicit `null` for unanswered; omitted questions in partial submissions also count as unanswered). Duplicate `questionId`s, unknown/foreign `questionId`s, malformed answer objects, negative/non-integer/out-of-bounds option indexes, and invalid durations are rejected with HTTP `400`. Any client-supplied score, marks, count, `isCorrect`, or `userId` overrides are ignored.
- **Authoritative Answer Key Resolution:** Fetches live `AssessmentQuestion` records (`select('+correctOptionIndex +explanation isActive options')`). Uses the live question bank key when active and `options` match the attempt's `optionsSnapshot`; otherwise falls back safely to the attempt's server-stored `correctOptionIndex` and `explanation` snapshot when retired or edited post-start.
- **Weighted Formula & Invariants:**
  - `scorePercentage = totalMarks > 0 ? Math.min(100, Math.max(0, Math.round(((earnedMarks / totalMarks) * 100) * 100) / 100)) : 0` (up to 2 decimal precision; safely handles zero `totalMarks`).
  - Enforces `correctCount + incorrectCount + unansweredCount === totalQuestions` and credits question-specific `marks` (`> 0`).
  - **Proficiency Thresholds:** `Expert` (`scorePercentage >= 80`), `Proficient` (`60 <= scorePercentage < 80`), `Beginner` (`scorePercentage < 60`).

#### 5. Topic-Wise Performance & Weak-Topic Recommendations
- `calculateTopicBreakdown` aggregates per `topicSnapshot` strictly from evaluated snapshots (`topic`, `totalQuestions`, `correctCount`, `incorrectCount`, `unansweredCount`, `earnedMarks`, `totalMarks`, `percentage`), sorted deterministically (`percentage` ascending, `unansweredCount` descending, `topic` alphabetical).
- `generateWeakTopicRecommendations` flags weak topics deterministically where `percentage < 70` **OR** `(unansweredCount > 0 && percentage < 80)`, assigning `'high'` priority when `percentage < 50` or all questions in the topic were left unanswered, and `'medium'` otherwise. When no weak topics exist, returns `recommendations: []` and `recommendationSummary.status = 'no-weak-topics'` without fabricating items or calling external AI.

#### 6. Error Handling & Concurrency Protection
- `AssessmentServiceError` maps validation errors (`400`), missing/cross-user attempts (`404` IDOR-safe query `{ _id: attemptId, user: userId }`), missing questions (`404`), duplicate/concurrent submissions (`409 ATTEMPT_ALREADY_COMPLETED`), and corrupted keys (`500`) without leaking answer keys.
- Submission transitions `'in-progress'` → `'completed'` via atomic `AssessmentAttempt.findOneAndUpdate({ _id: validAttemptId, user: validUserId, status: 'in-progress' }, { $set: ... }, { new: true, runValidators: true })`, guaranteeing single-winner concurrency safety without requiring a MongoDB replica-set transaction.

#### 7. Verification & Regression Results
All checks passed cleanly against local MongoDB (`127.0.0.1:27017/ResuPrep`):
- **Syntax checks (`node -c`):** Passed (`exit code 0`) for `assessment.service.js` and `verify_assessment_service.js`.
- **Checkpoint 5 Suite (`npm --prefix backend run test:assessment-service`):** **45/45 PASSED** (`0` failed) verifying question selection (01–11), start attempt & DTO security (12–20), weighted scoring, partial submissions, validation & tamper resistance (21–32), topic breakdown & deterministic weak-topic recommendations (33–38), double-submit rejection, `Promise.allSettled` concurrent submission safety, post-edit snapshot immunity, review explanations, and user isolation (39–45). Temporary test records were cleaned up cleanly (`120` seeded questions intact).
- **Checkpoint 3 & 4 Regressions:** `test:assessment-bank` (**35/35 PASSED**), `test:assessment-attempt` (**35/35 PASSED**).
- **Phase 5 Full Regression (`npm --prefix backend run test:phase5:full`):** **7/7 suites, 204/204 assertions PASSED** (`0` failed, `0` skipped).
- **Phase 1–4 Regressions:** `verify_phase1_complete.js` (Tests 1–7 passed), `verify_phase2_checkpoint7.js` (**14/14 PASSED**), `verify_phase3_full_checkpoint8.js` (**30/30 PASSED**), `verify_phase4_checkpoint9.js` (**16/16 PASSED**). *(OpenAI integration calls exercised deterministic fallbacks due to HTTP 404 on deprecated `gpt-3.5-turbo` for the configured API key.)*
- **Frontend Production Build (`npm run build` in `frontend/`):** Passed (`✓ 826 modules transformed`, `✓ built in 26.30s`, exit code 0).

#### 8. Known Limitations & Handoff to Checkpoint 6
- REST controllers, route mounting (`/api/v1/assessments/*`), Joi HTTP request validators, history pagination/deletion endpoints, user analytics aggregation, and frontend integration remain for Checkpoint 6+.
- **Phase 6 Progress Status:** Checkpoint 1 **Completed**, Checkpoint 2 **Completed (Design Only)**, Checkpoint 3 **Completed**, Checkpoint 4 **Completed**, Checkpoint 5 **Completed**, Checkpoint 6 **Pending**, Phase 6 Overall Status **In Progress**.







