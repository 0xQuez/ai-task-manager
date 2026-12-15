import { QueryClient } from "@tanstack/react-query";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { clearCacheWhenUserChanges } from "../src/lib/sessionCache";

type Listener = (event: AuthChangeEvent, session: Session | null) => void;

/** A stand-in for supabase.auth that lets the test emit events. */
function fakeAuth() {
  let listener: Listener | undefined;
  let unsubscribed = false;
  return {
    auth: {
      onAuthStateChange: (cb: Listener) => {
        listener = cb;
        return { data: { subscription: { unsubscribe: () => { unsubscribed = true; } } } };
      },
    },
    emit: (event: AuthChangeEvent, userId: string | null) =>
      listener?.(event, userId ? ({ user: { id: userId } } as Session) : null),
    wasUnsubscribed: () => unsubscribed,
  };
}

const seed = (qc: QueryClient) => qc.setQueryData(["tasks"], [{ id: "t1", title: "A's private task" }]);

describe("clearCacheWhenUserChanges", () => {
  it("drops cached tasks on sign-out so the next user never sees them", () => {
    const qc = new QueryClient();
    const f = fakeAuth();
    clearCacheWhenUserChanges(qc, f.auth);
    f.emit("INITIAL_SESSION", "user-a");
    seed(qc);
    f.emit("SIGNED_OUT", null);
    expect(qc.getQueryData(["tasks"])).toBeUndefined();
  });

  it("drops the cache when a different user signs in without a sign-out in between", () => {
    const qc = new QueryClient();
    const f = fakeAuth();
    clearCacheWhenUserChanges(qc, f.auth);
    f.emit("INITIAL_SESSION", "user-a");
    seed(qc);
    f.emit("SIGNED_IN", "user-b");
    expect(qc.getQueryData(["tasks"])).toBeUndefined();
  });

  it("keeps the cache across token refreshes and repeated sign-in events for the same user", () => {
    const qc = new QueryClient();
    const f = fakeAuth();
    clearCacheWhenUserChanges(qc, f.auth);
    f.emit("INITIAL_SESSION", "user-a");
    seed(qc);
    f.emit("TOKEN_REFRESHED", "user-a");
    f.emit("SIGNED_IN", "user-a"); // supabase-js re-emits this when the tab regains focus
    expect(qc.getQueryData(["tasks"])).toBeDefined();
  });

  it("keeps the cache when the first event restores the existing session", () => {
    const qc = new QueryClient();
    seed(qc);
    const f = fakeAuth();
    clearCacheWhenUserChanges(qc, f.auth);
    f.emit("INITIAL_SESSION", "user-a");
    expect(qc.getQueryData(["tasks"])).toBeDefined();
  });

  it("returns an unsubscribe function", () => {
    const f = fakeAuth();
    clearCacheWhenUserChanges(new QueryClient(), f.auth)();
    expect(f.wasUnsubscribed()).toBe(true);
  });
});
