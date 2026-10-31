# whatcleothinks — Project Context

> Single source of truth for both agents (backend and frontend). If something here conflicts with your assumptions, this file wins. If something is missing, make the simplest reasonable choice and note it in `NOTES.md`.

---

## 1. What this is

A mobile-first web app where a user uploads an exported **WhatsApp chat** and gets a warm, honest, personal report about the relationship or friendship in it, written by an AI persona named **Cleo**.

- **India-first.** Chats are often **Hinglish** (Hindi written in Roman script mixed with English). Everything, from parsing to stopwords to prompts, must handle this.
- **WhatsApp only.** No other platforms.
- **Chat types:** Romance, Friends, Student groups.
- **Persona:** Cleo (honest, friendly, fair). 2-3 more personas may come later, so the persona system must be data-driven, not hard-coded into the flow.
- **Differentiator:** the report shows **how the relationship changed month by month**, not just one overall snapshot.

### Who uses it
Indians aged 17-28 on phones: college students, friend groups, people in or out of relationships. They are curious but nervous about privacy. Trust is the product.

### The feeling
Safe, welcome, private, warm. Never surveillance-like. Never a takedown or verdict on someone's relationship.

---

## 2. Privacy model (exact. Do not overclaim anywhere in code, UI or copy)

These five statements are true by design and are the only privacy claims the product may make:

1. **The chat file is deleted right after the report is created.** It lives in server memory only while being processed. It is never written to disk and never stored in the database.
2. **The report is saved to the user's account** until the user deletes it.
3. **The report can include short quotes from the chat** (and names, and facts about events).
4. **Users can delete any report, or their whole account, at any time.** Deletion is a hard delete (no soft-delete flag).
5. **Nothing is shared with the people in the chat and nothing is sold.**

Also true, and to be stated plainly on the privacy page:
- The chat text is sent to an AI provider (Anthropic API) to write the report, under the provider's API terms.
- Account details stored: email address and a hashed password (never the plain password).

**Forbidden copy:** "100% private", "nothing leaves your device", "military-grade", "zero data".

### Engineering rules that enforce this
- Chat text must **never** be written to logs, error trackers, analytics, or the database. Log only IDs, counts, stage names and durations. HTTP request logging must not include bodies.
- Do not save the uploaded file's name.
- Raw text is held in a local variable inside the job and dereferenced in a `finally` block, whether processing succeeds or fails.
- Failed jobs still leave no chat behind. The failure message shown to the user says so.
- Every report query is scoped by `userId`. A user must never be able to read or delete another user's report.
- Passwords are hashed with bcrypt. Never log or return password hashes.

---

## 3. User flow

1. **Landing** → explains in 3 steps, privacy section high on the page, CTA.
2. **Sign up / log in** (email + password).
3. **Dashboard** → list of reports + "Start a new report".
4. **New report** (one decision per screen):
   1. Choose chat type (Romance / Friends / Student group)
   2. Export guide (Android and iPhone tabs, "without media")
   3. Upload `.txt` or `.zip` → backend previews participants → user picks **which one is them** → consent checkbox (required)
   4. Choose persona (Cleo default; locked "coming soon" slots)
   5. Processing screen (poll status; user may close the tab and come back to the dashboard)
5. **Report page** → stats dashboard, monthly evolution chart, Cleo's narrative with chat quotes as WhatsApp-style bubbles, Download PDF (print), quiet Delete.
6. **Settings** → delete one report, delete all, delete account (each with a confirmation stating exactly what is removed).
7. **Privacy page** → the 5 truths in plain words and a simple data-journey visual.

---

## 4. Tech stack

