import { useMutation, useQuery, useQueryClient, type QueryClient, type UseMutationOptions } from "@tanstack/react-query";
import type { Priority, Status, TaskInput } from "../../supabase/functions/_shared/extraction";
import { toAppError } from "./errors";
import { supabase } from "./supabase";

export type Task = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  status: Status;
  priority: Priority;
  deadline: string | null;
  created_at: string;
  updated_at: string;
};

export type NewTask = Omit<TaskInput, "status"> & { status?: Status };

const KEY = ["tasks"] as const;
const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

/** Open tasks first, then priority high to low, then soonest deadline (none last), then newest. */
export function compareTasks(a: Task, b: Task): number {
  const done = Number(a.status === "done") - Number(b.status === "done");
  if (done) return done;
  const pr = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (pr) return pr;
  if (a.deadline !== b.deadline) {
    if (!a.deadline) return 1;
    if (!b.deadline) return -1;
    return a.deadline < b.deadline ? -1 : 1;
  }
  return b.created_at.localeCompare(a.created_at);
}

async function run<T>(p: PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  let res: { data: T | null; error: unknown };
  try {
    res = await p;
  } catch (e) {
    throw await toAppError(e);
  }
  if (res.error) throw await toAppError(res.error);
  return res.data as T;
}

export function useTasks() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => {
      // RLS limits rows to the signed-in user; no user_id filter needed.
      const rows = await run<Task[]>(supabase.from("tasks").select("*"));
      return [...rows].sort(compareTasks);
    },
  });
}

export function useTask(id: string) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: [...KEY, id],
    queryFn: () => run<Task>(supabase.from("tasks").select("*").eq("id", id).single()),
    initialData: () => qc.getQueryData<Task[]>(KEY)?.find((t) => t.id === id),
  });
}

/** Insert one or many tasks in a single request (used by "Save all" on the review screen). */
export function useCreateTasks() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (tasks: NewTask[]) => run<Task[]>(supabase.from("tasks").insert(tasks).select()),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

type Patch = Partial<Pick<Task, "title" | "description" | "status" | "priority" | "deadline">>;

/**
 * Updates are optimistic: the list changes immediately and rolls back if the save fails.
 * Options live outside the hook so the optimistic and rollback paths can be tested without React.
 */
type Snapshot = { previous: Task[] | undefined };

export const updateTaskOptions = (qc: QueryClient): UseMutationOptions<Task, Error, { id: string; patch: Patch }, Snapshot> => ({
  mutationFn: ({ id, patch }) =>
    run<Task>(supabase.from("tasks").update(patch).eq("id", id).select().single()),
  onMutate: async ({ id, patch }) => {
    await qc.cancelQueries({ queryKey: KEY });
    const previous = qc.getQueryData<Task[]>(KEY);
    qc.setQueryData<Task[]>(KEY, (old) =>
      old?.map((t) => (t.id === id ? { ...t, ...patch } : t)).sort(compareTasks),
    );
    return { previous };
  },
  onError: (_e, _v, ctx) => {
    if (ctx?.previous) qc.setQueryData(KEY, ctx.previous);
  },
  onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
});

export function useUpdateTask() {
  return useMutation(updateTaskOptions(useQueryClient()));
}

/** Deletes are optimistic: the row disappears immediately and comes back if the delete fails. */
export const deleteTaskOptions = (qc: QueryClient): UseMutationOptions<null, Error, string, Snapshot> => ({
  mutationFn: (id) => run<null>(supabase.from("tasks").delete().eq("id", id)),
  onMutate: async (id) => {
    await qc.cancelQueries({ queryKey: KEY });
    const previous = qc.getQueryData<Task[]>(KEY);
    qc.setQueryData<Task[]>(KEY, (old) => old?.filter((t) => t.id !== id));
    return { previous };
  },
  onError: (_e, _id, ctx) => {
    if (ctx?.previous) qc.setQueryData(KEY, ctx.previous);
  },
  onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
});

export function useDeleteTask() {
  return useMutation(deleteTaskOptions(useQueryClient()));
}
