import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { PRIORITIES, TaskInputSchema, type TaskInput } from "../../../supabase/functions/_shared/extraction";
import { Banner, Button, Field, Screen, Segmented, styles } from "../../components/ui";
import { blankDraft, useDrafts, type EditableDraft } from "../../lib/drafts";
import { useCreateTasks } from "../../lib/tasks";

export default function Review() {
  const { drafts, setDrafts } = useDrafts();
  const create = useCreateTasks();
  const [errors, setErrors] = useState<Record<string, string>>({});

  const edit = (key: string, patch: Partial<EditableDraft>) =>
    setDrafts(drafts.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  const removeDraft = (key: string) => setDrafts(drafts.filter((d) => d.key !== key));

  const saveAll = () => {
    const valid: TaskInput[] = [];
    const nextErrors: Record<string, string> = {};
    for (const d of drafts) {
      const parsed = TaskInputSchema.safeParse({ ...d, status: "todo" });
      if (parsed.success) valid.push(parsed.data);
      else nextErrors[d.key] = parsed.error.issues[0].message;
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length || valid.length === 0) return;
    create.mutate(valid, {
      onSuccess: () => {
        setDrafts([]);
        router.dismissTo("/");
      },
    });
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 40 }}>
        <Text style={styles.muted}>
          {drafts.length ? `Review ${drafts.length} draft${drafts.length === 1 ? "" : "s"}. Nothing is saved until you tap Save.` : "No drafts left."}
        </Text>
        {create.isError ? <Banner message={create.error.message} onRetry={saveAll} /> : null}
        {drafts.map((d, i) => (
          <View key={d.key} style={styles.card} testID={`draft-${i}`}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={styles.label}>Draft {i + 1}</Text>
              <Pressable onPress={() => removeDraft(d.key)} aria-label={`Remove draft ${i + 1}`}>
                <Text style={styles.error}>Remove</Text>
              </Pressable>
            </View>
            {errors[d.key] ? <Text style={styles.error}>{errors[d.key]}</Text> : null}
            <Field label="Title" value={d.title} onChangeText={(t) => edit(d.key, { title: t })} maxLength={200} />
            <Field label="Description" value={d.description} onChangeText={(t) => edit(d.key, { description: t })} multiline maxLength={2000} />
            <Segmented label="Priority" value={d.priority} options={PRIORITIES} onChange={(p) => edit(d.key, { priority: p })} />
            <Field label="Deadline (YYYY-MM-DD)" value={d.deadline} onChangeText={(t) => edit(d.key, { deadline: t })} autoCapitalize="none" />
          </View>
        ))}
        <Button title="+ Add another" variant="secondary" onPress={() => setDrafts([...drafts, blankDraft()])} />
        <Button title={`Save ${drafts.length ? "all " + drafts.length : ""}`} onPress={saveAll} loading={create.isPending} disabled={!drafts.length} />
      </ScrollView>
    </Screen>
  );
}
