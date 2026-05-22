# Product Architecture

## Core Philosophy

**Mobile-first. Regional language-first. Offline-capable.**

Students across India have inconsistent internet. An app that requires 4G will fail. AI explanations must cache intelligently. Language is a core data dimension — every piece of content is stored and served in the student's chosen language, not translated on the fly.

---

## System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    STUDENT-FACING LAYER                      │
│  Mobile App (React Native / Expo)  +  Web App (Next.js PWA) │
└────────────────────┬────────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────────┐
│                     API LAYER (Node.js / Hono)              │
│  Auth  │  Practice Engine  │  Coach Scheduler  │  Analytics │
└──┬─────┴──────┬────────────┴──────┬────────────┴───────────┘
   │            │                   │
   │            ▼                   ▼
   │   ┌─────────────────────┐  Google Calendar API
   │   │  AI Orchestration   │  + Zoom / Meet
   │   │  Layer (custom)     │  (Coach booking)
   │   │                     │
   │   │  Own Fine-tuned  ←──┼── Auto-Training Pipeline
   │   │  Models             │   (weekly, from answer logs)
   │   │         +           │
   │   │  Third-Party LLMs   │
   │   │  (Gemini)  │
   │   └─────────────────────┘
   │
   ▼
PostgreSQL (Supabase) + pgvector
model_registry, training_log, question_bank
```

---

## Tech Stack

| Layer | Choice | Why |
|---|---|---|
| Frontend (Web) | Next.js 15 + TailwindCSS | Fast, SEO-ready, easy to deploy |
| Mobile | React Native (Expo) | Single codebase iOS + Android |
| Backend API | Node.js + Hono | Lightweight, TypeScript, fast |
| Database | Supabase (PostgreSQL + pgvector) | Managed, cheap, built-in auth |
| AI | Google Gemini API | Best reasoning for academic content |
| Auth | Supabase Auth | Free tier, handles OTP for Indian phone numbers |
| File storage | Supabase Storage or Cloudflare R2 | PDFs, question images |
| Deployment | Vercel (web) + Railway (API) | Zero-ops at this scale |
| Payments | Razorpay | Standard in India, UPI support |
| Video coaching | Zoom API or Google Meet API | Do not build this |

**Monthly infra cost:**
- 400 students: ₹8K–15K
- 2,000 students: ₹30K–50K

---

## Module 1: Question Bank

### Schema per Question

| Field | Type | Example |
|---|---|---|
| `exam` | enum | NEET, JEE, UPSC, CAT, SSC, TNPSC |
| `subject` | string | Physics |
| `chapter` | string | Laws of Motion |
| `difficulty` | int 1–5 | 3 |
| `source` | enum | PYQ\_2022, AI\_generated, human\_authored |
| `language` | enum | `en`, `hi`, `ta`, `kn`, `ml`, `mr`, `or`, `pa`, `sa`, `te`, `ur`, `bn`, `gu`, `as` |
| `options` | json | A, B, C, D with correct flag |
| `translations` | jsonb | `{ "en": "...", "hi": "...", "ta": "...", ... }` — question + explanation keyed by lang code |
| `tags` | string[] | Semantic concept tags for similarity search |

### Question Bank Targets by Exam

| Exam | Launch Size | Year 2 Target |
|---|---|---|
| NEET | 3,000 | 10,000+ |
| JEE | 2,500 | 8,000+ |
| UPSC | 1,500 | 5,000+ |
| CAT | 1,000 | 4,000+ |
| SSC | 2,000 | 6,000+ |
| TNPSC | 1,500 | 5,000+ |

---

## Module 2: Adaptive Practice Engine (AI Core)

The AI core is a **custom orchestration layer** that sits between the application and both third-party LLMs and our own trained models. It routes every task to the most appropriate model, collects signals from every student interaction, and automatically retrains our own models on a weekly cycle.

---

### Architecture Overview

```
┌──────────────────────────────────────────────────────────────┐
│                   AI Orchestration Layer                      │
│  Decides: which model, which language, cache or generate     │
└────────────┬─────────────────────────┬────────────────────── ┘
             │                         │
             ▼                         ▼
  ┌──────────────────┐      ┌───────────────────────┐
  │  Third-Party LLMs │      │   Own Fine-Tuned Models│
  │  (fallback +      │      │   (fast, cheap, exam- │
  │   complex tasks)  │      │    specific, on-prem) │
  │                   │      │                       │
  │  Gemini 1.5 Pro    │      │  Explanation Model    │
  │  Gemini 1.5 Pro      │      │  Question Gen Model   │
  │  Gemini / GPT-4   │      │  Difficulty Predictor │
  └──────────────────┘      └───────────────────────┘
             │                         │
             └────────────┬────────────┘
                          │
             ┌────────────▼────────────┐
             │   Auto-Training Pipeline │
             │   (runs every Sunday)    │
             └─────────────────────────┘
                          │
          ┌───────────────┼───────────────┐
          ▼               ▼               ▼
   Student answer    Coach feedback   Explanation
   logs (correct /   labels (good /   ratings
   wrong + time)     needs revision)  (thumbs up/down)
