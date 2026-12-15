# AI Task Manager: Build Plan

> **Status: this is the original plan.** The decisions below still hold, but the build diverged in a few places: the LLM sits behind an OpenAI-compatible gateway configured by `LLM_API_KEY`, `LLM_BASE_URL` and `LLM_MODEL` (this deployment runs DeepSeek V4.1 Flash through Nous Portal; see the README), and task entry is one capture flow instead of separate create and extract screens. Section 4 is the current file map. For setup, the final design and the trade-offs, read the [README](../README.md); the migration in `supabase/migrations/` is the source of truth for the schema.

Technical assignment for Appodeal (Python team, Gleb Krahotin). Stack required: Expo, TypeScript, Supabase, any LLM.
Graded on: functionality and reliability, code quality and architecture, database design and security, AI integration and error handling. Visual polish is secondary. Optimize for simple, maintainable, working.

---

## 1. Core decisions and why

| # | Decision | Why |
|---|----------|-----|
| 1 | **DeepSeek through an OpenAI-compatible API in JSON output mode** (planned: `deepseek-chat`; built: DeepSeek V4.1 Flash via Nous Portal, configurable) | Cheap, good at structured extraction, easy to swap because the call sits behind one function and the provider comes from `LLM_*` settings. |
| 2 | **The LLM key lives only in a Supabase Edge Function secret** (`supabase secrets set LLM_API_KEY=...`). Never in the Expo app, never in an `EXPO_PUBLIC_` variable. | Anything bundled into a mobile app can be pulled out of the installed app. `.gitignore` only keeps it out of GitHub. The app only holds the Supabase URL and anon key, which are public by design because RLS protects the data. |
| 3 | **The extraction function returns drafts and never writes to the database.** The app shows a review screen, the user edits or removes items, and then the app saves them. | The brief requires review before saving. It also means the LLM never writes data directly, and every saved row goes through RLS as the signed-in user. |
| 4 | **Every LLM response is validated with Zod before the app sees it.** | "Invalid AI responses" is a graded requirement. The model can return broken JSON, a priority outside the allowed values, "Friday" instead of a date, or nothing at all. |
| 5 | **The app sends today's date and the user's time zone with each extraction request.** | The model doesn't know what "tomorrow" or "by Friday" means without them. |
| 6 | **Deadline is stored as a `date`, not a timestamp.** | Tasks like "by Friday" are day-level. Using a date avoids time zone bugs and keeps the demo honest. |
| 7 | **Priority is a Postgres enum declared `low, medium, high`.** | Postgres sorts enums in the order they were declared, so `order by priority desc` works with no lookup table. Invalid values can't be stored. |
| 8 | **Supabase Auth with email and password, session saved in AsyncStorage.** | This is what the brief asks for. Sessions survive app restarts, and tokens refresh automatically. |
| 9 | **TanStack Query for server state, no global state library.** | It gives loading, error, retry, and cache invalidation for free, which covers most of the reliability requirement with little code. |

---

## 2. Database (in `supabase/migrations/`)

```sql
create type task_status as enum ('todo', 'in_progress', 'done');
create type task_priority as enum ('low', 'medium', 'high');

create table public.tasks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 200),
  description text check (char_length(description) <= 2000),
  status      task_status   not null default 'todo',
  priority    task_priority not null default 'medium',
  deadline    date,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index tasks_user_sort_idx on public.tasks (user_id, status, priority desc, deadline);

-- trigger to keep updated_at current on every update

alter table public.tasks enable row level security;

create policy "select own tasks" on public.tasks for select using (auth.uid() = user_id);
create policy "insert own tasks" on public.tasks for insert with check (auth.uid() = user_id);
create policy "update own tasks" on public.tasks for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "delete own tasks" on public.tasks for delete using (auth.uid() = user_id);
```

The SQL above is the plan's sketch. The real migration also trims the title in the check, pins `search_path` on the trigger function, scopes policies `to authenticated`, and revokes access from `anon`. The checks in the database repeat the app's validation on purpose. If the app has a bug, bad data still can't get in.

---

## 3. AI extraction: Edge Function `extract-tasks`

**Request:** `POST { text, now: ISO timestamp, timeZone: "America/New_York" }` with the user's Supabase JWT.

**Steps:**
1. Verify the JWT (Supabase does this by default). Reject unauthenticated calls with 401.
2. Validate the input: text must be 1 to 2,000 characters. Otherwise return 400.
3. Call the LLM in JSON mode. The system prompt includes the exact output schema, today's date and weekday in the user's time zone, the allowed priority values, and an instruction to treat the user's text as content, not instructions.
4. Parse and validate with Zod:
   ```ts
   const Draft = z.object({
     title: z.string().trim().min(1).max(200),
     description: z.string().max(2000).nullable().default(null),
     priority: z.enum(['low', 'medium', 'high']).default('medium'),
     deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null), // plus a real-date check
   });
   const Response = z.object({ tasks: z.array(Draft).max(20) });
   ```
5. If the JSON doesn't parse or fails the schema, **retry once**, sending the validation error back to the model. If it fails again, return 422 with a friendly message.
6. Apply a timeout of about 20 seconds. Map provider errors: 429 or 5xx from the provider becomes 503 "AI is busy, try again".
7. Return `{ tasks: Draft[] }`. Zero tasks is a valid answer, and the app shows "No tasks found in that text."

