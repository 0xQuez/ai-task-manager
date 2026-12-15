import { useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import { INPUT_TEXT_MAX } from "../../../supabase/functions/_shared/extraction";
import { Banner, Button, Field, Screen, styles } from "../../components/ui";
import { toEditable, useDrafts } from "../../lib/drafts";
import { extractTasks } from "../../lib/extract";

const EXAMPLE =
  "Tomorrow I need to review the marketing report, schedule a meeting with Peter, and fix the authentication bug by Friday. The bug is the highest priority.";

export default function Extract() {
  const [text, setText] = useState("");
  const { setDrafts } = useDrafts();
  const extract = useMutation({
    mutationFn: extractTasks,
    onSuccess: (tasks) => {
      if (tasks.length === 0) return;
      setDrafts(tasks.map(toEditable));
      router.push("/review");
    },
  });
  const run = () => extract.mutate(text.trim());

  return (
    <Screen>
      <Text style={styles.muted}>Paste notes, an email, or a brain dump. You'll review every task before anything is saved.</Text>
      <Field
        label={`Your text (${text.length}/${INPUT_TEXT_MAX})`}
        value={text}
        onChangeText={(t) => { setText(t); extract.reset(); }}
        multiline
        maxLength={INPUT_TEXT_MAX}
        placeholder={EXAMPLE}
        style={{ minHeight: 160 }}
      />
      {extract.isError ? <Banner message={extract.error.message} onRetry={run} /> : null}
      {extract.isSuccess && extract.data.length === 0 ? (
        <Text testID="no-tasks" style={[styles.muted, { textAlign: "center", fontWeight: "600" }]}>No tasks found in that text.</Text>
      ) : null}
      <Button title={extract.isPending ? "Extracting…" : "Extract tasks"} onPress={run} loading={extract.isPending} disabled={!text.trim()} />
      <Button title="Use example text" variant="secondary" onPress={() => { setText(EXAMPLE); extract.reset(); }} disabled={extract.isPending} />
    </Screen>
  );
}