```

---

### Student Interaction Flow

```
Student answers question
    │
    ├── Correct ──► Difficulty engine increases level
    │               Log: {question_id, student_id, correct, time_ms}
    │
    └── Wrong ───► Orchestrator decides model:
                     If chapter seen < 5 times → third-party LLM (Gemini)
                     If chapter well-trained   → own fine-tuned model
                   │
                   ├── Generate explanation in {student_lang}
                   ├── Generate 2 similar questions on same concept
                   ├── Tag chapter as weak in student profile
                   ├── Student rates explanation (thumbs up / down)
                   └── All signals written to training_log table
```

---

### Specialist AI Agents

Each agent is independently versioned and can be backed by either a third-party LLM or our own model depending on training maturity.

| Agent | Responsibility | Backed By |
|---|---|---|
| **ExplainerAgent** | Wrong-answer explanations in student's language | Own model (after training), Gemini fallback |
| **QuestionGenAgent** | Generate new MCQs from syllabus + difficulty target | Gemini 1.5 Pro (seeded), own model over time |
| **DifficultyAgent** | Predict question difficulty from text + tag features | Own ML model (logistic regression → transformer) |
| **WeakAreaAgent** | Identify weak chapters from answer patterns | Own model (rules-based first, ML as data grows) |
| **StudyPlanAgent** | Weekly personalised study plan per student | Gemini 1.5 Pro (weekly batch job) |
| **MockAnalysisAgent** | Full mock report with score breakdown + suggestions | Gemini 1.5 Pro (post-mock batch job) |
| **TranslationAgent** | Translate validated English content to regional languages | Gemini 1.5 Pro + human review for new languages |

---

### Auto-Training Pipeline

Runs every **Sunday 2 AM** as a background job.

```
1. COLLECT
   Pull from training_log:
     - answer events (correct / wrong / time)
     - explanation ratings (thumbs up = positive, down = negative)
     - coach feedback labels on AI-generated study plans

2. FILTER
   Minimum signal threshold before using for training:
     - Explanation: rated by ≥ 10 students
     - Question difficulty: attempted by ≥ 20 students
     - Study plan: coach reviewed and labelled

3. FINE-TUNE
   ExplainerAgent  → LoRA fine-tune on base multilingual model
   DifficultyAgent → retrain classifier on new question-difficulty pairs
   WeakAreaAgent   → update chapter-weakness correlation weights

4. EVALUATE
   Run each updated model against held-out validation set
   If accuracy drops vs. previous version → rollback, alert

5. DEPLOY
   Canary: route 10% of traffic to new model version
   If error rate stable after 24h → promote to 100%
   Log model version + dataset snapshot to model_registry table
