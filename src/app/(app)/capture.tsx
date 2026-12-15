import { useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { INPUT_TEXT_MAX } from "../../../supabase/functions/_shared/extraction";
import { Banner, Button, Field, Screen, styles } from "../../components/ui";
import { toReviewDraft, useDrafts } from "../../lib/drafts";
import { extractTasks } from "../../lib/extract";

/**
 * Type (or dictate with the device's own keyboard dictation) free-form text, then press Done
 * to let the AI extract tasks. Nothing is saved until the review screen.
 */
export default function Capture() {
  const { setDrafts } = useDrafts();
  const [text, setText] = useState("");

  const extract = useMutation({
    mutationFn: extractTasks,
    onSuccess: (tasks) => {
      if (tasks.length === 0) return; // the screen shows "No tasks found"
      setDrafts(tasks.map(toReviewDraft));
      router.push("/review");
    },
  });

  const done = () => extract.mutate(text.trim());

  return (
    <Screen>
      <Field
        testID="capture-field"
        label={"Your tasks (" + text.length + "/" + INPUT_TEXT_MAX + ")"}
        value={text}
        onChangeText={(t) => {
          setText(t);
          extract.reset();
        }}
        multiline
        autoFocus
        maxLength={INPUT_TEXT_MAX}
        placeholder="e.g. Tomorrow I need to review the report and call Peter. Fix the login bug by Friday, it's the top priority."
        style={s.field}
      />
      <Text style={styles.hint}>Tip: use your keyboard&apos;s dictation to speak.</Text>

      {extract.isError ? <Banner message={extract.error.message} onRetry={done} /> : null}
      {extract.isSuccess && extract.data.length === 0 ? (
        <Text testID="no-tasks" style={[styles.muted, { textAlign: "center", fontWeight: "600" }]}>No tasks found in that text.</Text>
      ) : null}

      <Button testID="done" title={extract.isPending ? "Extracting…" : "Done"} onPress={done} loading={extract.isPending} disabled={!text.trim()} />
    </Screen>
  );
}

const s = StyleSheet.create({
  field: { minHeight: 220, borderRadius: 12 },
});
