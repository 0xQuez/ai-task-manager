-- Least privilege for public.tasks.
--
-- Supabase's default privileges in the public schema grant every table privilege to anon and
-- authenticated. The first migration revoked anon and then granted CRUD to authenticated, but
-- GRANT only adds: authenticated kept TRUNCATE, TRIGGER and REFERENCES. TRUNCATE is not subject to
-- Row Level Security, so any role holding it could empty every user's tasks if it were ever
-- reachable (PostgREST doesn't expose it, but a table's grants shouldn't depend on that).
--
-- Reset to exactly what the app uses: signed-in users get CRUD, filtered by the RLS policies.

revoke all on public.tasks from anon, authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