```

---

### Model Registry (database table)

| Column | Type | Purpose |
|---|---|---|
| `model_id` | uuid | Unique version ID |
| `agent_name` | string | e.g. `ExplainerAgent` |
| `version` | semver | e.g. `1.4.0` |
| `trained_on` | date | Training run date |
| `dataset_size` | int | Number of samples used |
| `validation_accuracy` | float | Held-out accuracy at deploy time |
| `status` | enum | `canary`, `production`, `retired` |
| `backed_by` | string | `own_model` or `gemini-1.5-pro` etc. |

---

### Third-Party LLM Usage (Orchestration Rules)

Third-party LLMs are used when own models are not yet trained or when the task requires complex reasoning.

| Condition | Route To |
|---|---|
| Agent has no own model yet | Gemini 1.5 Pro (default) |
| Own model validation accuracy < 80% | Gemini 1.5 Pro (fallback) |
| Complex multi-step reasoning (full mock analysis, study plan) | Gemini 1.5 Pro |
| New language with no training data | Gemini 1.5 Pro + TranslationAgent |
| Own model returns low-confidence output | Gemini 1.5 Pro (escalation) |

`{language_name}` is resolved server-side from the student's `lang` preference:

| Code | Language | Code | Language |
|---|---|---|---|
| `en` | English | `te` | Telugu |
| `hi` | Hindi | `ur` | Urdu |
| `ta` | Tamil | `bn` | Bengali |
| `kn` | Kannada | `gu` | Gujarati |
| `ml` | Malayalam | `as` | Assamese |
| `mr` | Marathi | `pa` | Punjabi |
| `or` | Odia | `sa` | Sanskrit |

---

### Explanation Prompt Structure (used by ExplainerAgent)

```
System:
  You are a {exam} expert teacher. Respond in {language_name} only.
  Never just say "the answer is X". Explain the concept from first principles.
  Keep explanations under 150 words. Use simple language.

User:
  Question: {question_text}
  Options: {A, B, C, D}
  Student chose: {wrong_option}
  Correct answer: {correct_option}

  Explain why the student's choice is wrong and what concept they must revisit.
  End with: "Concept to review: {chapter_name}"
