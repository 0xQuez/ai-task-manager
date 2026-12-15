import { createContext, useContext, useState, type ReactNode } from "react";
import type { Draft } from "../../supabase/functions/_shared/extraction";

/** A draft being reviewed; key is a stable React key. Kept in memory only, by design. */
export type EditableDraft = { key: string; title: string; description: string; priority: Draft["priority"]; deadline: string };

let next = 0;
export const toEditable = (d: Draft): EditableDraft => ({
  key: String(next++),
  title: d.title,
  description: d.description ?? "",
  priority: d.priority,
  deadline: d.deadline ?? "",
});
export const blankDraft = (): EditableDraft => ({ key: String(next++), title: "", description: "", priority: "medium", deadline: "" });

type Ctx = { drafts: EditableDraft[]; setDrafts: (d: EditableDraft[]) => void };
const DraftsContext = createContext<Ctx>({ drafts: [], setDrafts: () => {} });

export function DraftsProvider({ children }: { children: ReactNode }) {
  const [drafts, setDrafts] = useState<EditableDraft[]>([]);
  return <DraftsContext.Provider value={{ drafts, setDrafts }}>{children}</DraftsContext.Provider>;
}
export const useDrafts = () => useContext(DraftsContext);
