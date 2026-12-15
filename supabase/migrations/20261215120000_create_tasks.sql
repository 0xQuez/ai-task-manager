-- Tasks schema with Row Level Security.
-- Database checks mirror the app's validation so bad data can't get in even if the client has a bug.

create type public.task_status as enum ('todo', 'in_progress', 'done');
-- Declared low -> high so "order by priority desc" puts high first.
create type public.task_priority as enum ('low', 'medium', 'high');

create table public.tasks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title       text not null check (char_length(btrim(title)) between 1 and 200),
  description text check (char_length(description) <= 2000),
  status      public.task_status   not null default 'todo',
  priority    public.task_priority not null default 'medium',
  deadline    date,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index tasks_user_sort_idx on public.tasks (user_id, status, priority desc, deadline);

-- Keep updated_at current. search_path is pinned so the function can't be hijacked.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger tasks_set_updated_at
before update on public.tasks
for each row execute function public.set_updated_at();

alter table public.tasks enable row level security;

-- (select auth.uid()) is evaluated once per statement instead of once per row.
create policy "select own tasks" on public.tasks
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "insert own tasks" on public.tasks
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own tasks" on public.tasks
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own tasks" on public.tasks
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Anonymous visitors get nothing; signed-in users get CRUD, filtered by the policies above.
revoke all on public.tasks from anon;
grant select, insert, update, delete on public.tasks to authenticated;