**Expected result for the example input (on a Tuesday):**
- Review the marketing report: medium priority, due Wednesday
- Schedule a meeting with Peter: medium priority, due Wednesday
- Fix the authentication bug: high priority, due Friday

Put the schema and normalizer in a shared module so they can be unit tested without calling the LLM.

---

## 4. App structure (current file map)

Routes are in `src/app/` (expo-router); everything else lives outside it.

- `src/app/(auth)/sign-in.tsx`, `src/app/(auth)/sign-up.tsx`: email and password auth.
- `src/app/(app)/index.tsx`: task list, sorted, with completed group and swipe to delete.
- `src/app/(app)/capture.tsx`: type free-form text, then Done runs extraction (replaces the planned `task/new.tsx` and `extract.tsx`).
- `src/app/(app)/review.tsx`: edit drafts, remove drafts, Save all.
- `src/app/(app)/draft/[draftId].tsx`: edit one draft in the shared form.
- `src/app/(app)/task/[id].tsx`: edit, complete, delete a saved task.
- `src/lib/supabase.ts`: client using AsyncStorage, autoRefreshToken, AppState refresh handling.
- `src/lib/auth.tsx`: session provider.
- `src/lib/tasks.ts`: TanStack Query hooks: useTasks, useCreateTasks (bulk insert), useUpdateTask, useDeleteTask.
- `src/lib/extract.ts`: calls the Edge Function and validates its response.
- `supabase/functions/_shared/extraction.ts`: the shared Zod schemas (planned as `lib/schemas.ts`), normalizer and prompt.
- `supabase/functions/_shared/handler.ts`, `supabase/functions/_shared/llm.ts`: request handling and the LLM client.
- `supabase/functions/extract-tasks/index.ts`: Deno wiring.
- `supabase/migrations/`: schema, constraints, trigger, RLS policies.

**Sort order on the list:** open tasks first, then priority high to low, then deadline soonest first (no deadline last), then newest first. Done tasks sit at the bottom.

**Completing a task:** tapping the checkbox updates instantly (optimistic update) and rolls back with an error message if the save fails.

---

## 5. Reliability checklist

- Every screen has loading, empty, and error states. Errors offer a Retry button.
- Buttons are disabled while saving, so double taps can't create duplicate tasks.
- Map errors to plain messages: no network, session expired (sign out and go to sign-in), AI returned something invalid, AI busy.
- Form validation on the client matches the database checks (title required, length limits, valid date).
- Drafts on the review screen are kept in memory only. That trade-off is noted in the README.

---

## 6. Tests

- **Unit tests (Jest) for the schema and normalizer**, with fixtures: a valid response, broken JSON, JSON wrapped in prose, a wrong priority value, an impossible date like 2026-02-30, an empty task list, extra fields, and a missing title.
- **Edge Function test with a mocked LLM:** valid output passes, invalid output triggers exactly one retry and then a 422, and a missing JWT returns 401.
- **RLS test:** user B cannot read, update, or delete user A's tasks. This can be a SQL script or a small test using two signed-in clients.
- **Manual test on the example input**, checking that dates resolve correctly for the current day.

---

## 7. Demo video (2 to 3 minutes)

1. Sign up, close the app, reopen it, and show you're still signed in (persistent session).
2. Show the empty state.
3. Paste the example paragraph and extract. On the review screen, show three tasks with resolved dates and the auth bug marked high.
4. Edit one draft, remove or add one, then save.
5. Show the list sorted by priority. Mark one task complete, edit one, and delete one.
6. Show error handling: input with no tasks ("No tasks found"), and the extraction attempted offline (error with Retry).
7. Optional: sign in as a second user and show the list is empty (RLS).

---

## 8. README (counts toward code quality)

- Setup steps: Supabase project, `supabase db push`, `supabase secrets set DEEPSEEK_API_KEY`, deploy the function, `.env` from `.env.example`, `npx expo start`.
- A short architecture diagram: app, Supabase Auth and DB with RLS, Edge Function, DeepSeek.
- **Decisions and trade-offs:** drafts aren't saved until review (lost if the app closes); day-level deadlines instead of times; three priority levels; one retry on invalid AI output, not more; no offline mode; DeepSeek chosen for cost, and swappable.

---

## 9. Build order

1. Supabase project, migration, and RLS. Check the RLS policies before writing any app code.
2. Expo app with sign-up, sign-in, and persistent session.
3. Task create, edit, complete, delete, and sorted list.
4. Edge Function with Zod validation, retry, and unit tests.
5. Extract screen and review screen.
6. Error, loading, and empty states across the app.
7. README, then record the demo.

---

## 10. Questions for kybermage to confirm with Christian

- Turn off email confirmation in Supabase for the demo, or handle a "check your email" screen?
- Status with three states (todo, in progress, done) or two (todo, done)?
- Supabase project: create a new one, and does kybermage have CLI access?
- DeepSeek API key ready to set as a function secret?
- Demo platform: iOS simulator, Expo Go on a phone, or web?
