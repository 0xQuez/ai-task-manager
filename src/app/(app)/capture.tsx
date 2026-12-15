import { useMutation } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { INPUT_TEXT_MAX } from "../../../supabase/functions/_shared/extraction";
import { Banner, Button, colors, Field, Screen, styles } from "../../components/ui";
import { toReviewDraft, useDrafts } from "../../lib/drafts";
import { extractTasks } from "../../lib/extract";
import { joinText } from "../../lib/speech";
import { useSpeechToText } from "../../lib/useSpeechToText";

/**
 * One capture screen for both entry points. Voice mode streams the live transcript into the
 * field; type mode is the same screen with the keyboard up. The field is always editable.
 */
export default function Capture() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const wantsVoice = mode === "voice";
  const speech = useSpeechToText();
  const { setDrafts } = useDrafts();
  const [text, setText] = useState("");
  const baseRef = useRef(""); // text that was in the field when the mic started
  const ignoreSpeechRef = useRef(true); // true until the mic starts, and after a manual edit

  const extract = useMutation({
    mutationFn: extractTasks,
    onSuccess: (tasks) => {
      if (tasks.length === 0) return; // the screen shows "No tasks found"
      setDrafts(tasks.map(toReviewDraft));
      router.push("/review");
    },
  });

  const startMic = () => {
    baseRef.current = text;
    ignoreSpeechRef.current = false;
    extract.reset();
    speech.start();
  };

  // Stream the transcript into the field as it changes.
  useEffect(() => {
    if (ignoreSpeechRef.current) return;
    setText(joinText(baseRef.current, speech.transcript).slice(0, INPUT_TEXT_MAX));
  }, [speech.transcript]);

  // Voice entry starts listening right away, when the browser supports it.
  useEffect(() => {
    if (wantsVoice && speech.isSupported) startMic();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onEdit = (t: string) => {
    if (speech.isListening) speech.stop();
    ignoreSpeechRef.current = true; // late results must not overwrite what the user typed
    setText(t);
    extract.reset();
  };

  const done = () => {
    speech.stop();
    extract.mutate(text.trim());
  };

  const typingFallback = wantsVoice && !speech.isSupported;
  const trimmed = text.trim();

  return (
    <Screen>
      {speech.isListening ? (
        <View style={s.recording} testID="recording-indicator" role="status">
          <View style={s.dot} />
          <Text style={s.recordingText}>Recording… speak now</Text>
        </View>
      ) : null}
      {typingFallback ? (
        <Banner message="Voice input isn't supported in this browser. Type your tasks instead." />
      ) : null}
      {speech.error ? <Banner message={speech.error} /> : null}

      <Field
        testID="capture-field"
        label={`Your tasks (${text.length}/${INPUT_TEXT_MAX})`}
        value={text}
        onChangeText={onEdit}
        multiline
        autoFocus={!wantsVoice || typingFallback}
        maxLength={INPUT_TEXT_MAX}
        placeholder={speech.isListening ? "Listening…" : "e.g. Tomorrow I need to review the report and call Peter. Fix the login bug by Friday, it's the top priority."}
        style={s.field}
      />

      {extract.isError ? <Banner message={extract.error.message} onRetry={done} /> : null}
      {extract.isSuccess && extract.data.length === 0 ? (
        <Text testID="no-tasks" style={[styles.muted, { textAlign: "center", fontWeight: "600" }]}>No tasks found in that text.</Text>
      ) : null}

      {speech.isSupported ? (
        <Button
          testID="mic-toggle"
          title={speech.isListening ? "⏹  Stop recording" : "🎙  Start mic"}
          variant={speech.isListening ? "danger" : "secondary"}
          onPress={speech.isListening ? speech.stop : startMic}
          disabled={extract.isPending}
        />
      ) : null}
      <Button testID="done" title={extract.isPending ? "Extracting…" : "Done"} onPress={done} loading={extract.isPending} disabled={!trimmed} />
    </Screen>
  );
}

const s = StyleSheet.create({
  field: { minHeight: 220 },
  recording: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 8, backgroundColor: "#fef2f2", borderWidth: 1, borderColor: "#fecaca" },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.danger },
  recordingText: { color: colors.danger, fontWeight: "700" },
});