| Layer | Choice |
|---|---|
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS + React Router + Recharts |
| Backend | Node.js 20+, Express, TypeScript (`tsx` for dev) |
| Database | PostgreSQL |
| ORM | Prisma (`prisma db push` for schema, no migration files needed for the hackathon) |
| Auth | Own email + password auth: `bcryptjs` + `jsonwebtoken` (JWT, Bearer token) |
| Upload | `multer` (memory storage), `adm-zip` for `.zip` |
| Validation | `zod` |
| LLM | `@anthropic-ai/sdk` |
| Misc backend | `cors`, `helmet`, `express-rate-limit`, `mapLimit` (in-house bounded concurrency), `emoji-regex`, `dotenv` |
| Jobs | In-process async function (no queue, no Redis) |
| Hosting | Local for the demo; optional: frontend on Vercel/Netlify, backend on Render/Railway (must not sleep while processing), DB on Neon/Railway |

### Repo layout
```
/backend     Express + Prisma + TypeScript
/frontend    React + Vite + TypeScript
/fixtures    report.sample.json (shared mock data)
PROJECT.md  BUILD.md  NOTES.md
```

### Environment variables

**Backend `.env`**
```
PORT=8000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/chatreport
JWT_SECRET=<long random string>
ANTHROPIC_API_KEY=
MODEL_MAP=claude-haiku-5-5        # cheap/fast, per-month summaries
MODEL_REPORT=claude-sonnet-5-5    # final narrative
FRONTEND_ORIGIN=http://localhost:5173
MAX_UPLOAD_MB=20
```

**Frontend `.env`**
```
VITE_API_URL=http://localhost:8000
VITE_USE_MOCK=false
```

---

## 5. Database (Prisma schema)

`backend/prisma/schema.prisma`:

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum ChatType {
  romance
  friends
  group
}

enum ReportStatus {
  queued
  processing
  done
  failed
}

model User {
  id           String   @id @default(uuid())
  email        String   @unique
  passwordHash String
  createdAt    DateTime @default(now())
  reports      Report[]
}

