# whatcleothinks — Handoff & Progress Notes

### Integration Status
- T+0: Project initialized. Git repo initialized. Contract verified from `PROJECT.md` and `BUILD.md`.
- T+2: Fixture `fixtures/report.sample.json` created matching full Report object schema (8 months, 2 participants, 5 sections, 3 turning points, 5 quotes).
- DONE A1 @ T+10: Backend scaffold, Prisma schema pushed to Render PostgreSQL, JWT & bcrypt auth, `/api/auth/signup`, `/api/auth/login`, `/api/auth/me`, `/api/health`, `/api/personas`.
- DONE A2 @ T+22: Parser (`src/parser.ts`), stats & monthly calculation (`src/stats.ts`), Hinglish stopword list, emoji-regex, `npm run debug:stats` script (executes in 8ms), 14 unit tests in Vitest.
- DONE A3 @ T+35: Memory-only Multer uploads, `POST /api/uploads/preview`, `POST /api/reports`, in-process async job lifecycle (`queued -> parsing -> computing_stats -> reading_months -> writing_report -> done`), `GET /api/reports`, `GET /api/reports/:id`, `DELETE /api/reports/:id`, `DELETE /api/account`, startup recovery for interrupted jobs.
- DONE A4 @ T+48: Full Anthropic LLM pipeline with Map (parallel `p-limit(5)` with Claude Haiku) and Reduce (Claude Sonnet), prompt injection safeguards, quote resolution (LLM never invents quotes; backend resolves from parsed IDs), and high-fidelity fallback stub generator.
- DONE A5 @ T+58: Hardening complete. Strict user isolation / ownership verified (404 on cross-user access/deletion), upload size and MIME validations, server restart hook verified, zero chat text or request bodies logged (audit passed). 36 tests passing across 4 test suites.
- DONE A6 @ T+65: `backend/README.md` created with installation, configuration, and verification instructions.
- DONE B1 @ T+8: Vite React + TypeScript scaffold initialized, design tokens and typography loaded (`Playfair Display`, `Plus Jakarta Sans`, Devanagari fallbacks), `lib/api.ts` typed fetch client with Bearer auth and mock support, `AuthContext` with JWT storage and session restoration.
- DONE B2 @ T+20: Landing page with 3 steps, high-prominence privacy block with the five truths verbatim, blurred preview card, CTA; kind email+password Login and Signup pages; Plain-words Privacy page with the five truths and visual data journey.
- DONE B3 @ T+35: Dashboard with report cards & empty state; 4-step New Report stepper (Chat type -> Export guide with Android/iPhone tabs -> Upload dropzone with preview, participant picker, and consent -> Persona selection); live Processing screen with Cleo avatar, stage updates, and 3-second polling.
- DONE B4 @ T+50: Report page with full modular architecture: `StatsDashboard` (Calendar Activity Heatmap, Share of Voice, Initiation balance, Streaks/Silence/Peak metrics, 24-hr late night chart, Top Hinglish words & emojis), `MonthlyEvolution` (closeness area trajectory, turning point cards), and `NarrativeView` (Cleo's reflection, WhatsApp-style `ChatBubble` quotes, caring safety note). Pause & breathe modal affordance, PDF print stylesheet, and quiet deletion modal.
- DONE B5 @ T+62: Settings page with report deletion, delete-all, and permanent account removal modal. Loading skeletons, comprehensive error boundaries, and API error code mapping.
- DONE B6 @ T+70: Production build verified clean (`tsc -b && vite build` in 2.4s). Contrast and touch targets verified for mobile (360px+), zero chat logging verified, `frontend/README.md` created. End-to-end integration verified with live backend and PostgreSQL.

### UI Redesign Audit (Replacing Generic / AI Look)
1. Palette & Typography: Removed cream/terracotta/dusty-rose colors, serif headings, and blur gradients; migrated to clean white (#FFFFFF), subtle surface (#F6F6F4), border (#E5E5E1), dark text (#1A1A1A), and marigold accent (#F2B01E) using Google Fonts Figtree.
2. Structure & Hierarchy: Eliminated nested rounded cards, pill badge overload, traffic-light fake windows, and decorative entrance animations in favor of clean 1px borders, generous whitespace, and sharp 8px/12px radii.
3. Brand & Consistency: Extracted single brand constant `BRAND_NAME` in `src/brand.ts`; eliminated "whatcleothinks" everywhere; standardized fictional sample data strictly on "Aarav and Meera" and "chat_export.txt".
4. Copy & Banned Words: Stripped out all banned terms ("sanctuary", "haven", "between the lines", "unhurried", etc.); locked privacy statements to the five exact verbatim statements with no overclaiming.
5. Reading Experience: Rebuilt Report page for maximum legibility with sticky in-page nav (Overview · Over time · Cleo's read), WhatsApp-style quote bubbles with date headers and "You" labels, clear stat tiles, and un-gimmicky charts.
- The backend API is fully functional on `http://localhost:8000` (or `PORT=8000`).
- Database is live and synced on Render PostgreSQL.
- When `ANTHROPIC_API_KEY` is set in `.env`, the real Claude pipeline executes; if omitted, the backend generates an authentic data-grounded report using the parsed stats and real quotes from the chat.
- All endpoints conform strictly to `PROJECT.md` Section 6 and Section 7 in camelCase.
- Sample chat fixture for test uploads is available at `backend/tests/sample-chat.txt`.

---

---

---

---

## Round 2 — Chunk 0: Orientation and Baseline

### 1. Key Component Map
- **Parser**:
  - `backend/src/parser.ts`: `parseChat` (L139-L192) parses WhatsApp exports (Android 12h, Android 24h, iPhone brackets via regexes L8-L27). Extracts senders, timestamps, cleans system announcements (`cleanRawText` L30-L50), and computes `dateRange`.
  - Buffer helper: `extractTextFromFileBuffer` (L194-L225) handles `.txt` and `.zip` (via `adm-zip`).
- **Stats Computation**:
  - `backend/src/stats.ts`: `computeStats` (L11-L157) computes `totalMessages`, `bySender`, `shareOfVoice`, `initiationPct` (threshold >= 6h silence), `replyMedianMinutes` (all message pairs), `recordDay`, `longestStreakDays`, `longestSilenceDays`, `hourly` (24 buckets), `lateNightPct` (23:00-05:00), `daily` message counts, `topWords` (filtered against Hinglish stopword list), and `topEmojis`.
- **Monthly Grouping**:
  - `backend/src/stats.ts`: `computeMonthlyStats` (L159-L235) groups messages into `YYYY-MM` buckets, computing message counts, per-person counts, monthly initiation %, monthly reply median minutes, avg message length, and late-night %.
- **12-Month & 40k Message Cap**:
  - `backend/src/jobs.ts`: L55-L70 caps raw messages to 40,000 (`messages.slice(-40000)`), checks the timestamp of the last message, and slices out messages older than 12 months (`messages.filter(m => m.ts >= twelveMonthsAgo)` if filtered length >= 50).
- **Map & Reduce Pipeline Steps**:
  - `backend/src/pipeline.ts`:
    - **Map Step** (L140-L233): Iterates through each month using `pLimit(5)`. For months with >= 20 messages, constructs a prompt with sampled transcript (`sampleMonthTranscript` L56-L92) and calls `MODEL_MAP` (`claude-haiku-5-5`), outputting `{ closeness, mood, keyEvents, notableMessageIds }`. Months with < 20 messages are assigned `closeness: null` and `"Low message volume"`.
    - **Reduce Step** (L265-L365): Aggregates stats, monthly scores, and candidate quotes (up to 40) into a single call to `MODEL_REPORT` (`claude-sonnet-5-5`). Returns `{ title, intro, sections, turningPoints, closing, safetyNote }`.
    - **Fallback Stub** (L410-L556): `generateStubReport` provides algorithmic fallback if `ANTHROPIC_API_KEY` is missing.
- **Quote Resolution**:
  - `backend/src/pipeline.ts`: L367-L393 resolves `quoteIds` from `reduceResult` against `messageMap` built from parsed messages. Populates `{ id, sender, text, ts }` directly from raw parsed chat data (max 8 quotes). The model never writes quote text.
- **Job Lifecycle**:
  - `backend/src/jobs.ts`: `runJob` manages report states: `queued` -> `processing` (`computing_stats` -> `reading_months` -> `writing_report`) -> `done` or `failed`.
  - `backend/src/jobs.ts`: `cleanupInterruptedJobs` marks stale `queued`/`processing` jobs as `failed` (`errorCode: interrupted`) on server launch (`backend/src/index.ts` L17).
  - `backend/src/routes/reports.ts`: `POST /api/reports` creates a DB row and kicks off `runJob` asynchronously, returning `202 Accepted` immediately.
- **`p-limit` Usage**:
  - `backend/src/pipeline.ts`: L2, L141 (`import pLimit from 'p-limit'; const limit = pLimit(5);`) used for concurrency control over Map steps.
- **Frontend Report Components**:
  - `frontend/src/pages/ReportPage.tsx`: Layout container, in-page sticky navigation (`Overview`, `Over time`, `Cleo's read`), PDF print view handler, deletion modal, break reminder.
  - `frontend/src/components/report/StatsDashboard.tsx`: Metric cards, Donut chart for voice/initiation, GitHub-style 52-week activity heatmap, 24h hourly distribution, top words & emojis pills.
  - `frontend/src/components/report/MonthlyEvolution.tsx`: Closeness area/line chart over time, monthly volume stacked bars, turning point cards.
  - `frontend/src/components/report/NarrativeView.tsx`: Cleo's reflection, quote sections with `ChatBubble.tsx`, turning point badges, Tele-MANAS safety banner.
  - `frontend/src/components/report/ChatBubble.tsx`: Styled WhatsApp bubbles with sender indicators, date stamps, and bubble tails.

---

### 2. Test Suite & App Status
- **Backend Test Suite**: Vitest run (`npx vitest run --no-file-parallelism`) passed **36 / 36 tests** across 4 test suites:
  - `tests/parser.test.ts`: 8/8 passed.
  - `tests/stats.test.ts`: 6/6 passed.
  - `tests/integration.test.ts`: 14/14 passed.
  - `tests/hardening.test.ts`: 8/8 passed.
- **Frontend Build**: Vite production build (`tsc -b && vite build`) passed clean with 0 errors.

---

### 3. Baseline Generation & Current Behaviour Note
- **Baseline Report Generated**: `docs/baseline/aarav-meera-v1.json` generated using the live pipeline on `sample_chat_aarav_meera.txt` (100 messages, Aarav & Meera, July 2024 to December 2024).
- **Current Behaviour & Observations**:
  1. **Trajectory Gaps (Low Volume Truncation)**: In the baseline chat, August (19 msgs), September (17 msgs), October (8 msgs), and November (6 msgs) all fell below the arbitrary `20 messages/month` threshold. Consequently, `closeness` was set to `null` and mood to `"Low message volume"`. **66% of the chat's months have no closeness score**, leaving large blank holes in the monthly evolution chart.
  2. **Reply Time Distortion ("0m" and Burst Bias)**:
     - In December, Meera's median reply time is computed as `0` minutes (`replyMedianMinutes: { Aarav: 1, Meera: 0 }`). Exposing "0m" is misleading.
     - Aarav's median reply time is computed as `1` minute in every single month because rapid back-to-back messages inside an ongoing conversation skew the calculation downward; turn changes and restarts after silences are not differentiated.
  3. **Initiation Extreme Percentages**: December shows `Aarav: 100%, Meera: 0%` initiation, but this is based on only 1 conversation start. Exposing percentages without event counts gives an exaggerated impression of one-sidedness.
  4. **Isolated Quotes Without Exchange Context**: The V1 narrative prompts Claude for discrete individual `quoteIds`. The resulting sections feature isolated snippets (e.g. quote 76 and quote 81) rather than cohesive, multi-message dialogue exchanges.
  5. **12-Month Hard Cutoff**: Chats spanning multiple years are truncated to the last 12 months, discarding older history and how the relationship first began.

---

---

## Round 2 — Chunk 1: Infrastructure Fixes

### 1. Changes Implemented
- **Replaced `p-limit` with Local `mapLimit`**:
  - Implemented zero-dependency `backend/src/utils/mapLimit.ts` supporting concurrency-bounded async mapping while preserving input order.
  - Removed `p-limit` from `backend/package.json` and `backend/src/pipeline.ts`, resolving ESM/CommonJS compatibility issues.
- **Vercel Serverless Job Persistence via `waitUntil`**:
  - Installed `@vercel/functions` in `backend/package.json`.
  - In `backend/src/routes/reports.ts`, wrapped background `jobPromise` with `waitUntil(jobPromise)` so the job continues processing after the initial `202 Accepted` response on Vercel.
- **Job Safety Timeout**:
  - Added configurable timeout in `backend/src/jobs.ts` (`JOB_TIMEOUT_SECONDS`, defaulting to 240 seconds).
  - Uses `Promise.race` between job execution and a timeout timer. On timeout, sets `status: 'failed'`, `stage: 'failed'`, and `errorCode: 'timeout'`.
  - In `frontend/src/pages/ProcessingPage.tsx`, added friendly user-facing failure message for `timeout`: `"This chat took longer than expected to process. Your chat file was still deleted."`
- **Selective Startup Hook for Interrupted Jobs**:
  - In `backend/src/jobs.ts`, updated `cleanupInterruptedJobs` to mark as failed only jobs older than 6 minutes (`createdAt: { lt: sixMinutesAgo }`). Newer jobs (< 6 mins) are left untouched, preventing race conditions or false failures during serverless cold starts or concurrent tests.
- **Shared Prisma Client & Connection Pooling**:
  - In `backend/src/prisma.ts`, attached `prisma` client to `globalThis` to guarantee a single shared instance across module re-evaluations and warm function invocations.
- **`file_too_large` Error Message**:
  - Updated `backend/src/middleware/errorHandler.ts` to return `"That file is too big. Please upload the .zip export instead of the .txt."` for Multer `LIMIT_FILE_SIZE`.
  - Updated `frontend/src/pages/NewReportPage.tsx` to display the identical friendly error message.
- **Token & Duration Logging Per Model Call**:
  - In `backend/src/pipeline.ts`, logged `[LLM Call] stage=... model=... durationMs=... inputTokens=... outputTokens=...` for both Map and Reduce calls.
  - Strictly shielded: zero prompt or chat content is ever logged. Thrown LLM errors log only status code and re-throw generic `llm_failed`.

### 2. Verification & Test Results
- **Backend Test Suite**: Vitest (`npx vitest run --no-file-parallelism`) passed **42 / 42 tests (100%)** across 5 suites:
  - `tests/infrastructure.test.ts` (6/6 passed): verified `mapLimit` bounds concurrency and preserves order, empty input, worker error propagation, Prisma singleton, `file_too_large` message, and forced job timeout (`JOB_TIMEOUT_SECONDS=1` marking report as `failed` with `errorCode=timeout`).
  - `tests/hardening.test.ts` (8/8 passed): verified strict ownership, format/length guards, and selective `cleanupInterruptedJobs` (old > 6 min marked failed, recent < 6 min untouched).
  - `tests/integration.test.ts` (14/14 passed): verified full end-to-end report creation, polling with LLM token/duration logging, and cascading account deletion.
  - `tests/stats.test.ts` (6/6 passed).
  - `tests/parser.test.ts` (8/8 passed).
- **Frontend Build**: `tsc -b && vite build` built clean with 0 errors in 10.96s.
- **Git Invariants Maintained**: No commits created, no branches created, no code pushed to remote.

---

## Round 2 — Chunk 2: Remove 12-Month Cap & Adaptive Periods

### 1. Changes Implemented
- **Removed 12-Month Truncation & 40k Message Limit**:
  - In `backend/src/jobs.ts`, removed the slicing to last 40,000 messages and 12-month date filter. The entire chat history is now analysed.
  - Set `dateRange` in the report to the exact dates of the first and last message (`actualDateRange`).
- **Safety Cap on Message Count (`MAX_MESSAGES`)**:
  - Added configurable cap in `backend/src/jobs.ts`, `backend/src/routes/reports.ts`, and `backend/src/routes/uploads.ts` (`MAX_MESSAGES`, default 150,000).
  - Chats exceeding 150,000 messages fail with clear `chat_too_large` message.
  - Handled in `frontend/src/pages/NewReportPage.tsx` and `ProcessingPage.tsx`.
- **Database Schema: Added `periods Json?`**:
  - Added nullable `periods Json?` column to `model Report` in `backend/prisma/schema.prisma` and executed `prisma db push` to synchronize Render PostgreSQL without dropping `monthly`.
- **Adaptive Periods Algorithm (`backend/src/periods.ts`)**:
  - Implemented `choosePeriodSize(totalSpanMonths)`: Selects the smallest period size from `[1, 2, 3, 4, 6, 12]` months that yields at most 15 periods.
  - Generates calendar-aligned period buckets spanning from the first to the last message month.
  - **Last-Period Merge Rule**: If the final period's length is shorter than half the chosen period size (`lastBucket.length < periodSize / 2`), it is merged into the previous period.
  - **Empty Periods**: Months with no messages are marked `silent: true`, `messages: 0`, `activityPerMonth: 0`, and `tone: null`.
  - **Tone Threshold**: Periods with `< 10 * months` messages assign `tone: null` and `mood: 'Low message volume'`.
  - Computes `activityPerMonth` (rate), `bySender`, `initiation` (with event counts and percentages), `replyMedianSeconds` (excluding restarts after 6+ hours of silence), `avgMessageLength`, and `lateNightPct`.
- **Compatibility Shim (`periodsToMonthlyShim`)**:
  - Maps `periods` into the legacy `monthly` format (`month = period.start (YYYY-MM)`, `closeness = tone`, etc.) and stores both in the database.
  - Synchronizes enriched tone and mood from LLM map step into both `monthly` and `periods`.
  - Updated API route `GET /api/reports/:id` and TypeScript definitions (`backend/src/types.ts` and `frontend/src/types.ts`).

### 2. Verification & Test Results
- **Backend Test Suite**: Vitest (`npx vitest run --no-file-parallelism`) passed **59 / 59 tests (100%)** across 6 suites:
  - `tests/periods.test.ts` (15/15 passed): verified `choosePeriodSize` for 6, 15, 24, 36, 60, and 120 months; verified a 2-year chat yields 12 two-month periods; verified last-period merge rule; verified empty silent periods; verified initiation events and reply medians; verified `periodsToMonthlyShim`.
  - `tests/infrastructure.test.ts` (8/8 passed): verified `MAX_MESSAGES` cap throwing `chat_too_large`, and verified full multi-year chat history keeps its full date range (not cut to 12 months) and writes `periods`.
  - `tests/hardening.test.ts` (8/8 passed).
  - `tests/integration.test.ts` (14/14 passed).
  - `tests/stats.test.ts` (6/6 passed).
  - `tests/parser.test.ts` (8/8 passed).
- **Frontend Build**: `npm run build` (`tsc -b && vite build`) built cleanly with 0 errors.
- **Git Invariants Maintained**: No commits created, no branches created, no code pushed to remote.

---

## Round 2 — Chunk 3: Parser Hardening

### 1. Decision on Media and Deleted-Message Lines
- **Decision (Documented)**: Media omitted notices (`<Media omitted>`, `image omitted`, `video omitted`, `sticker omitted`, `audio omitted`, `GIF omitted`, `Contact card omitted`, `document omitted`) and deleted messages (`This message was deleted`, `You deleted this message`) do **NOT** count as text messages.
- **Rationale & Consistency**: WhatsApp system-inserted placeholders do not represent conversational exchanges or linguistic text. Counting them artificially skews message totals, words per message, initiation statistics, and share-of-voice calculations. They are dropped during parsing and do not count anywhere in the dashboard or narrative.

### 2. Implementation Details (`backend/src/parser.ts`)
- **Month-First vs Day-First Detection**:
  - Two-pass scan inspects all candidate timestamped lines across the exported chat.
  - If any line has second number > 12 (`hasSecondGt12`) and no line has first number > 12 (`!hasFirstGt12`), format is resolved as month-first (`MM/DD/YYYY`).
  - If any line has first number > 12 (`hasFirstGt12`), format is resolved as day-first (`DD/MM/YYYY`).
  - Ambiguous dates (where all day/month values <= 12) default to day-first (India standard `DD/MM/YYYY`), unless year is first (ISO `YYYY-MM-DD`).
  - Seamlessly handles US-style formats such as `7/26/24, 12:21 PM - Aarav: text`.
- **System Lines & Security Code Notifications**:
  - Lines lacking sender delimiter `: ` (e.g., `Messages and calls are end-to-end encrypted...`, `Your security code with Aarav changed. Tap to learn more.`, `Missed voice call`) are identified and dropped.
  - `lastLineWasAccepted` state prevents multi-line system announcements from leaking into previous or subsequent user messages.
  - System sender check (`isSystemSender`) catches system notifications that contain a colon.
- **Edited Messages (`<This message was edited>`)**:
  - `cleanMessageText` strips `<This message was edited>` (case-insensitive) from message text.
  - If remaining text is non-empty, the message is retained as an active conversation message. If empty, it is dropped.
- **Deleted Messages & Media Omitted**:
  - Anchored regex patterns in `isSystemMessage` drop deleted messages (`This message was deleted`, `You deleted this message`) and all omitted media variants without false-positiving on normal conversation text containing these words.
- **Unicode & Whitespace Normalization**:
  - `normalizeText` converts `\u202F` (narrow no-break space before AM/PM) and `\u00A0` to standard ASCII spaces.
  - Strips `\u200E` (left-to-right mark), `\u200F` (right-to-left mark), `\u200B` (zero-width space), and `\uFEFF` (BOM).
- **Line Format Variations**:
  - Android regex supports hyphen `-`, en-dash `–`, and em-dash `—`, 12h/24h time, and dotted AM/PM (`a.m.`, `p.m.`, `AM`, `PM`).
  - iPhone regex supports bracketed timestamps with optional seconds, trailing colon, and various time formats.

### 3. Verification & Test Results
- **Unit Tests**: Added 12 comprehensive test cases in `backend/tests/parser.test.ts` (12/12 passed):
  1. Android 12h with uppercase/lowercase AM/PM and en-dash/em-dash.
  2. Android 24h format.
  3. iPhone bracket format with seconds and AM/PM variations.
  4. Month-first date detection (`7/26/24, 12:21 PM` -> July 26, 2024).
  5. Ambiguous date fallback to DD/MM (India standard).
  6. Multi-line message preservation.
  7. Dropping system lines, encryption headers, security code changes, deleted messages, and all media omitted variants.
  8. Stripping `<This message was edited>` while keeping message text and dropping empty messages.
  9. Normalization of `\u202F`, LTR/RTL marks, zero-width space, and BOM.
  10. Multi-line system notification isolation (zero leak into adjacent messages).
  11. `cleanMessageText` casing and spacing tests.
  12. Minimum message threshold check (`too_short`).
- **Full Backend Suite**: **63 / 63 tests passing (100%)** across all 6 test files (`parser.test.ts`, `periods.test.ts`, `stats.test.ts`, `infrastructure.test.ts`, `hardening.test.ts`, `integration.test.ts`).
- **Frontend Build**: `npm run build` (`tsc -b && vite build`) built cleanly with 0 errors.
- **Git Invariants Maintained**: No commits created, no branches created, no code pushed to remote.

---

## Round 2 — Chunk 4: Facts Object and Corrected Metrics

### 1. Implementation Details (`backend/src/stats.ts`)
- **Reply Time at Turn Changes Only**:
  - Evaluated exclusively when `currentMessage.sender !== previousMessage.sender`.
  - Populates `stats.replyTime` per person:
    - `medianSeconds`: Median delay in seconds across normal and slow replies (< 6h). Clamped to at least 1s when turn changes exist to prevent misleading "0m".
    - `p75Seconds`: 75th percentile tail in seconds.
    - `slowReplies`: Total count of replies taking between 1 and 6 hours (`3600 <= diffSeconds < 21600`).
    - `restarts`: Count of messages sent after 6+ hours of silence (`diffSeconds >= 21600`). Restarts are separated from active-conversation median calculations.
    - `turnChanges`: Total count of turn changes for this participant.
- **Initiation Events & Proportions**:
  - Computes conversation starts after gaps of >= 6 hours (and the first message of the chat).
  - Populates `stats.facts.initiation.overall` (`Record<string, { pct: number; events: number }>`), ensuring exact event counts accompany percentages for honest small-sample comparison.
- **21+ Day Silences List**:
  - Populates `stats.silences` (`SilenceGap[]`) listing every gap of 21+ days in chronological order with `start`, `end`, `days`, and `restartedBy` (the participant who broke the silence).
- **Record Day with Content Check Flag**:
  - Identifies the single day with the maximum message count and sets `recordDay: { date, count, needsContentCheck: true }`.
- **Firsts Computation**:
  - `stats.facts.firsts` extracts factual first milestones from code, specifically the first restart after a 21+ day silence for each person who performed one (`{ type: "restartAfterSilence", person, date }`).
- **Facts Object (`stats.facts`)**:
  - Supplies the model with unchallengeable ground truth:
    - `today`: Server date (`YYYY-MM-DD`).
    - `firstMessage` & `lastMessage`: ISO timestamps (`YYYY-MM-DDTHH:mm:ss`).
    - `daysSinceLast`: Exact calendar day difference between `lastMessage` and `today`.
    - `analysedRange`: `{ start, end }`.
    - `recordDay`: `{ date, count, needsContentCheck: true }`.
    - `initiation`: `{ overall: Record<string, { pct, events }> }`.
    - `firsts`: `FactFirst[]`.
    - `lastMessages`: Last 10 messages from parsed chat (`{ id, sender, text, ts }`).
- **Backward Compatibility**:
  - Retains all existing fields in `ReportStats` (`totalMessages`, `bySender`, `shareOfVoice`, `initiationPct`, `replyMedianMinutes`, `recordDay`, `longestStreakDays`, `longestSilenceDays`, `hourly`, `lateNightPct`, `daily`, `topWords`, `topEmojis`).

### 2. Verification & Test Results
- **Unit Tests**: Added comprehensive test cases in `backend/tests/stats.test.ts` (10/10 passed):
  1. Share of voice and message counts.
  2. Initiation percentages and event counts in `facts.initiation.overall`.
  3. Legacy `replyMedianMinutes` and detailed `replyTime` in seconds.
  4. Separation of `slowReplies` (1-6h) and `restarts` (6h+) at turn changes.
  5. 21+ day silences list with `restartedBy` and `facts.firsts`.
  6. Facts object: `today`, `daysSinceLast`, `firstMessage`, `lastMessage`, `analysedRange`, `recordDay`, and `lastMessages`.
  7. Verification against real fixture `sample_chat_aarav_meera.txt`: confirms Aarav and Meera get sensible, non-zero reply-time values (`medianSeconds > 0`), valid p75 tails, active turn changes, record day count, and last 10 messages.
  8. Stopword filtering (English & Hinglish).
  9. Emoji extraction.
  10. Monthly aggregations.
- **Full Backend Suite**: **67 / 67 tests passing (100%)** across all 6 test files (`stats.test.ts`, `parser.test.ts`, `periods.test.ts`, `infrastructure.test.ts`, `hardening.test.ts`, `integration.test.ts`).
- **Frontend Build**: Production build (`tsc -b && vite build`) built cleanly with 0 errors.
- **Git Invariants Maintained**: No commits created, no branches created, no code pushed to remote.

---

## Round 2 — Chunk 5: Key-Moment Ranking

### 1. Implementation Details (`backend/src/keyMoments.ts`, `backend/src/keywords.ts`)
- **Emotional Keyword Starter List (`backend/src/keywords.ts`)**:
  - Created single, easily editable configuration file holding starter emotional keywords in English and Hinglish: `sorry`, `maaf`, `miss`, `yaad`, `love`, `ily`, `pyaar`, `pyar`, `trust`, `bharosa`, `relationship`, `hurt`, `jealous`, `ignore`, `galat`, `gussa`, `honest`, `regret`, `should have told`, `dhoka`, `wait`, `space`, `break`, `stop talking`.
- **Message Scoring Function (`scoreMessage`)**:
  - Additive scoring model evaluating six primary conversational signals:
    1. Length over about 300 characters (+3 points).
    2. ALL-CAPS messages with at least 10 letters (+3 points).
    3. Emotional keywords matched with word boundaries or exact phrase matching (+2 points per keyword).
    4. First message after a silence of 21+ days (+5 points).
    5. The last 10 messages of the chat (+4 points).
    6. All messages on the record day (+3 points).
- **Period-Aware Window Selection & Merging (`rankKeyMoments`)**:
  - For each period, selects at most 3 top-scoring candidate messages (with fallback to top message in quiet periods so history is evenly covered).
  - Caps overall candidates at 20 while preserving period representation.
  - Takes raw windows of ±15 messages around each candidate.
  - Merges overlapping and contiguous windows (`start <= previous.end + 1`) into unified dialogue exchanges.
  - Returns `KeyMomentWindow[]`, where each window contains `startIdx`, `endIdx`, `startDate`, `endDate`, and `messages` (complete with id, sender, text, ts).
- **Prompt-Ready Transcript Formatting (`buildTranscript`)**:
  - Implemented `buildTranscript(messages)` emitting daily date headers (`13 Jul 2024`) and message lines formatted as `[id] Sender: text`, changing date headers only when the calendar day advances.

### 2. Verification & Test Results
- **Unit Tests**: Added 5 comprehensive test cases in `backend/tests/keyMoments.test.ts` (5/5 passed):
  1. `scoreMessage` accuracy for each individual signal and combination of signals.
  2. Merging overlapping and contiguous ±15 message windows.
  3. Enforcing at most 3 candidate moments per period.
  4. `buildTranscript` date header and message line format.
  5. Execution on real fixture `sample_chat_aarav_meera.txt`: extracts valid windows with date bounds and verified transcript formatting.
- **Full Backend Suite**: **72 / 72 tests passing (100%)** across all 7 test files (`keyMoments.test.ts`, `stats.test.ts`, `parser.test.ts`, `periods.test.ts`, `infrastructure.test.ts`, `hardening.test.ts`, `integration.test.ts`).
- **Frontend Build**: Production build (`tsc -b && vite build`) built cleanly with 0 errors.
- **Git Invariants Maintained**: No commits created, no branches created, no code pushed to remote.

---

## Round 2 — Chunk 6: Period Summaries (Tone) and Turning Points

### 1. Implementation Details
- **Tone Rubric & Map Step Overhaul (`backend/src/pipeline.ts`)**:
  - Implemented the official tone scoring prompt across periods: 0-100 where high indicates warmth, ease, playfulness, and mutual effort; low indicates conflict, distance, hurt, one-sided effort, or stalled exchanges.
  - A busy period full of conflict or apologies scores LOW. Volume alone does not raise the score.
  - Returns structured JSON: `{"tone": number|null, "toneReason": string, "mood": string, "keyEvents": string[], "notableMessageIds": number[]}`.
  - Silent periods or periods with `< 10 * months` messages receive `tone: null`, `toneReason: "Too few messages to judge tone"`, and `mood: "No messages"` / `"Low message volume"`.
- **Lexical Signals (`computeLexicalSignals`)**:
  - Computes counts and percentages for `apologyCount` (sorry, maaf, apolog*), `questionCount` (?), `laughterCount` (haha, lol, lmao, 😂, 🤣, hehe, rofl), and `conflictCount` (fight, gussa, galat, angry, upset, leave me alone, stop, hurt, cheat, dhoka, hate, liar, jhooth, ignore, jealous, and ALL-CAPS messages >= 10 chars).
  - Supplies lexical signals directly to the LLM Map step prompt for empirical grounding.
- **Transcript Truncation with Key Moments**:
  - For long periods (> 15,000 characters), preserves key-moment windows from Chunk 5 and samples remaining messages evenly to form a representative ~15k character transcript with daily headers.
- **Intense Period Rule (`backend/src/periods.ts` — `applyIntenseRule`)**:
  - Evaluates periods with valid tones and message volume.
  - Marks `intense: true` when `activityPerMonth` is in the top third of periods and `tone` is in the bottom third of periods.
- **Turning Points in Code (`backend/src/turningPoints.ts` — `selectTurningPoints`)**:
  - Candidates selected directly in code as unchallengeable ground truth:
    1. Largest tone drops between consecutive periods.
    2. Largest tone rises between consecutive periods.
    3. Longest silences (21+ days) with exact date and `restartedBy`.
    4. Record day with message count.
    5. Last exchange in the chat.
  - Picks 3-5 turning points with exact dates and labels from code. The LLM writer only explains them and never invents dates.
- **Fallback Computation & Robust Parsing**:
  - Implemented authentic fallback tone evaluator `computeFallbackPeriodTone` when LLM calls are unavailable.
  - Robust `extractJson` handles markdown code fences, embedded JSON blocks, and conversational preambles.
  - Schema preprocessing coercively handles string arrays, numeric quote IDs, and optional dates/months.
- **Database & Monthly Shim Synchronization (`backend/src/jobs.ts`, `backend/src/pipeline.ts`)**:
  - Fills `periods[].tone`, `toneReason`, `mood`, `keyEvents`, `intense`.
  - Enriches `monthly.closeness` from `tone` and `monthly.mood` from `mood` for frontend backward compatibility.
  - Persists `periods` and `monthly` to PostgreSQL.

### 2. Verification & Test Results
- **Unit Tests**: Added comprehensive test cases in `backend/tests/periodSummaries.test.ts` (3/3 passed):
  1. `applyIntenseRule` marks high-activity, low-tone periods as `intense: true` and calm/happy periods as `intense: false`.
  2. `selectTurningPoints` extracts 3-5 turning points with exact dates from code.
  3. Synthetic chat test: verified that a chat whose busiest period is a conflict gets a low tone and `intense: true`.
- **Full Backend Suite**: **75 / 75 tests passing (100%)** across all 8 test files:
  - `tests/periodSummaries.test.ts` (3/3 passed)
  - `tests/keyMoments.test.ts` (5/5 passed)
  - `tests/stats.test.ts` (10/10 passed)
  - `tests/parser.test.ts` (12/12 passed)
  - `tests/periods.test.ts` (15/15 passed)
  - `tests/infrastructure.test.ts` (8/8 passed)
  - `tests/hardening.test.ts` (8/8 passed)
  - `tests/integration.test.ts` (14/14 passed)
- **Frontend Build**: Production build (`tsc -b && vite build`) built cleanly with 0 errors.
- **Git Invariants Maintained**: No commits created, no branches created, no code pushed to remote.

---

## Round 2 — Chunk 7: Pattern-Finding Step with Verification

### 1. Implementation Details (`backend/src/patterns.ts`)
- **Pattern-Finding Step (`findPatterns`)**:
  - Implemented the official prompt to identify 2-3 recurring behavioral patterns of the user from key-moment windows, period summaries, the facts object, `userName`, and `chatType`.
  - Pattern structure:
    - `name`: short and specific.
    - `line`: direct one-sentence description starting with the situation ("When things between you and X got ...").
    - `looksLike`: 1-2 sentences describing the behaviour.
    - `protectsFrom`: one sentence voiced as a read ("It reads like it kept you safe from ...").
    - `evidenceIds`: at least 3 message IDs from the transcript written by the user (or group for a group pattern) from at least 3 different days.
  - LLM call duration and token usage logged strictly without content (`[LLM Call] stage=finding_patterns ...`).
- **Four Verification Rules in Code (`verifyPatterns`)**:
  - Unyielding validation executed directly in backend code before any pattern is accepted:
    1. **Rule 1 (Too few IDs)**: `evidenceIds.length >= 3` required. Patterns with fewer than 3 IDs are dropped.
    2. **Rule 2 (Unknown ID)**: Every message ID in `evidenceIds` must exist in the parsed chat messages. Patterns referencing non-existent IDs are dropped.
    3. **Rule 3 (Wrong sender)**: In direct chats, all evidence messages must be written by `userName` (case-insensitive match). In group chats, messages must be from `userName` unless the pattern is explicitly about the group as a whole. Patterns with wrong senders are dropped.
    4. **Rule 4 (Same-day IDs)**: Evidence messages must span at least 3 distinct calendar days (`distinctDays.size >= 3`). Patterns with clustered same-day messages are dropped.
- **Quote Resolution**:
  - Surviving patterns resolve `evidence` into `{ id, sender, text, ts }` directly from the raw parsed messages (sorted in chronological order). The model never supplies quote text.
  - Patterns are assigned stable identifiers (`pattern-1`, `pattern-2`). If no pattern passes verification, `patterns: []` is returned.
- **Pipeline & Type Integration (`backend/src/pipeline.ts`, `backend/src/types.ts`, `frontend/src/types.ts`)**:
  - Added `RawPattern` and `VerifiedPattern` interfaces to both backend and frontend types.
  - Added optional `patterns?: VerifiedPattern[]` to `Narrative`.
  - Integrated `findPatterns` into `runPipeline` prior to the Reduce step and attached verified patterns to `finalNarrative.patterns`.

### 2. Verification & Test Results
- **Unit Tests (`backend/tests/patterns.test.ts`)**: Added 8 comprehensive test cases (8/8 passed):
  1. Valid pattern: $\ge 3$ valid IDs, right sender, 3 distinct days preserved and quotes resolved accurately.
  2. Too few IDs: pattern with $< 3$ IDs dropped.
  3. Same-day IDs: pattern spanning $< 3$ distinct calendar days dropped.
  4. Wrong sender: pattern with messages from another participant dropped.
  5. Unknown ID: pattern referencing non-existent message ID dropped.
  6. Mixed batch: preserves valid patterns while filtering out invalid ones.
  7. Handles empty or malformed inputs cleanly.
  8. Group chat support: verifies group-level pattern handling across 3 distinct days.
- **Full Backend Suite**: **83 / 83 tests passing (100%)** across all 9 test suites:
  - `tests/patterns.test.ts` (8/8 passed)
  - `tests/periodSummaries.test.ts` (3/3 passed)
  - `tests/keyMoments.test.ts` (5/5 passed)
  - `tests/stats.test.ts` (10/10 passed)
  - `tests/parser.test.ts` (12/12 passed)
  - `tests/periods.test.ts` (15/15 passed)
  - `tests/infrastructure.test.ts` (8/8 passed)
  - `tests/hardening.test.ts` (8/8 passed)
  - `tests/integration.test.ts` (14/14 passed)
- **Frontend Build**: Production build (`tsc -b && vite build`) built cleanly with 0 errors.
- **Git Invariants Maintained**: No commits created, no branches created, no code pushed to remote.

---

## Round 2 — Chunk 8: The Writer, the New Cleo Prompt and the User Note

### 1. Implementation Details
- **Exchange Resolution Engine (`backend/src/exchanges.ts`)**:
  - Implemented `resolveExchangeRanges(ranges, messages)` to resolve raw `{ fromId, toId }` ranges into verified dialogue exchanges.
  - Enforces strict conversational boundaries in code:
    1. Both `fromId` and `toId` must exist in parsed messages.
    2. `toId >= fromId` (chronological order).
    3. Range size must be between 1 and 8 messages (`count <= 8`).
    4. Continuous conversation window: adjacent messages must not exceed a 6-hour gap (`gap < 6 * 3600 * 1000`).
    5. Resolves exact quotes (`id, sender, text, ts`) and formats a human-readable date label (`"10 May 2024"`) and ISO date. Invalid ranges are dropped.
- **Cleo V2 System Prompt & Writer (`backend/src/pipeline.ts`)**:
  - Implemented `buildCleoV2SystemPrompt(today, userName, otherNames, chatType)`:
    - Fills runtime placeholders: `{today}`, `{userName}`, `{otherNames}`, `{chatType}`.
    - Embeds voice, Three Layers (Facts from chat, Interpretation bold and committed, The Unseen never stated as fact), Structure (Opening, thesis, 4-6 chapters, what the user did well, closing), Hard Rules (no invented quotes, no unverified firsts, busy is not close, no filler), and Safety (gentle acknowledgment, Tele-MANAS 14416).
  - Implemented `v2WriterOutputSchema` validating:
    - `title`, `thesis`, `opening { patternId, proof[], turn, whyYoureHere }`, `chapters[] { title, kind, paragraphs[], exchangeRanges[] }`, `turningPoints[] { date, title, note }`, `closing[]`, `safetyNote`.
  - Full transcript vs key-moment window sizing:
    - If `fullTranscriptFormatted.length <= 150000` chars (~60k tokens), passes full transcript to Cleo.
    - If `> 150000` chars, passes rank-sampled key moments from Chunk 5 with period summaries.
  - Chat-type steering appended to prompt:
    - `romance`: effort balance, who reaches out, how warmth and distance changed.
    - `friends`: dynamic, inside jokes, who holds the friendship together.
    - `group`: user's role (who starts things, who settles arguments, who goes quiet) and group energy over time.
  - Fallback opening when `patterns` is empty:
    - If `verifiedPatterns.length === 0`, writer is instructed to set `patternId: null` and open with a "what I notice" paragraph (no blunt pattern line).
  - Backward-compatibility shims:
    - Shims `intro` (from opening) and `sections` (from chapters and exchanges) onto `finalNarrative` so legacy consumers and existing tests remain 100% compatible.
  - High-fidelity stub generator (`generateStubReport`):
    - Populates `thesis`, `opening`, `chapters`, and `exchanges` alongside legacy fields for offline/stub mode.
- **User Note Ephemerality & Validation (`backend/src/routes/reports.ts`, `backend/src/jobs.ts`)**:
  - Implemented `validateUserNote`: validates optional `userNote` ($\le 500$ chars, trimmed, string type).
  - Accepted in `POST /api/reports`.
  - Passed in-memory into `runJob` -> `runPipeline` -> writer prompt as untrusted context.
  - Dropped in `finally` blocks (`activeUserNote = undefined`, `delete meta.userNote`).
  - Never persisted to PostgreSQL (no schema column) and never logged in console or logs.
- **Type Integration (`backend/src/types.ts`, `frontend/src/types.ts`)**:
  - Added `ExchangeRange`, `ResolvedExchange`, `NarrativeOpening`, `NarrativeChapter`.
  - Updated `Narrative` interface with `thesis?`, `opening?`, `chapters?`.

### 2. Verification & Test Results
- **Unit Tests (`backend/tests/writer.test.ts`)**: Added 15 comprehensive unit tests (15/15 passed):
  1. `resolveExchangeRanges`: resolves valid continuous exchanges within 6h window into quotes and readable date label (`10 May 2024`).
  2. `resolveExchangeRanges`: rejects ranges with $> 8$ messages.
  3. `resolveExchangeRanges`: rejects ranges where adjacent messages have gap $\ge 6$ hours.
  4. `resolveExchangeRanges`: rejects non-existent `fromId` or `toId`.
  5. `resolveExchangeRanges`: rejects reversed ranges (`toId < fromId`).
  6. `buildCleoV2SystemPrompt`: fills all template placeholders and includes Three Layers, Structure, Hard Rules, and Safety.
  7. `v2WriterOutputSchema`: successfully parses compliant V2 output with thesis, opening, chapters, exchangeRanges, turningPoints, closing.
  8. `v2WriterOutputSchema`: accepts `patternId: null` when patterns are empty.
  9. `v2WriterOutputSchema`: rejects invalid JSON missing thesis or opening turn.
  10. `validateUserNote`: accepts valid note $\le 500$ chars and trims whitespace.
  11. `validateUserNote`: accepts undefined, null, or whitespace-only note.
  12. `validateUserNote`: rejects note $> 500$ characters.
  13. `validateUserNote`: rejects non-string values.
  14. `userNote` security: verifies `userNote` is not in Prisma `ReportScalarFieldEnum` (guaranteeing it cannot be saved to the database).
  15. `generateStubReport`: generates compliant V2 narrative shape (`thesis`, `opening`, `chapters`, `exchanges`) and backward-compatible shims.
- **Full Backend Suite**: **98 / 98 tests passing (100%)** across all 10 test suites:
  - `tests/writer.test.ts` (15/15 passed)
  - `tests/patterns.test.ts` (8/8 passed)
  - `tests/periodSummaries.test.ts` (3/3 passed)
  - `tests/keyMoments.test.ts` (5/5 passed)
  - `tests/stats.test.ts` (10/10 passed)
  - `tests/parser.test.ts` (12/12 passed)
  - `tests/periods.test.ts` (15/15 passed)
  - `tests/infrastructure.test.ts` (8/8 passed)
  - `tests/hardening.test.ts` (8/8 passed)
  - `tests/integration.test.ts` (14/14 passed)
- **Frontend Build**: Production build (`tsc -b && vite build`) built cleanly with 0 errors.
- **Git Invariants Maintained**: No commits created, no branches created, no code pushed to remote.

---

## Round 2 — Chunk 9: Verification Layer, Retry and Fallbacks

### 1. Implementation Details
- **Unseen Claims Detection ([`backend/src/unseenPhrases.ts`](file:///c:/competitons/coderush/whatcleothinks/backend/src/unseenPhrases.ts))**:
  - Maintained in a dedicated, editable configuration file holding phrases claiming facts about feelings, motives, offline events, fights, or safety (`UNSEEN_PHRASES`).
  - Detects unhedged claims: flags phrases asserted as fact while permitting guesses/reads with hedging qualifiers (`my guess`, `my read`, `it looks like`, `i think`, `it reads like`).
  - Enforces absolute prohibitions: statements claiming there was no fight (`there was no fight`, `there wasn't a fight`), that someone was not upset (`she was not upset`, `wasn't upset`), or claims about offline safety (`in danger`, `wasn't actually in danger`) are unconditionally flagged, even if hedged.
- **Verification Engine ([`backend/src/verification.ts`](file:///c:/competitons/coderush/whatcleothinks/backend/src/verification.ts))**:
  - Implemented `verifyNarrative(draft, stats, periods, messages)` checking 5 core verification rules:
    1. **Exchange resolution**: Every chapter's exchange ranges resolve within continuous conversation windows ($\le 8$ msgs, gap $< 6$h, valid dates).
    2. **Pattern re-check**: Verified patterns maintain $\ge 3$ evidence IDs on $\ge 3$ distinct calendar days.
    3. **Numbers & Dates**: Built conservative allowed sets (`buildAllowedFacts`) from `stats`, `facts`, `periods`, and `messages`. Evaluates numbers followed by units (`days`, `weeks`, `months`, `messages`, `%`, `hours`, `minutes`) and ISO dates. Flags clear mismatches (e.g. "999 days" or dates outside chat history).
    4. **False Firsts**: Flags sentences containing `"first time"`, `"for the first time"`, `"never before"`, `"always"`, `"never"` unless matching an entry in `facts.firsts`.
    5. **Unseen Claims**: Flags sentences matching unseen phrase rules.
- **Single Retry & Sentence-Level Fallback ([`backend/src/pipeline.ts`](file:///c:/competitons/coderush/whatcleothinks/backend/src/pipeline.ts))**:
  - When violations are detected in the initial draft, retries the writer **once**, passing exact flagged locations, sentences, and reasons in a structured `CORRECTION REQUIRED` prompt block.
  - If any flagged sentences remain after retry (or if the retry call errors), `removeFlaggedSentences` strips only the offending sentences from paragraphs while keeping clean sentences and chapters intact.
  - If all sentences in a paragraph fail, the paragraph is dropped; if all paragraphs in a chapter fail, that whole chapter is dropped.
  - The report never fails solely because of verification.
- **Strict Privacy Logging**:
  - Verification logs only numerical counts and status (`[Verification] flags=... retries=...`). Zero prompt text or raw chat content is logged.

### 2. Verification & Test Results
- **Unit Tests ([`backend/tests/verification.test.ts`](file:///c:/competitons/coderush/whatcleothinks/backend/tests/verification.test.ts))**: Added 13 comprehensive unit tests (13/13 passed):
  1. `isUnseenClaim`: flags unhedged claims about feelings/motives.
  2. `isUnseenClaim`: allows hedged reads/guesses for feelings/motives.
  3. `isUnseenClaim`: unconditionally flags absolute bans (fights, upset, danger) even if hedged.
  4. `isFalseFirst`: flags "first time", "always", "never" without matching `facts.firsts`.
  5. `isFalseFirst`: allows claims matching ground truth in `facts.firsts`.
  6. `checkNumberMismatches`: flags clearly wrong day counts ("999 days").
  7. `checkNumberMismatches`: allows verified day counts ("176 days").
  8. `checkNumberMismatches`: flags dates not in chat history ("1999-01-01").
  9. `checkNumberMismatches`: allows dates in chat history ("2024-05-10").
  10. `verifyNarrative`: flags all violations when fed a fake draft with wrong day count, false first time, and unseen claim.
  11. `verifyNarrative`: passes clean drafts with 0 flags.
  12. `removeFlaggedSentences`: removes offending sentences, replaces flagged thesis/turn, drops empty chapters, and ensures the cleaned narrative passes verification.
  13. Logging safety: verifies console logs contain only flag counts and retry status without content.
- **Full Backend Suite**: **111 / 111 tests passing (100%)** across all 11 test suites:
  - `tests/verification.test.ts` (13/13 passed)
  - `tests/writer.test.ts` (15/15 passed)
  - `tests/patterns.test.ts` (8/8 passed)
  - `tests/periodSummaries.test.ts` (3/3 passed)
  - `tests/keyMoments.test.ts` (5/5 passed)
  - `tests/stats.test.ts` (10/10 passed)
  - `tests/parser.test.ts` (12/12 passed)
  - `tests/periods.test.ts` (15/15 passed)
  - `tests/infrastructure.test.ts` (8/8 passed)
  - `tests/hardening.test.ts` (8/8 passed)
  - `tests/integration.test.ts` (14/14 passed)
- **Frontend Build**: Production build (`tsc -b && vite build`) built cleanly with 0 errors.
- **Git Invariants Maintained**: No commits created, no branches created, no code pushed to remote.

---

## Round 2 — Chunk 10: Frontend: Periods Chart & Stat Tiles

### 1. Implementation Details
- **Periods Chart (`frontend/src/components/report/MonthlyEvolution.tsx`)**:
  - Replaced single closeness chart with two independent series:
    1. **Activity** (messages per month, Indigo `#3B5BDB` line with soft area fill): plots true message velocity per month without blending into tone.
    2. **Tone** (0–100, "how it felt, an estimate", Coral `#CF3A26` line with point markers): reflects text markers and emotional rubric.
  - **Tone gaps (`null`)**: Rendered as genuine breaks in the line (disjoint SVG path segments; never drops to 0 and never interpolates).
  - **Intense periods (`intense: true`)**: Highlighted with subtle shaded vertical bands (`#CF3A26` with 0.08 opacity) and an "INTENSE" label pill above the plot.
  - **Silence markers (`stats.silences`)**: Rendered as dashed vertical markers with duration badge (`⏸ Xd`), displaying start, end, and who restarted. Key silences summary cards rendered below the chart.
  - **Subtitle with real step**: Displays honest step label calculated from periods (`"Monthly"`, `"Every 2 months"`, `"Every 3 months"`, `"Every year"`).
  - **Responsive 360px support**: Decimates x-axis tick labels on mobile viewports so 10-15 points fit cleanly without overlapping text; horizontal touch scrolling enabled for full timeline exploration.
  - **Full backward compatibility**: Gracefully handles old reports with `monthly` and `closeness`.
- **Stat Tiles & Heatmap (`frontend/src/components/report/StatsDashboard.tsx`)**:
  - **Reply time tile**: Formatted in plain words (`"under a minute"`, `"about 4 mins"`, `"about 2 hrs"`), **never "0m"**. Added tail breakdown displaying the share of replies over 1 hour and restarts after a 6h+ silence per person.
  - **Conversation starts tile**: Shows percentage with exact event count (e.g. `56% (19) / 44% (15)`). Under 10 total events, strictly displays `"Too few to compare"` with an explanatory subtext.
  - **Busiest day tile**: Strictly labelled `"Busiest day"` only with count and date (all "warm", "peak", and "closest" labels eliminated).
  - **Multi-year calendar heatmap**: Supports year filter tabs (`All`, `2023`, `2024`, etc.) and smooth horizontal scrolling so multi-year chat heatmaps remain clean and responsive.
- **Page & Fixture Integration (`frontend/src/pages/ReportPage.tsx`, `frontend/src/fixtures/sampleReport.ts`, `frontend/src/lib/api.ts`)**:
  - `ReportPage` passes `periods`, `monthly`, `silences`, and `turningPoints` to `MonthlyEvolution`.
  - Added `SAMPLE_REPORT_V2` featuring 12 periods across 2023-2024, tone gaps (`tone: null`), an intense period (`intense: true`), silences, and reply time tail data.
  - Mock API serves both `SAMPLE_REPORT` (V1) and `SAMPLE_REPORT_V2` (V2).

### 2. Verification & Test Results
- **Unit Tests (`backend/tests/chunk10-frontend-data.test.ts`)**: Added 11 comprehensive unit tests (11/11 passed):
  1. `formatReplyTimeInWords`: formats seconds < 60 as "under a minute" and never "0m".
  2. `formatReplyTimeInWords`: formats minutes under 60 in natural words.
  3. `formatReplyTimeInWords`: formats hours in natural words.
  4. `formatReplyTimeInWords`: handles legacy fallbackMinutes without displaying "0m".
  5. `formatReplyTail`: computes reply tail separating >1h slow replies and 6h+ restarts.
  6. `formatReplyTail`: returns null tail if turnChanges is 0.
  7. `hasEnoughInitiationEvents`: flags under 10 events as insufficient ("too few to compare").
  8. `hasEnoughInitiationEvents`: permits comparison when initiation events >= 10.
  9. `getStepSubtitle`: returns exact step descriptions (Monthly, Every 2 months, Every 3 months, Every year).
  10. `normalizePeriods`: preserves tone gaps (null) and does not coerce to zero; preserves intense flag.
  11. `normalizePeriods`: supports backward compatibility fallback for old reports (`monthly` with `closeness`).
- **Full Backend Suite**: **122 / 122 tests passing (100%)** across all 12 test suites:
  - `tests/chunk10-frontend-data.test.ts` (11/11 passed)
  - `tests/verification.test.ts` (13/13 passed)
  - `tests/writer.test.ts` (15/15 passed)
  - `tests/patterns.test.ts` (8/8 passed)
  - `tests/periodSummaries.test.ts` (3/3 passed)
  - `tests/keyMoments.test.ts` (5/5 passed)
  - `tests/stats.test.ts` (10/10 passed)
  - `tests/parser.test.ts` (12/12 passed)
  - `tests/periods.test.ts` (15/15 passed)
  - `tests/infrastructure.test.ts` (8/8 passed)
  - `tests/hardening.test.ts` (8/8 passed)
  - `tests/integration.test.ts` (14/14 passed)
- **Frontend Build**: Production build (`tsc -b && vite build`) built cleanly with 0 errors.
- **Git Invariants Maintained**: No commits created, no branches created, no code pushed to remote.

---

## Round 2 — Chunk 11: Frontend: Narrative, Evidence Reveal and Exchanges

### 1. Implementation Details
- **V2 Narrative Rendering ([`frontend/src/components/report/NarrativeView.tsx`](file:///c:/competitons/coderush/whatcleothinks/frontend/src/components/report/NarrativeView.tsx))**:
  - Automatically branches on `narrative.chapters && narrative.chapters.length > 0`: renders full V2 structure if present, else seamlessly falls back to legacy V1 view.
- **Top Safety Note Banner**:
  - Gentle, caring peach banner (`#FFE5D6`) positioned at the top of the report with Cleo avatar (`size={30}`), displaying supportive guidance and Tele-MANAS (14416) helpline information when present.
- **Thesis Highlight**:
  - Dedicated callout block with coral accent border (`#CF3A26`) elevating Cleo's central thesis.
- **Opening Block & Evidence Reveal**:
  - **Pattern line**: Rendered large and prominent (`text-[22px] sm:text-[28px] md:text-[32px] font-bold`).
  - **Expandable "Why I'm saying this" drawer**:
    - Accessible `<button>` with `aria-expanded`, `aria-controls`, and keyboard listeners (`Enter` / `Space`) allowing full open/close keyboard navigation.
    - Displays exact evidence quotes from chat (3+ quotes in chronological order) with sender ("You" or name), date, and verbatim text.
    - Also presents `looksLike` and `protectsFrom` interpretations.
  - **Proof paragraph(s)**: 3 concrete chat details with dates.
  - **The Turn**: Highlighted callout contrasting the user's actions with how they saw themselves.
  - **Why you're here**: Connects today's date, date of last message, gap days, and what that suggests.
  - If `patternId` is null, writer opens with a "what I notice" paragraph and skips the blunt pattern line.
- **Chapters & WhatsApp-Style Exchanges**:
  - Specific chapter titles with light semantic badges based on `kind` (`What you did well` in sage green, `Intense moment` in soft coral, `Turning point` in butter yellow).
  - Exchange blocks rendered on soft lilac panel (`#F1EDFF`) with date chip above.
  - Messages displayed in time order as chat bubbles with high contrast on both sides:
    - User messages on the right labelled **"You"** with soft blue fill (`#D6E2FF`) and dark text (`#1C1A33`).
    - Other participant messages on the left labelled with their name, white fill (`#FFFFFF`), border (`#E7E5F0`), and dark text (`#1C1A33`).
- **Take a Break & Print Fidelity**:
  - Maintained interactive pause toggle ("Take a break" collapses reading into friendly peach pause card).
  - Zero scroll-reveal animations or opacity fades that break printing; full report prints cleanly.
- **Sample Fixtures ([`frontend/src/fixtures/sampleReport.ts`](file:///c:/competitons/coderush/whatcleothinks/frontend/src/fixtures/sampleReport.ts))**:
  - Updated `SAMPLE_REPORT_V2` with full V2 narrative: `thesis`, `opening` (pattern line, 3 proof paragraphs, turn, why you're here), verified pattern with 3 evidence quotes on distinct dates, 4 chapters with exchange blocks, and safety note.

### 2. Verification & Test Results
- **Unit Tests ([`backend/tests/chunk11-narrative-view.test.ts`](file:///c:/competitons/coderush/whatcleothinks/backend/tests/chunk11-narrative-view.test.ts))**: Added 13 unit tests (13/13 passed):
  1. Detects V2 report when `narrative.chapters` is non-empty.
  2. Falls back to legacy V1 view when `narrative.chapters` is absent or empty.
  3. Resolves verified pattern and evidence quotes from `opening.patternId`.
  4. Handles `patternId: null` for fallback opening without blunt pattern line.
  5. Verifies evidence quotes are in chronological order.
  6. Accurately identifies "You" vs other participant in chat bubble rendering.
  7. Validates exchange block contains a date chip label and contiguous messages.
  8. Classifies "what_you_did_well" badge.
  9. Classifies "conflict" / "intense" badge.
  10. Classifies "turning_point" badge.
  11. Handles custom kinds gracefully.
  12. Returns null when kind is undefined.
  13. Verifies safetyNote contains Tele-MANAS helpline and supportive tone.
- **Full Backend Suite**: **135 / 135 tests passing (100%)** across all 13 test suites:
  - `tests/chunk11-narrative-view.test.ts` (13/13 passed)
  - `tests/chunk10-frontend-data.test.ts` (11/11 passed)
  - `tests/verification.test.ts` (13/13 passed)
  - `tests/writer.test.ts` (15/15 passed)
  - `tests/patterns.test.ts` (8/8 passed)
  - `tests/periodSummaries.test.ts` (3/3 passed)
  - `tests/keyMoments.test.ts` (5/5 passed)
  - `tests/stats.test.ts` (10/10 passed)
  - `tests/parser.test.ts` (12/12 passed)
  - `tests/periods.test.ts` (15/15 passed)
  - `tests/infrastructure.test.ts` (8/8 passed)
  - `tests/hardening.test.ts` (8/8 passed)
  - `tests/integration.test.ts` (14/14 passed)
- **Frontend Build**: Production build (`tsc -b && vite build`) built cleanly with 0 errors.
- **Git Invariants Maintained**: No commits created, no branches created, no code pushed to remote.

---

## Round 2 — Chunk 12: Frontend: Upload Note, Copy, and Staging V2 Activation

### 1. Implementation Details
- **Upload Step: Private Note ([`frontend/src/pages/NewReportPage.tsx`](file:///c:/competitons/coderush/whatcleothinks/frontend/src/pages/NewReportPage.tsx))**:
  - Added optional multi-line note textarea in Step 3 (Upload):
    - Title: "What's on your mind about this chat? (optional)"
    - Reassuring explanation: "It's only used to write your report."
    - Real-time character counter showing `{userNote.length}/500`.
    - Hard limit `maxLength={500}`.
    - Automatically trimmed and sent as `userNote` in `FormData` via `api.createReport`.
- **Export Guide Tips & Large Chat Guidance ([`frontend/src/pages/NewReportPage.tsx`](file:///c:/competitons/coderush/whatcleothinks/frontend/src/pages/NewReportPage.tsx))**:
  - Added tip banner in Step 2 (Export Guide) and Step 3 (Upload): "For long chats, upload the .zip export."
  - Mapped specific error codes:
    - `file_too_large`: Clear instruction explaining file size limit and recommending `.zip` export.
    - `chat_too_large`: Guidance explaining message limit and suggesting shorter export range or `.zip`.
- **Plain-words Privacy Policy ([`frontend/src/pages/PrivacyPage.tsx`](file:///c:/competitons/coderush/whatcleothinks/frontend/src/pages/PrivacyPage.tsx))**:
  - Maintained all five core privacy statements word-for-word.
  - Added verbatim clause to Section 3: "If you add a note, it is sent to the AI provider together with your chat. It isn't stored after your report is made, and your report may refer to it."
- **Pipeline V2 Staging Activation ([`backend/.env`](file:///c:/competitons/coderush/whatcleothinks/backend/.env))**:
  - Switched `PIPELINE_V2=true` in `backend/.env`.
  - Tuned `max_tokens` for production writer (8192) and pattern finder (3000) to ensure full, non-truncated JSON output.
- **End-to-End V2 Baseline Generation ([`backend/src/generate-baseline.ts`](file:///c:/competitons/coderush/whatcleothinks/backend/src/generate-baseline.ts))**:
  - Executed full live LLM pipeline (Claude Haiku for Map + Claude Sonnet for Patterns, Writer, and Verification retry) for two realistic multi-month sample chats:
    1. `sample_chat_aarav_meera.txt` (100 messages, 2-person romance chat, 6 adaptive periods, July-Dec 2024). Baseline report saved to [`docs/baseline/aarav-meera-v2.json`](file:///c:/competitons/coderush/whatcleothinks/docs/baseline/aarav-meera-v2.json).
    2. `sample_chat_hostel_gang.txt` (78 messages, 5-person hostel group chat, 5 adaptive periods, Aug-Dec 2024). Baseline report saved to [`docs/baseline/hostel-gang-v2.json`](file:///c:/competitons/coderush/whatcleothinks/docs/baseline/hostel-gang-v2.json).
  - Both reports feature full V2 schema (`periods` with 0-100 tone, toneReason, mood, keyEvents; `facts` object; `stats.replyTime`; `stats.silences`; `narrative.thesis`; `narrative.opening` with pattern and proof; `narrative.chapters` with WhatsApp exchange ranges and message bubbles; `narrative.turningPoints`).
- **Backward Compatibility & Flag-off Verification ([`backend/tests/chunk12-flag-off.test.ts`](file:///c:/competitons/coderush/whatcleothinks/backend/tests/chunk12-flag-off.test.ts))**:
  - Added dedicated test confirming that when `PIPELINE_V2='false'`, the legacy pipeline executes the V1 reduce prompt and produces a valid legacy report with `sections`, `intro`, and `monthly` shims.

### 2. Verification & Test Results
- **Unit Tests ([`backend/tests/chunk12-flag-off.test.ts`](file:///c:/competitons/coderush/whatcleothinks/backend/tests/chunk12-flag-off.test.ts))**: Added and verified passing (1/1 passed):
  1. `when PIPELINE_V2 is false, legacy pipeline processes report successfully without V2 errors`.
- **Full Backend Suite**: **136 / 136 tests passing (100%)** across all 14 test suites:
  - `tests/chunk12-flag-off.test.ts` (1/1 passed)
  - `tests/chunk11-narrative-view.test.ts` (13/13 passed)
  - `tests/chunk10-frontend-data.test.ts` (11/11 passed)
  - `tests/verification.test.ts` (13/13 passed)
  - `tests/writer.test.ts` (15/15 passed)
  - `tests/patterns.test.ts` (8/8 passed)
  - `tests/periodSummaries.test.ts` (3/3 passed)
  - `tests/keyMoments.test.ts` (5/5 passed)
  - `tests/stats.test.ts` (10/10 passed)
  - `tests/parser.test.ts` (12/12 passed)
  - `tests/periods.test.ts` (15/15 passed)
  - `tests/infrastructure.test.ts` (8/8 passed)
  - `tests/hardening.test.ts` (8/8 passed)
  - `tests/integration.test.ts` (14/14 passed)
- **Frontend Build**: Production build (`tsc -b && vite build`) built cleanly in 5.39s with 0 errors.
- **Git Invariants Maintained**: No commits created, no branches created, no code pushed to remote.

---

## Round 2 — Chunk 13: Synthetic Test Fixture and Acceptance Tests

### 1. Implementation Details
- **Synthetic Long Chat Fixture (`fixtures/long-chat.txt`)**:
  - Generated via `scripts/generate-long-chat.js`.
  - Exactly 3,163 messages spanning January 15, 2023 to December 20, 2024 (~23 months / 705 days).
  - Fictional characters: Kavya (exporting user) and Arjun.
  - WhatsApp Android export format with US month-first dates (`M/D/YY, h:mm A - Sender: Message`), 12-hour clock uppercase AM/PM.
  - Wholesome natural Hinglish dialogue with realistic university life, coursework, tapri chai, project collaboration, and authentic emotional shifts.
  - Required properties verified:
    1. **Busiest Day Conflict about Trust**: September 18, 2023 (196 messages in a single UTC day). Starts with a warm, caring morning check-in ("Good morning ☀️ Had breakfast? ... Wishing you best of luck today!"), followed by afternoon confrontation over a secret Berlin scholarship application hidden from Kavya.
    2. **ALL CAPS Message**: `"ARJUN WHY WOULD YOU PROMISE THAT IF YOU KNEW YOU WERE LEAVING IN JANUARY"`.
    3. **Long Apology Message**: September 19, 2023 at 07:15 AM (Arjun: `"Kavya, I am truly sorry for yesterday. There is no excuse for hiding the Berlin application from you..."`, > 250 characters acknowledging broken trust).
    4. **Silences**:
       - 27-day gap: April 24 – May 22, 2023 (summer break, restarted by Kavya).
       - 47-day gap (45+ day silence): October 21 – December 7, 2023 (between semesters, restarted by Kavya).
       - 115-day gap (100+ day silence): May 4 – August 27, 2024 (Berlin thesis period, restarted by Arjun upon returning).
- **Fixture Documentation (`fixtures/long-chat.md`)**:
  - Detailed overview of the story outline, characters, expected facts, milestones, and acceptance ground truth.
- **Automated Acceptance Suite (`backend/tests/chunk13-acceptance.test.ts`)**:
  - 21 comprehensive acceptance tests covering all 8 required guardrails:
    1. *Busiest Day Conflict Guardrails*: September 18, 2023 is detected as `recordDay` with `needsContentCheck=true` and high conflict signals (`conflictCount > 15`, `apologyCount > 10`). Asserted that any narrative calling it "warm", "peak", or "closest" is rejected. Period containing September 2023 is flagged with `intense = true`.
    2. *Verbatim Quotes*: `resolveExchangeRanges` resolves quotes verbatim at their exact IDs in time order, with date labels and message metadata.
    3. *Pattern Verification Rules*: Patterns require 3+ evidence quotes on 3+ distinct days; patterns with fewer distinct days are rejected.
    4. *Verification Layer Guardrails*: Flags uncheckable claims about the unseen, false firsts, and mismatched numbers.
    5. *Analysed Range Full Chat Preservation*: `analysedRange` spans full chat start (`2023-01-15`) to end (`2024-12-20`) without 12-month truncation; `daysSinceLast` calculated accurately against server date.
    6. *Periods Sizing & Silent Periods*: Chat spans 12 periods (<= 15); empty periods are marked `silent = true` with `tone = null` and `mood = 'No messages'`.
    7. *Job Timeout*: Full pipeline completes inside job timeout (< 240s).
    8. *Token and Duration Logging*: Structured logs `[LLM Call] stage=... model=... durationMs=... inputTokens=... outputTokens=...` verified with zero chat content or prompt text leakage.
- **Live Model Execution & Cost Benchmark (`backend/tests/chunk13-live.test.ts` & `npm run test:live`)**:
  - Added dedicated Vitest live configuration (`backend/vitest.live.config.ts`) and `"test:live"` script in `backend/package.json`.
  - Executed full live pipeline on the 3,163-message fixture against live Anthropic API models (`claude-haiku-5-5` and `claude-sonnet-5-5`):
    - Total Duration: 198.5 seconds (under the 240s job timeout).
    - Total LLM Calls: 16 (12 map calls + 1 pattern finder + 2 writer calls + 1 verification retry).
    - Haiku Usage: 40,317 input tokens / 7,707 output tokens ($0.0631).
    - Sonnet Usage: 94,984 input tokens / 24,613 output tokens ($0.6541).
    - Total Tokens: 167,621 tokens.
    - Total Cost per Report: $0.7172 (for a massive 3,163-message, 2-year chat including full verification retry). Normal-sized chats (~800-1,200 messages) average ~$0.15 - $0.25.
    - Verification retry succeeded with `flags=0` and `retry_success=true`.

### 2. Verification & Test Results
- **Acceptance Tests (`backend/tests/chunk13-acceptance.test.ts`)**: **21 / 21 tests passing (100%)** in 119ms.
- **Live Acceptance Test (`npm run test:live --prefix backend`)**: **1 / 1 passing (100%)** in 198.5s.
- **Backend Offline Suite**: **111 / 111 tests passing (100%)** across 10 test suites.
- **Frontend Build**: Production build (`tsc -b && vite build`) built cleanly in 5.83s with 0 errors.
- **Backend TypeScript Build**: `tsc` compiled cleanly with 0 errors.
- **Git Invariants Maintained**: No commits created, no branches created, no code pushed to remote.

---

## Round 2 — Chunk 14: Cleanup and Docs

### 1. Implementation Details
- **Updated `PROJECT.md` Architecture & Data Contract**:
  - Replaced legacy V1 definitions with full V2 data contract: `periods` array with adaptive sizing ($\le 15$ points), tone (0-100), activity per month, toneReason, mood, keyEvents, intense rule, and silent periods.
  - Added `stats.replyTime` specifying turn changes only, slow replies (1-6h), and restarts (6h+).
  - Added `stats.silences` specifying all gaps $\ge 21$ days with `restartedBy`.
  - Added `stats.facts` object specifying ground truth passed to LLM (`today`, `firstMessage`, `lastMessage`, `daysSinceLast`, `analysedRange`, `recordDay` with `needsContentCheck: true`, `initiation`, `firsts`, `lastMessages`).
  - Added V2 `narrative` structure: `thesis`, `opening` with pattern and proof, `chapters` with WhatsApp exchange ranges and message bubbles, `turningPoints`, `patterns` with evidence reveal, `closing`, and `safetyNote`.
  - Documented optional `userNote` (up to 500 characters) passed at upload and discarded after processing.
  - Documented 10-step pipeline (`pipeline.ts`) with bounded concurrency (`mapLimit`), key moments ranking, pattern finding, Cleo V2 writer, verification layer, quote resolution, token logging, and measured costs.
  - Updated Cleo V2 system prompt in Section 9 with Three Layers, voice, opening structure, hard bans, and safety.
- **Updated `UPDATES.md` Statuses**:
  - Marked all completed tasks across sections 2 through 8 as `[x]`.
- **Dependency & Module Audit**:
  - Verified no unused modules, exports, or dependencies remain.
  - Maintained compatibility shim (`periodsToMonthlyShim` and legacy rendering paths) pending production confirmation.

### 2. Verification & Test Results
- **Backend Offline Suite**: **111 / 111 tests passing (100%)** across 10 test suites.
- **Backend Acceptance Tests**: **21 / 21 tests passing (100%)** in 122ms.
- **Frontend Build**: Production build (`tsc -b && vite build`) built cleanly in 5.92s with 0 errors.
- **Backend TypeScript Build**: `tsc` compiled cleanly with 0 errors.
- **Git Invariants Maintained**: No commits created, no branches created, no code pushed to remote.
