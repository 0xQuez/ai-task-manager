import { FunctionsFetchError, FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "./supabase";

/** An error with a message that is safe and useful to show to the user. */
export class AppError extends Error {
  constructor(message: string, readonly code: string = "unknown") {
    super(message);
  }
}

const NETWORK = "No connection. Check your internet and try again.";

function looksLikeNetworkError(message: string): boolean {
  return /failed to fetch|network request failed|networkerror|load failed/i.test(message);
}

/** Normalize anything thrown by Supabase, fetch, or our code into an AppError. */
export async function toAppError(e: unknown): Promise<AppError> {
  if (e instanceof AppError) return e;

  if (e instanceof FunctionsHttpError) {
    // Our Edge Function always answers { error: { code, message } }.
    const body = await (e.context as Response).json().catch(() => null);
    const code: string = body?.error?.code ?? "unknown";
    const message: string = body?.error?.message ?? "The server returned an error. Please try again.";
    if (code === "unauthorized" || (e.context as Response).status === 401) return sessionExpired();
    return new AppError(message, code);
  }
  if (e instanceof FunctionsFetchError) return new AppError(NETWORK, "network");

  const message = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : String(e);
  const code = typeof e === "object" && e && "code" in e ? String((e as { code: unknown }).code) : "";
  if (looksLikeNetworkError(message)) return new AppError(NETWORK, "network");
  if (code === "PGRST301" || /jwt expired|invalid jwt/i.test(message)) return sessionExpired();
  if (code === "23514") return new AppError("Some values are out of range. Check title and description lengths.", "validation");
  return new AppError(message || "Something went wrong. Please try again.");
}

/** Session can't be used anymore: sign out, which routes back to sign-in. */
function sessionExpired(): AppError {
  void supabase.auth.signOut({ scope: "local" });
  return new AppError("Your session has expired. Please sign in again.", "unauthorized");
}