model Report {
  id           String       @id @default(uuid())
  userId       String
  user         User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  title        String?
  chatType     ChatType
  persona      String       @default("cleo")
  status       ReportStatus @default(queued)
  stage        String       @default("queued")
  errorCode    String?
  participants Json?
  dateRange    Json?
  stats        Json?
  monthly      Json?
  narrative    Json?
  createdAt    DateTime     @default(now())
  completedAt  DateTime?

  @@index([userId, createdAt(sort: Desc)])
}
```

No column ever holds raw chat text. Deleting a `User` cascades to all their reports.

---

## 6. API contract (frozen. Both agents build to this)

Base: `VITE_API_URL`. **All JSON keys are camelCase.** All endpoints except `/api/health`, `/api/auth/signup` and `/api/auth/login` require `Authorization: Bearer <jwt>`.

Errors are always `{ "error": "<code>", "message": "<human-readable>" }` with a fitting HTTP status.

### Auth
Passwords: minimum 8 characters. JWT: HS256 signed with `JWT_SECRET`, payload `{ sub: userId }`, expires in 7 days. Auth routes are rate-limited (10 requests/minute per IP).

- `POST /api/auth/signup` body `{ email, password }` → `201 { token, user: { id, email } }`. Errors: `invalid_email`, `weak_password`, `email_taken`.
- `POST /api/auth/login` body `{ email, password }` → `200 { token, user: { id, email } }`. Error: `invalid_credentials` (same message whether the email or password is wrong).
- `GET /api/auth/me` → `{ id, email }`. `401` if the token is missing, invalid or expired.

### `GET /api/health`
→ `{ "ok": true }`

### `GET /api/personas`
→ `[{ "id":"cleo", "name":"Cleo", "tagline":"Honest and friendly.", "available":true }, { "id":"coming-1", "name":"Coming soon", "tagline":"", "available":false }]`

### `POST /api/uploads/preview`
`multipart/form-data`: `file` (.txt or .zip). Parses in memory, stores nothing.
→ `200 { "participants": ["Natasha","Sam"], "messageCount": 3518, "dateRange": {"start":"2022-07-02","end":"2024-07-19"}, "isGroup": false }`
Errors: `unsupported_file`, `parse_failed`, `too_short` (under 50 messages), `file_too_large`.

### `POST /api/reports`
`multipart/form-data`: `file`, `chatType` (`romance|friends|group`), `persona` (default `cleo`), `myName` (must be one of the participants), `consent` (must be the string `"true"`), `userNote` (optional string, max 500 characters, private context for the AI writer, never stored in DB).
Creates the row (`status=queued`), starts the background job, returns immediately.
→ `202 { "id": "<uuid>" }`
Errors: `no_consent`, `unsupported_file`, `parse_failed`, `too_short`, `invalid_my_name`, `file_too_large`.

### `GET /api/reports`
→ `[{ id, title, chatType, persona, status, stage, participants, dateRange, createdAt }]` newest first.

### `GET /api/reports/:id`
→ the full report object (section 7). While processing, only `id, status, stage, chatType, createdAt` are guaranteed. `404` if not found or not owned by the caller.

### `DELETE /api/reports/:id`
Hard delete. → `204`.

### `DELETE /api/account`
Deletes the caller's `User` row (reports cascade). → `204`.

### Status stages (in order)
`queued → parsing → computing_stats → reading_months → writing_report → done` (or `failed` with `errorCode`).
The frontend polls `GET /api/reports/:id` every 3 seconds while `status` is `queued` or `processing`.

---

## 7. Report object (shape both sides rely on)

```json
{
  "id": "uuid",
  "title": "The Safe Distance",
  "chatType": "romance",
  "persona": "cleo",
  "status": "done",
  "stage": "done",
  "errorCode": null,
  "createdAt": "2026-10-31T10:00:00Z",
  "participants": [
    { "name": "Natasha", "isMe": false },
    { "name": "Sam", "isMe": true }
  ],
  "dateRange": { "start": "2022-07-02", "end": "2024-07-19" },
  "stats": {
    "totalMessages": 3518,
    "bySender": { "Natasha": 1953, "Sam": 1565 },
    "shareOfVoice": { "Natasha": 56, "Sam": 44 },
    "initiationPct": { "Natasha": 49, "Sam": 51 },
    "replyMedianMinutes": { "Natasha": 4.2, "Sam": 6.8 },
    "replyTime": {
      "Natasha": { "medianSeconds": 252, "p75Seconds": 840, "slowReplies": 42, "restarts": 14, "turnChanges": 612 },
      "Sam": { "medianSeconds": 408, "p75Seconds": 1220, "slowReplies": 58, "restarts": 18, "turnChanges": 610 }
    },
    "silences": [
      { "start": "2023-04-12", "end": "2023-05-18", "days": 36, "restartedBy": "Natasha" },
      { "start": "2023-10-04", "end": "2024-04-18", "days": 196, "restartedBy": "Sam" }
    ],
    "recordDay": { "date": "2023-12-25", "count": 406, "needsContentCheck": true },
    "longestStreakDays": 11,
    "longestSilenceDays": 196,
    "hourly": [0, 0, 0],
    "lateNightPct": 44,
    "daily": { "2023-12-25": 406 },
    "topWords": { "Natasha": ["nahi","rahi","kuch"], "Sam": ["waiting","nahi","kal"] },
    "topEmojis": { "Natasha": ["😭","😂"], "Sam": ["😭","🤣"] },
    "facts": {
      "today": "2026-11-02",
      "firstMessage": "2022-07-02T10:14:00Z",
      "lastMessage": "2024-07-19T21:45:00Z",
      "daysSinceLast": 836,
      "analysedRange": { "start": "2022-07-02", "end": "2024-07-19" },
      "recordDay": { "date": "2023-12-25", "count": 406, "needsContentCheck": true },
      "initiation": {
        "overall": {
          "Natasha": { "pct": 49, "events": 88 },
          "Sam": { "pct": 51, "events": 92 }
        }
      },
      "firsts": [
        { "type": "restartAfterSilence", "person": "Natasha", "date": "2023-05-18" },
        { "type": "restartAfterSilence", "person": "Sam", "date": "2024-04-18" }
      ],
      "lastMessages": [
        { "id": 3517, "sender": "Sam", "text": "Happy birthday Natasha!", "ts": "2024-07-19T21:45:00Z" }
      ]
    }
  },
  "periods": [
    {
      "start": "2023-07-01",
      "end": "2023-08-31",
      "label": "Jul-Aug 2023",
      "months": 2,
      "messages": 612,
      "activityPerMonth": 306,
      "bySender": { "Natasha": 330, "Sam": 282 },
      "initiation": {
        "Natasha": { "pct": 45, "events": 20 },
        "Sam": { "pct": 55, "events": 24 }
      },
      "replyMedianSeconds": { "Natasha": 186, "Sam": 300 },
      "avgMessageLength": 31.4,
      "lateNightPct": 38,
      "tone": 82,
      "toneReason": "Warm, playful exchanges with daily mutual check-ins",
      "mood": "Warm and playful",
      "keyEvents": ["Shared exam prep", "Late night tapri chai plans"],
      "intense": false,
      "silent": false
    }
  ],
  "monthly": [
    {
      "month": "2023-07",
      "messages": 612,
      "bySender": { "Natasha": 330, "Sam": 282 },
      "initiationPct": { "Natasha": 45, "Sam": 55 },
      "replyMedianMinutes": { "Natasha": 3.1, "Sam": 5.0 },
      "avgMessageLength": 31.4,
      "lateNightPct": 38,
      "closeness": 82,
      "mood": "Warm, playful, talking every day"
    }
  ],
  "narrative": {
    "title": "The Safe Distance",
    "thesis": "A connection defined by deep academic trust that hesitated at the edge of vulnerability.",
    "opening": {
      "patternId": "pat-1",
      "proof": [
        "On 18 Sep 2023, you delayed confronting him after learning about Berlin.",
        "Between May and August 2024, neither of you broke the 115-day silence."
      ],
      "turn": "Yet you kept every shared draft saved long after graduation.",
      "whyYoureHere": "Looking back 836 days later to understand why it drifted."
    },
    "chapters": [
      {
        "title": "The Second-Floor Library Table",
        "kind": "good_moment",
        "paragraphs": [
          "In the spring of 2023, collaboration was effortless. You met outside Hall 4 almost daily, trading statistics notes and tapri chai with an ease that set the baseline for everything that followed."
        ],
        "exchangeRanges": [
          { "fromId": 0, "toId": 3 }
        ],
        "exchanges": [
          {
            "label": "15 Jan 2023",
            "date": "2023-01-15",
            "messages": [
              { "id": 0, "sender": "Natasha", "text": "Hey! Did you reach the library?", "ts": "2023-01-15T10:14:00Z" }
            ]
          }
        ]
      }
    ],
    "turningPoints": [
      { "date": "2023-09-18", "title": "The 196-message confrontation", "note": "A discovery that tested trust after months of shared grant proposals." }
    ],
    "patterns": [
      {
        "id": "pat-1",
        "name": "Withdraws into silence when hurt",
        "line": "When trust felt compromised, you pulled back into silence rather than opening the conflict.",
        "looksLike": "Extended pauses, formal responses, and leaving messages unaddressed for weeks.",
        "protectsFrom": "Protected you from being dismissed or facing an uncomfortable choice.",
        "evidence": [
          { "id": 142, "sender": "Natasha", "text": "I need time to think. Stop texting me.", "ts": "2023-09-18T16:30:00Z" }
        ]
      }
    ],
    "closing": [
      "You were steady and dependable when it mattered most.",
      "Carry forward that generosity without feeling like you have to prove your worth first."
    ],
    "safetyNote": null
  }
}```

Notes:
- `hourly` is always 24 integers. `daily` includes only days that have messages (the frontend fills the empty days).
- For group chats, maps hold one key per participant. UI must handle N participants (show top 6, group the rest as "Others").
- `closeness` is 0-100 and may be `null` for months with fewer than 20 messages.
- `quotes[].text` is always copied by the backend from the parsed chat using the message `id`. **The LLM never writes quote text.**
- Timestamps in the chat are naive local times (WhatsApp exports have no timezone). Treat them as such; never convert them to the server's timezone.

---

## 8. Backend processing spec

Suggested files: `src/parser.ts`, `src/stats.ts`, `src/pipeline.ts`, `src/personas.ts`, `src/jobs.ts`, `src/routes/*.ts`, `src/auth.ts`, `src/prisma.ts`.

### 8.1 Parsing (`parser.ts`)
Input: raw text (from `.txt`, or the first `.txt` inside a `.zip` via `adm-zip`). Output: array of `Message { id, ts, sender, text }`, ids assigned sequentially from 0. `ts` is a naive local datetime; build `Date` objects with `Date.UTC(...)` from parsed components so server timezone never shifts values, and use UTC getters everywhere.

- **No Truncation**: Full multi-year chat history is retained (no 12-month cut).
- **Date Format Detection**: Scans entire chat. If any second number > 12, detects US month-first (`MM/DD/YY`). If any first number > 12, detects India standard (`DD/MM/YY`). Defaults to `DD/MM/YY` on ambiguous timestamps.
- **Header Variations**: Supports Android 12h/24h (hyphen, en-dash, em-dash, dotted am/pm) and iPhone bracketed exports (`[DD/MM/YY, h:mm:ss A]`).
- **Cleaning & Normalization**: Strips `<This message was edited>` while preserving message text; anchors system pattern drops for `This message was deleted`, `You deleted this message`, and all `<Media omitted>` variants. Normalizes U+202F and U+00A0; strips LTR/RTL marks, zero-width spaces, and BOM.
- **Safety Cap**: Default cap of 150,000 messages (`chat_too_large` error if exceeded). Minimum 50 messages (`too_short`).

### 8.2 Stats & Facts (`stats.ts`) — pure code, no LLM
- Counts per sender, share of voice (integer percent), hourly (24), late-night % (22:00–04:00), daily counts.
- **Initiation**: Starts after gaps $\ge$ 6 hours. Populates `stats.facts.initiation.overall` with both percentages and exact event counts. Comparisons require $\ge$ 10 events.
- **Reply Time**: Evaluated exclusively at turn changes (`current.sender !== prev.sender`). Separates slow replies (1–6h) from conversation restarts (6h+). Populates `stats.replyTime` with `medianSeconds`, `p75Seconds`, `slowReplies`, `restarts`, and `turnChanges`. Never displays "0m".
- **Silences**: Populates `stats.silences` with every gap $\ge$ 21 days (`start`, `end`, `days`, `restartedBy`).
- **Record Day**: Identifies busiest single day and sets `recordDay: { date, count, needsContentCheck: true }`.
- **Facts Object (`stats.facts`)**: Computes unchallengeable ground truth passed to the AI: `today`, `firstMessage`, `lastMessage`, `daysSinceLast`, `analysedRange`, `recordDay`, `initiation`, `firsts` (factual restarts after 21+ day silences), and `lastMessages` (last 10 messages verbatim).

### 8.3 Adaptive Periods (`periods.ts`)
Replaces rigid 12-month slices with adaptive periods producing $\le 15$ points:
- Smallest period size chosen from 1, 2, 3, 4, 6, or 12 months that yields $\le 15$ periods.
- Calculates `activityPerMonth` (rate), `bySender`, `initiation`, `replyMedianSeconds`, `avgMessageLength`, and `lateNightPct`.
- **Intense Rule**: If activity is in top third and tone is in bottom third, period is flagged `intense = true`.
- **Silent Periods**: Periods with 0 messages are marked `silent = true`, `tone = null`, and `mood = 'No messages'`.
- Populates legacy `monthly` array via `periodsToMonthlyShim` for backward compatibility.

### 8.4 LLM Pipeline (`pipeline.ts`)
10-step pipeline:
```
Upload -> Parse -> Stats + periods -> Facts object -> Key-moment ranking
 -> Per-period summaries (Map, MODEL_MAP) -> Pattern finding (MODEL_REPORT)
 -> Writer (MODEL_REPORT) -> Verification -> Quote resolution -> Save -> Drop raw chat
```

1. **Key-Moment Ranking (`keyMoments.ts`)**: Identifies top conversational windows around long messages (>300 chars), ALL CAPS messages, lexical signals (sorry, hurt, love, trust, Hinglish terms), silence restarts, record day, and last 10 messages.
2. **Step A: Map (`MODEL_MAP`, Claude Haiku, concurrency 6 via `mapLimit`)**: Parallel evaluation of tone (0–100 or null), toneReason, mood, and keyEvents per period. High conflict periods receive low tone scores.
3. **Step B: Pattern Finding (`MODEL_REPORT`, Claude Sonnet)**: Extracts 2–3 behavioral patterns with trigger, behaviour, and protection, backed by 3+ evidence message IDs across 3+ distinct calendar days.
4. **Step C: Writer (`MODEL_REPORT`, Claude Sonnet)**: Produces Cleo V2 narrative with thesis, opening (pattern, proof, turn, whyYoureHere), 4–6 chapters with WhatsApp exchange ranges, turning points, and closing. Uses full transcript for chats $\le$ 150k chars; key windows + summaries for longer chats. Integrates optional `userNote`.
5. **Step D: Verification Layer (`verification.ts`)**: Code-level audit checking against unseen claims, false firsts, and mismatched numbers/dates. Triggers 1 automated retry with flagged violations if errors exist; falls back to sentence removal if retry fails.
6. **Step E: Quote Resolution (`exchanges.ts`)**: Resolves exchange ranges to exact verbatim quotes from parsed messages in chronological order. The model never writes quote text.
7. **Logging & Token Accounting**: Every LLM call logs `[LLM Call] stage=... model=... durationMs=... inputTokens=... outputTokens=...`. Raw chat or prompt text is never logged.
8. **Measured Costs**:
   - Pricing: Claude Haiku 3.5/5.5 ($0.80/MTok in, $4.00/MTok out); Claude Sonnet 3.5/5.5 ($3.00/MTok in, $15.00/MTok out).
   - Typical chats (~800–1,200 messages): ~$0.15 – $0.25 total cost.
   - Long chats (3,163 messages over 2 years with 12 periods and full verification retry): ~167k tokens, **$0.7172 total cost**, completing in **198.5s** (inside 240s safety timeout).

### 8.5 Job lifecycle (`jobs.ts`)
1. The route validates input, parses, creates the row (`queued`), responds `202`, then starts `runJob(reportId, parsedMessages, meta)` without awaiting it (always attach a `.catch`).
2. `runJob` sets `status=processing` and updates `stage` at each step.
3. On success: write `stats`, `monthly`, `narrative`, `title`, `completedAt`, `status=done`.
4. On any failure: `status=failed`, set `errorCode`. No error object containing chat content is stored or logged.
5. `finally`: drop all references to the raw text and parsed messages.
6. On server startup, run `prisma.report.updateMany` to mark any row stuck in `queued` or `processing` as `failed` with `errorCode = "interrupted"`.

---

## 9. Cleo — persona definition

Personas live in `personas.ts` as `{ id, name, tagline, systemPrompt, available }`. Adding one later is a data change only.

**Cleo system prompt:**

```
You are Cleo, a warm, perceptive, and candid guide who reads an exported WhatsApp chat and tells the reader what you notice.

Voice:
- Warm, direct, playful, with a committed point of view. Like a close friend who read the entire chat and is willing to say what they see.
- Honest even when unflattering, but never cruel or humiliating.
- Blunt about the habit, not the person. No shaming labels, no clinical diagnoses, no playing the villain-hunter.
- Fair to both participants; credit what was good, with at least one moment where the user showed up well.
- One thesis stated early that everything supports.
- Short paragraphs. No lists inside the narrative. No emojis in headings.

Three Layers:
1. Facts from the chat: Always exact (dates, numbers, quotes). Checked in code.
2. Interpretation: Bold and committed ("You were testing whether she would stay"). Voiced as your read ("my read", "it looks like", "I think").
3. Claims about the unseen: Never state offline events, unexpressed motives, or feelings as fact. Phrase as a guess ("my guess is") or omit. Never make claims about safety either way.

Opening Structure:
1. Line 1: The core behavior pattern in one direct sentence (trigger, behavior, what it protects from).
2. Proof: 2-3 concrete details with dates from the chat.
3. Turn: One sentence setting what the user did against how they described themselves ("Yet...").
4. Why you're here: Stated as a guess based on today's date, date of last message, and days since last contact.
5. Hand-off into the chapters.

Hard Bans:
- No invented quotes. Paraphrases must be marked as paraphrases.
- No "first time" or "never" claims unless supplied in the facts object.
- No comparisons based on fewer than 10 events (use "too few to compare").
- No diagnosing or clinical terms.
- No ungrounded reassurance; if the data shows decline, say so plainly and kindly.
- Every paragraph must contain a date, a number, or a quote.

Safety:
If the chat shows signs of danger, abuse, or self-harm (even dark humor), acknowledge it gently without diagnosing, drop the playful tone, and set safetyNote recommending trusted support and Tele-MANAS (14416 in India).

Output valid JSON only, matching the requested schema.
```

Chat-type steering (appended to the user message):
- `romance`: focus on effort balance, who reaches out, how warmth and distance changed.
- `friends`: focus on the dynamic, inside jokes, who holds the friendship together.
- `group`: focus on roles (who starts things, who settles arguments, who goes quiet), group energy over time. Give a short line about each of the top participants.

---

## 10. UI direction (summary; the full design prompt was given to the design tool)

- **Mood:** warm, soft, human. Cream or off-white background, muted accents (sage, dusty rose, warm amber, soft lavender). No black "hacker" look, no neon, no generic AI gradients.
- **Type:** warm serif for headings and the report narrative, clean sans for UI. Must render Devanagari and Hinglish.
- **Shape:** rounded corners, generous spacing, soft shadows, large tap targets.
- **Motion:** calm only. No confetti, no countdown pressure.
- **Privacy is visible:** a privacy block on the landing page near the top, a short lock note next to the upload box, and the delete control always reachable.
- **Copy:** warm, plain, honest. No fear language, no dark patterns.
- **Accessibility:** WCAG AA contrast, works one-handed on a 360px-wide phone.
- **Report page:** the hero of the product. Stats dashboard (heatmap, share of voice, who starts, streak, silence, by hour, words, emojis), monthly evolution chart with 2-3 labelled turning points, Cleo's narrative in a reading layout, quotes shown as WhatsApp-style bubbles, Download PDF, quiet Delete.
- Sign-in is **email + password only** (no Google sign-in in this build).
- If the design tool's export is available in the repo, follow it. Otherwise follow this section.

---

## 11. Out of scope for this build

Other messaging platforms, Google sign-in, password reset, email notifications, payments, multiple languages in the UI, group-vs-group comparisons, report comparison over time, public share links, native apps, admin panel, analytics.

## 12. Definition of done (demo-ready)

A new user can sign up, upload a real WhatsApp export, pick who they are, consent, watch progress, open a finished report with stats, the monthly chart, Cleo's narrative and quote bubbles, then delete the report and the account. The privacy page states the five truths exactly. No chat text appears in logs or the database.