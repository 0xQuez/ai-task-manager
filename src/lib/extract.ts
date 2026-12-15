import { z } from "zod";
import { DraftSchema, type Draft } from "../../supabase/functions/_shared/extraction";
import { AppError, toAppError } from "./errors";
import { supabase } from "./supabase";

const ResponseSchema = z.object({ tasks: z.array(DraftSchema) });

/** Ask the extract-tasks Edge Function for drafts. Nothing is saved here. */
export async function extractTasks(text: string): Promise<Draft[]> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  let data: unknown;
  try {
    const res = await supabase.functions.invoke("extract-tasks", {
      body: { text, now: new Date().toISOString(), timeZone },
    });
    if (res.error) throw res.error;
    data = res.data;
  } catch (e) {
    throw await toAppError(e);
  }
  // Defense in depth: the server already validated, but never trust a network payload.
  const parsed = ResponseSchema.safeParse(data);
  if (!parsed.success) throw new AppError("The AI returned something we couldn't understand. Please try again.", "ai_invalid_response");
  return parsed.data.tasks;
}
