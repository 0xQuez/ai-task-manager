import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import type { Draft, TaskInput } from "../../supabase/functions/_shared/extraction";

/** An extracted task awaiting review. key is a stable id for routing and React lists. */
export type ReviewDraft = TaskInput & { key: string };

let next = 0;
export const toReviewDraft = (d: Draft): ReviewDraft => ({
  key: String(next++),
  title: d.title,
  description: d.description,
  priority: d.priority,
  status: "todo",
  deadline: d.deadline,
});

type Ctx = {
  drafts: ReviewDraft[];
  setDrafts: Dispatch<SetStateAction<ReviewDraft[]>>;
  updateDraft: (key: string, values: TaskInput) => void;
  removeDraft: (key: string) => void;
};
const DraftsContext = createContext<Ctx | null>(null);

/** Drafts live in memory only, by design: they are not saved until the user taps Save all. */
export function DraftsProvider({ children }: { children: ReactNode }) {
  const [drafts, setDrafts] = useState<ReviewDraft[]>([]);
  const value: Ctx = {
    drafts,
    setDrafts,
    updateDraft: (key, values) => setDrafts((all) => all.map((d) => (d.key === key ? { ...values, key } : d))),
    removeDraft: (key) => setDrafts((all) => all.filter((d) => d.key !== key)),
  };
  return <DraftsContext.Provider value={value}>{children}</DraftsContext.Provider>;
}

export function useDrafts(): Ctx {
  const ctx = useContext(DraftsContext);
  if (!ctx) throw new Error("useDrafts must be used inside DraftsProvider");
  return ctx;
}
