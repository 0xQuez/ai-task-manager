# AI Task Manager

**Live demo:** https://0xquez.github.io/ai-task-manager/ (Expo web build, deployed by GitHub Actions on every push to `main`).

A mobile task manager (Expo + TypeScript + Supabase) that can turn free-form text into structured tasks with an LLM. You review and edit every AI draft before anything is saved.

- **Auth:** email sign-up and sign-in, with the session persisted (AsyncStorage on native, localStorage on web) and refreshed automatically.
- **Tasks:** create, edit, complete, and delete.
  - The list keeps active tasks on top and groups done tasks under a collapsible **Completed (N)** header (collapsed by default, hidden when empty). Swipe a row left (touch, or mouse drag on web) to reveal a Delete button; only one row opens at a time. Keyboard users can focus a row and press Delete, and screen readers get a delete action. Delete on the edit screen still works. Deletes are optimistic and roll back with an error banner if they fail.
- Each task has a title, description, status (`todo`, `in_progress`, `done`), priority (`low`, `medium`, `high`), and an optional deadline.
- **Adding tasks:** one **New task** button opens a capture screen with a large text field. Type what you need to do (or dictate it with your device's own keyboard dictation) and press **Done**. The AI extracts the tasks, then you review them: tap a draft to open it in the full task form (title, description, status, priority, deadline), remove the ones you don't want, and **Save all**.
- **Security:** Postgres Row Level Security on every operation. The LLM key lives only in a Supabase Edge Function secret.

## Design system

The UI follows a "late-night notebook" concept: a warm near-black background with a faint ordered-dither texture (an 8×8 Bayer tile, `assets/dither-bayer.png`), and one pastel-yellow accent for the next action and completed work. All color, radius, and font tokens live in `src/theme.ts`. The dither is a single fixed, non-interactive layer rendered once behind every screen in `src/app/_layout.tsx`, never on cards, inputs, buttons, chips, the header, or banners. Priority is shown as tinted chips (color plus the word), unchecked checkboxes use the stronger `borderStrong` outline, and destructive actions stay quiet: the swipe Delete action is a tinted danger surface with a vector trash icon, and "Delete task" on the edit screen is an outlined danger button. The theme is dark only. On web, `src/app/+html.tsx` and the Pages workflow set the page background and theme color to the dark background.

## Architecture

```mermaid
flowchart LR
  subgraph App["Expo app (iOS / Android / web)"]
    UI["Screens<br/>expo-router"] --> Q["TanStack Query<br/>hooks"]
    UI --> X["extractTasks()"]
  end
  Q -- "supabase-js + user JWT" --> DB[("Postgres<br/>tasks table + RLS")]
  App -- "email + password" --> AUTH["Supabase Auth"]
  X -- "POST text, now, timeZone<br/>+ user JWT" --> EF["Edge Function<br/>extract-tasks"]
  EF -- "verify user" --> AUTH
  EF -- "JSON mode, key from secret" --> LLM["LLM gateway (OpenAI-compatible)<br/>DeepSeek V4.1 Flash via Nous Portal"]
  EF -- "Zod-validated drafts<br/>(never writes to DB)" --> X
```

**Add-task flow:** New task, then the capture screen (one editable text field), then **Done**, then the review list, then **Save all**. Tapping a draft opens the same TaskForm that edits saved tasks, and the edit goes back into the in-memory draft.

**Extraction flow:** the app sends the text with the current time and the device's time zone. The function checks that the caller is a signed-in user, validates the input, and calls the configured LLM (DeepSeek V4.1 Flash, served through the Nous Portal OpenAI-compatible gateway) in JSON mode. It then validates the reply with Zod. On an invalid reply it retries once, sending the validation error back to the model. If the reply is still invalid, it returns 422. The drafts go back to the app's review screen. The app inserts the reviewed tasks itself, in one request, as the signed-in user, so RLS applies to every saved row.

## Project layout

```
src/app/                    expo-router screens
  (auth)/sign-in, sign-up
  (app)/index               task list (sorted), complete toggle, New task button
  (app)/capture             type free-form text, Done runs extraction
  (app)/review              extracted drafts: open, remove, Save all
  (app)/draft/[draftId]     edit one draft in the shared TaskForm
  (app)/task/[id]           edit / complete / delete a saved task (same TaskForm)
src/lib/                    supabase client, auth, query hooks, error mapping, drafts store,
                            taskList.ts (pure grouping of active vs completed tasks)
src/components/             small UI kit, shared TaskForm,
                            TaskRow (swipe to delete) + CompletedHeader
supabase/migrations/        schema, constraints, trigger, RLS policies
supabase/functions/
  _shared/extraction.ts     Zod schemas, normalizer, prompt (pure TS, shared by app, function, tests)
  _shared/handler.ts        request handling: auth, validation, retry, error mapping (testable)
  _shared/llm.ts            configurable OpenAI-compatible LLM client (LLM_* secrets)
  extract-tasks/index.ts    Deno wiring: LLM client and Supabase auth check
tests/                      Jest: schema/normalizer fixtures, handler with mocked LLM
scripts/rls-test.mjs        two-user RLS check against a live project
```

## Setup

Prerequisites: Node 20+, a Supabase project, an API key for an OpenAI-compatible LLM provider, and the Supabase CLI (`npx supabase`).

```bash
npm install

# 1. Database: schema, constraints, and RLS
npx supabase link --project-ref <your-project-ref>
npx supabase db push

# 2. LLM provider, stored server-side only (Edge Function secrets).
#    LLM_BASE_URL and LLM_MODEL are optional; they default to DeepSeek's own API
#    (https://api.deepseek.com, deepseek-chat). This deployment uses Nous Portal:
npx supabase secrets set LLM_API_KEY=... \
  LLM_BASE_URL=https://inference-api.nousresearch.com/v1 \
  LLM_MODEL=deepseek/deepseek-v4.1-flash-1017

# 3. Edge Function
npx supabase functions deploy extract-tasks

# 4. App config (the anon key is public by design; RLS protects the data)
cp .env.example .env   # fill in EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY

# 5. Run
npx expo start         # press w for web, or scan the QR code with Expo Go
```

For the demo, turn off **Authentication → Sign In / Providers → Email → Confirm email** so sign-up signs you straight in. With confirmation on, the app shows "Check your email to confirm your account, then sign in."

## Tests

```bash
npm test             # Jest: schema, normalizer, handler (mocked LLM), LLM client config, task grouping
npm run typecheck    # tsc --noEmit
npm run test:migrations  # applies supabase/migrations in an in-process Postgres (PGlite): grants, RLS, constraints; no project needed
npm run test:rls     # live RLS check; needs two existing users, see the header of scripts/rls-test.mjs
SUPABASE_ACCESS_TOKEN=... SUPABASE_PROJECT_REF=<ref> npm run gen:types   # regenerate src/lib/database.types.ts from the live schema (read-only)
```

The Jest fixtures cover a valid response, broken JSON, JSON wrapped in prose or code fences, an unknown priority, priority synonyms, an impossible date (`2026-02-30`), a non-ISO date ("Friday"), an empty list, extra fields, a missing or blank title, and the 20-draft cap. The handler tests check that valid output passes, that invalid output gets exactly one retry before a 422, that a missing JWT or a non-user JWT (the anon key) gets a 401 without calling the model, that bad input gets a 400, that provider 429 or 5xx becomes 503 and a timeout becomes 504, and that CORS preflight works.

The RLS script signs in two real users. It checks that user B cannot read, update, delete, reassign, or forge user A's tasks, that anonymous clients read nothing, and that the database rejects an invalid priority or a blank title.

## Database design

- `task_status` and `task_priority` are **enums**. Invalid values can't be stored, and `priority` is declared `low, medium, high`, so it sorts correctly.
- **Check constraints** repeat the app's validation: title 1 to 200 characters (after trimming), description at most 2,000. The client validates with the same Zod rules, so users see friendly errors, and the database is the backstop.
- `user_id` defaults to `auth.uid()`, so the client never sends it. RLS `with check` stops anyone from inserting or moving a row to another user.
- The policies use `(select auth.uid())`, which Postgres evaluates once per statement instead of once per row. They are scoped `to authenticated`, and `anon` has no grants.
- The `updated_at` trigger function pins `search_path = ''`, as the Supabase security advisor requires.
- An index on `(user_id, status, priority desc, deadline)` matches the list query.

## Error handling and reliability

| Situation | What the user sees |
|---|---|
| Loading list, task, extraction, or save | Spinner; buttons disabled while busy (no double inserts; mutations never auto-retry) |
| Network down | "No connection. Check your internet and try again." with Retry |
| Session expired or invalid (401) | Signed out locally, sent to sign-in with a message |
| AI busy (provider 429/5xx) | 503: "The AI is busy right now…" with Retry |
| AI slow (> 20 s) | 504: "The AI took too long…" with Retry |
| AI output invalid twice | 422: "The AI returned something we couldn't understand…" |
| No tasks in the text | "No tasks found in that text." |
| Completing a task fails | Optimistic toggle rolls back and shows a banner |
| Invalid form input | Inline field errors matching the DB constraints |

The app also validates the function's response with the same Zod schema, so it never trusts a network payload.

## Decisions and trade-offs

- **The LLM never writes to the database.** The function returns drafts, and the user saves them. This satisfies "review before saving" and keeps every write under RLS as the user. The trade-off: drafts live in memory only, so closing the app on the review screen loses them.
- **The key stays server-side.** Anything bundled into a mobile app can be extracted, so the LLM provider key exists only as an Edge Function secret (`LLM_API_KEY`). The app holds only the public anon key.
- **Day-level deadlines** (`date`, not `timestamptz`). Tasks like "by Friday" are day-level, and storing a date avoids time zone drift. The app sends `now` and its IANA time zone, so "tomorrow" resolves in the user's zone, not the server's.
- **Three priority levels.** This keeps the AI mapping reliable. Synonyms such as "urgent" or "highest" normalize to `high`, and anything else is rejected and retried.
- **One retry on invalid AI output, not more.** One corrective retry fixes most formatting slips. More retries mostly add latency and cost.
- **Prompt injection.** The system prompt treats the user's text as content, not instructions. The output is schema-validated, and the function has no tools or DB access, so the blast radius is limited to the drafts the user reviews.
- **Email confirmation is off for the demo**, so sign-up signs you straight in. In production, turn it on. The app already handles the "check your email" case.
- **Dictation is left to the device.** An earlier version had a Speak it option built on the browser's Web Speech API, but it failed with a real microphone during manual testing, while the device's native keyboard dictation typed into the same text box worked perfectly. The app now has one text field and a tip to use keyboard dictation. Native OS dictation is more reliable than browser speech recognition, works across browsers, and needs no microphone permission from the app.
- **One capture flow instead of separate create and extract screens.** The AI step is always followed by a review step, so nothing the model produces is saved unreviewed. There is no standalone manual-create screen: typed text plus the task form covers it, at the cost of one AI round trip for a simple task.
- **No offline mode.** Errors offer Retry, and TanStack Query caches the last list.
- **Model: DeepSeek V4.1 Flash, served through an OpenAI-compatible gateway (Nous Portal).** The provider sits behind one `complete()` function, and the gateway URL, model, and key come from the `LLM_BASE_URL`, `LLM_MODEL`, and `LLM_API_KEY` secrets, so any OpenAI-compatible provider can be swapped in without a code change or redeploy. The normalizer doesn't rely on JSON mode being honored: it extracts JSON from prose or code fences, escapes raw newlines inside JSON strings, and the retry path covers anything still invalid.
- **Dates are typed as YYYY-MM-DD text fields** rather than a native date picker. That's simple, cross-platform, and validated. A picker is a polish item.

## What I'd do next

Product:

- **Shared lists.** Share a to-do list with someone else, which is the feature I'd most like to add. Under the hood this means a `lists` table plus a `list_members` table (user, list, role), with RLS rewritten from "owner only" to "member of this list", and Supabase Realtime so both people see changes live. It's the biggest change on this list because it reworks the security model, so I'd write the RLS tests for it first.
- **A native date picker** in place of the typed YYYY-MM-DD field, keeping the same validation underneath.
- **Keep unsaved drafts.** Drafts live in memory today, so closing the app on the review screen loses them. Saving them to device storage (AsyncStorage) until they're saved or discarded would fix that.

Engineering:

- **Per-user rate limit on `extract-tasks`.** Every call costs money with the LLM provider, so I'd cap requests per user per minute in the function before going to production.
- **An eval set for extraction.** A fixed set of example inputs with expected tasks, run against the real model whenever the prompt or model changes, so a model swap can be checked against numbers instead of a gut feeling.
- **Error monitoring** (for example Sentry) in the app and the function, building on the structured logs the function already writes.
- **Production auth.** Turn email confirmation back on, with a deep link that opens the app after the user confirms.
- **Store builds.** Ship real iOS and Android builds through EAS (Expo's build service) instead of running in Expo Go.
