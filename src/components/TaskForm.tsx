import { useState } from "react";
import { ScrollView, View } from "react-native";
import {
  PRIORITIES, STATUSES, TaskInputSchema, type Priority, type Status, type TaskInput,
} from "../../supabase/functions/_shared/extraction";
import { Banner, Button, Field, Segmented } from "./ui";

export type TaskFormValues = { title: string; description: string; priority: Priority; status: Status; deadline: string };

/** Shared create/edit form. Validation mirrors the database check constraints. */
export function TaskForm({ initial, submitLabel, saving, error, onSubmit, footer }: {
  initial: TaskFormValues;
  submitLabel: string;
  saving: boolean;
  error?: string | null;
  onSubmit: (values: TaskInput) => void;
  footer?: React.ReactNode;
}) {
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof TaskFormValues, string>>>({});
  const set = <K extends keyof TaskFormValues>(k: K, val: TaskFormValues[K]) => setV((p) => ({ ...p, [k]: val }));

  const submit = () => {
    const parsed = TaskInputSchema.safeParse(v);
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const i of parsed.error.issues) next[i.path[0] as keyof TaskFormValues] ??= i.message;
      setErrors(next);
      return;
    }
    setErrors({});
    onSubmit(parsed.data);
  };

  return (
    <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 40 }}>
      {error ? <Banner message={error} /> : null}
      <Field label="Title" value={v.title} onChangeText={(t) => set("title", t)} error={errors.title} maxLength={200} placeholder="What needs doing?" />
      <Field label="Description" value={v.description} onChangeText={(t) => set("description", t)} error={errors.description} multiline maxLength={2000} placeholder="Optional details" />
      <Segmented label="Priority" value={v.priority} options={PRIORITIES} onChange={(p) => set("priority", p)} />
      <Segmented label="Status" value={v.status} options={STATUSES} onChange={(s) => set("status", s)} />
      <Field label="Deadline (YYYY-MM-DD, optional)" value={v.deadline} onChangeText={(t) => set("deadline", t)} error={errors.deadline} placeholder="2026-12-18" autoCapitalize="none" />
      <View style={{ gap: 10 }}>
        <Button title={submitLabel} onPress={submit} loading={saving} />
        {footer ? <View style={{ marginTop: 6 }}>{footer}</View> : null}
      </View>
    </ScrollView>
  );
}
