# AI Task Manager

**Live demo:** https://0xquez.github.io/ai-task-manager/ (Expo web build, deployed by GitHub Actions on every push to `main`).

A mobile task manager (Expo + TypeScript + Supabase) that can turn free-form text into structured tasks with an LLM. You review and edit every AI draft before anything is saved.

- **Auth:** email sign-up and sign-in, with the session persisted (AsyncStorage on native, localStorage on web) and refreshed automatically.
- **Tasks:** create, edit, complete, and delete.
  - The list keeps active tasks on top and groups done tasks under a collapsible **Completed (N)** header (collapsed by default, hidden when empty). Swipe a row left (touch, or mouse drag on web) to reveal a red Delete button; only one row opens at a time. Keyboard users can focus a row and press Delete, and screen readers get a delete action. Delete on the edit screen still works. Deletes are optimistic and roll back with an error banner if they fail.
- Each task has a title, description, status (`todo`, `in_progress`, `done`), priority (`low`, `medium`, `high`), and an optional deadline.
- **Adding tasks:** one **New task** button. A small modal offers **Speak it** or **Type it**, and both open the same capture screen with a large transcript field. Voice streams live speech into the field (and you can edit it by hand); typing is the same screen with the keyboard up. **Done** sends the text to the AI, then you review the extracted tasks, open any of them in the full task form to adjust title, description, status, priority, or deadline, remove the ones you don't want, and **Save all**.
- **Security:** Postgres Row Level Security on every operation. The LLM key lives only in a Supabase Edge Function secret.

## Architecture

```mermaid
flowchart LR
  subgraph App["Expo app (iOS / Android / web)"]
    UI["Screens<br/>expo-router"] --> Q["TanStack Query<br/>hooks"]
    UI --> X["extractTasks()"]
    UI --> STT["useSpeechToText()<br/>Web Speech API"]
  end
  STT -. "web only: audio to the browser's speech service" .-> BS["Browser speech service<br/>(Google, in Chrome)"]
  Q -- "supabase-js + user JWT" --> DB[("Postgres<br/>tasks table + RLS")]
  App -- "email + password" --> AUTH["Supabase Auth"]
  X -- "POST text, now, timeZone<br/>+ user JWT" --> EF["Edge Function<br/>extract-tasks"]
  EF -- "verify user" --> AUTH
  EF -- "JSON mode, key from secret" --> LLM["LLM gateway (OpenAI-compatible)<br/>DeepSeek V4.1 Flash via Nous Portal"]
  EF -- "Zod-validated drafts<br/>(never writes to DB)" --> X
```

**Add-task flow:** New task, then the Speak it / Type it modal, then the capture screen (live transcript in one editable field), then **Done**, then the review list, then **Save all**. Tapping a draft opens the same `TaskForm` that edits saved tasks, and the edit goes back into the in-memory draft.

**Extraction flow:** the app sends the text with the current time and the device's time zone. The function checks that the caller is a signed-in user, validates the input, and calls the configured LLM (DeepSeek V4.1 Flash, served through the Nous Portal OpenAI-compatible gateway) in JSON mode. It then validates the reply with Zod. On an invalid reply it retries once, sending the validation error back to the model. If the reply is still invalid, it returns 422. The drafts go back to the app's review screen. The app inserts the reviewed tasks itself, in one request, as the signed-in user, so RLS applies to every saved row.

## Project layout

```
src/app/                    expo-router screens
  (auth)/sign-in, sign-up
  (app)/index               task list (sorted), complete toggle, single New task button + modal
  (app)/capture             speak or type into one transcript field, Done runs extraction
  (app)/review              extracted drafts: open, remove, Save all
  (app)/draft/[draftId]     edit one draft in the shared TaskForm
  (app)/task/[id]           edit / complete / delete a saved task (same TaskForm)
src/lib/                    supabase client, auth, query hooks, error mapping, drafts store,
                            speech.ts (pure transcript helpers), useSpeechToText.ts (hook),
                            taskList.ts (pure grouping of active vs completed tasks)
src/components/             small UI kit, shared TaskForm, NewTaskSheet modal,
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
npm test             # Jest: schema, normalizer, handler (mocked LLM), LLM client config, speech helpers
npm run typecheck    # tsc --noEmit
npm run test:rls     # live RLS check; needs two existing users, see the header of scripts/rls-test.mjs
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
| Microphone blocked, no speech heard, or no mic | Plain message on the capture screen; the mic can be retried and typing always works |
| Browser has no speech recognition (Firefox, native) | The modal notes it, Speak it opens the typing screen with a short notice, and the mic button is hidden |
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
- **Voice uses the browser's Web Speech API** (`SpeechRecognition`, continuous with interim results, `en-US`), behind a small `useSpeechToText` hook (`isSupported, isListening, transcript, error, start, stop`). It needs no extra service or API key for the web demo, and only the transcript text is sent to our backend. Honest caveat: in Chrome the browser itself streams the microphone audio to Google's speech service to produce that text, so audio does leave the device on that path. Support is also uneven (not in Firefox). A native build would swap a native speech package in behind the same hook, and the screens wouldn't change. Editing the field by hand while recording stops the mic, so late speech can't overwrite the user's edit.
- **One capture flow instead of separate create and extract screens.** Typing and speaking share a screen, and the AI step is always followed by a review step, so nothing the model produces is saved unreviewed. There is no standalone manual-create screen: typed text plus the task form covers it, at the cost of one AI round trip for a simple task.
- **No offline mode.** Errors offer Retry, and TanStack Query caches the last list.
- **Model: DeepSeek V4.1 Flash, served through an OpenAI-compatible gateway (Nous Portal).** The provider sits behind one `complete()` function, and the gateway URL, model, and key come from the `LLM_BASE_URL`, `LLM_MODEL`, and `LLM_API_KEY` secrets, so any OpenAI-compatible provider can be swapped in without a code change or redeploy. The normalizer doesn't rely on JSON mode being honored: it extracts JSON from prose or code fences, escapes raw newlines inside JSON strings, and the retry path covers anything still invalid.
- **Dates are typed as YYYY-MM-DD text fields** rather than a native date picker. That's simple, cross-platform, and validated. A picker is a polish item.

## What I'd do next

Native speech recognition for iOS and Android, a native date picker, offline drafts persisted to AsyncStorage, a per-user rate limit on the extraction function, a Deno integration test against a local Supabase stack, and an end-to-end test (Maestro or Playwright) in CI.