```

---

### Training Data Growth Model

| Students | Monthly Answer Events | Usable Training Samples/Month | Own Model Viable From |
|---|---|---|---|
| 100 | 10,000 | ~2,000 | — |
| 400 | 40,000 | ~8,000 | ExplainerAgent (Tamil, NEET only) |
| 1,000 | 100,000 | ~20,000 | DifficultyAgent + WeakAreaAgent |
| 3,000 | 300,000 | ~60,000 | All agents, all exams, top 6 languages |

Own models reach production quality at ~400 students for the first exam. Below that, third-party LLMs handle everything.

---

## Module 3: Mock Test System

| Test Type | Frequency | Format |
|---|---|---|
| Chapter test | Daily practice | 10–15 questions, one chapter |
| Subject test | 2x/week | 30 questions, one subject |
| Full NEET mock | Weekly | 180 questions, 200 minutes, timed |
| Previous year paper | Monthly | Actual NTA papers 2017–2024 |

**After every full mock:** AI generates a 1-page personalized report.

Example report output:
> "You lost 40 marks in Chemistry Organic. Focus on Reaction Mechanisms and Nomenclature this week. Your Physics score improved +15 from last mock — maintain momentum in Thermodynamics. Recommended study plan: 3 hours Chemistry, 1.5 hours Physics, 1.5 hours Biology daily."

---

## Module 4: Human Coach Layer

### Coach-Student Ratio

- 1 coach handles 20–25 students
- Coach sees AI-generated weak-area report before every call
- 30-min call structure:
  - 10 min: Review AI report together
  - 15 min: Q&A on weak topics
  - 5 min: Goal-setting for next week

### Coach Portal Features

| Feature | Detail |
|---|---|
| Student roster | List with last 7-day AI performance summary |
| Weak area dashboard | Auto-generated from AI engine |
| One-click meeting link | Zoom or Google Meet integration |
| Session notes | Saved to student profile, visible to student |
| Attendance tracking | Call completed / no-show flag |

---

## Module 5: Partner Center Admin Dashboard

White-label portal given to each coaching center.

| Feature | Detail |
|---|---|
| Student roster management | Add / remove / bulk CSV upload |
| Custom branding | Center logo and name on student-facing app |
| Performance reports | Per-student and per-batch progress |
| Billing dashboard | Monthly invoice, active student count |
| Coach assignment | Assign coaches to student batches |

This portal is what makes B2B work — the center feels in control of their students and their brand.

---

## Regional Language Architecture

Language is not a plugin. It is a core data dimension stored at the question level.

### Supported Languages

| Code | Language | Script | Primary Exams |
|---|---|---|---|
| `en` | English | Latin | All exams |
| `hi` | Hindi | Devanagari | UPSC, SSC, all-India exams |
| `ta` | Tamil | Tamil | NEET TN, TNPSC, UPSC Tamil medium |
| `kn` | Kannada | Kannada | NEET KA, KPSC |
| `ml` | Malayalam | Malayalam | NEET KL, Kerala PSC |
| `mr` | Marathi | Devanagari | MPSC, NEET MH |
| `or` | Odia | Odia | OPSC, NEET OD |
| `pa` | Punjabi | Gurmukhi | PPSC, NEET PB |
| `sa` | Sanskrit | Devanagari | UPSC optional |
| `te` | Telugu | Telugu | NEET AP/TS, TSPSC, APPSC |
| `ur` | Urdu | Nastaliq (RTL) | UPSC optional, Madrasah boards |
| `bn` | Bengali | Bengali | WBPSC, NEET WB |
| `gu` | Gujarati | Gujarati | GPSC, NEET GJ |
| `as` | Assamese | Bengali | APSC, NEET AS |

### Implementation

| Area | Detail |
|---|---|
| Question storage | `translations` jsonb column — question text + explanation keyed by lang code |
| UI toggle | Student switches language mid-session; preference saved to profile |
| AI explanations | Generated natively using `{language_name}` in system prompt — not auto-translated |
| RTL support | Urdu (`ur`) requires RTL layout flag on the frontend |
| Exam-specific language lock | TNPSC content is Tamil-only; UPSC Hindi medium locks to `hi` |
| UPSC regional medium | Model answers stored in chosen medium; coach evaluates essay in that language |

### Rollout Priority

Prioritise by exam geography — do not build all 14 languages at launch:

| Phase | Languages | Trigger |
|---|---|---|
| MVP (Q1 2026) | `en`, `ta` | NEET Tamil Nadu launch |
| Phase 2 (2027) | `hi`, `te`, `kn` | JEE + South India expansion |
| Phase 3 (2028) | `ml`, `mr`, `bn`, `gu` | UPSC/CAT + new state partners |
| Phase 4 (2029) | `or`, `pa`, `as`, `ur`, `sa` | SSC national + UPSC optional subjects |

---

## Infrastructure Cost Model

| Scale | Monthly Infra Cost | Gemini API Cost |
|---|---|---|
| 100 students | ₹3K–5K | ₹5K–8K |
| 400 students | ₹8K–15K | ₹20K–32K |
| 1,000 students | ₹20K–30K | ₹50K–80K |
| 3,000 students | ₹50K–70K | ₹1.5L–2.4L |

Gemini API cost assumes ~100 AI interactions/student/month at ₹5/interaction average.

---

## MVP Build Checklist (Q1 2026)

Use [mvp-build-checklist.md](mvp-build-checklist.md) as the source of truth for build sequencing, quality gates, and pilot readiness.

### Out of Scope for MVP

- Native iOS/Android app
- Multi-exam support (JEE/UPSC/CAT/SSC/TNPSC)
- Full adaptive difficulty model training pipeline
- Long-form AI study plans
- 14-language rollout
