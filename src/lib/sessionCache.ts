import type { QueryClient } from "@tanstack/react-query";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";

type AuthEvents = {
  onAuthStateChange: (cb: (event: AuthChangeEvent, session: Session | null) => void) => {
    data: { subscription: { unsubscribe: () => void } };
  };
};

/**
 * The query cache is module-level and outlives a session. Without this, user A's tasks stay in
 * the cache after sign-out and render for user B (until a refetch lands) when B signs in on the
 * same device. Clear everything whenever the signed-in user changes, including sign-out.
 * Token refreshes keep the same user id, so they leave the cache alone.
 * Returns an unsubscribe function.
 */
export function clearCacheWhenUserChanges(qc: QueryClient, auth: AuthEvents): () => void {
  let current: string | null | undefined; // undefined until the first event reports who is signed in
  const { data } = auth.onAuthStateChange((_event, session) => {
    const next = session?.user.id ?? null;
    if (current !== undefined && next !== current) qc.clear();
    current = next;
  });
  return () => data.subscription.unsubscribe();
}
