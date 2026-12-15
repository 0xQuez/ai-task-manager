import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { getRecognitionCtor } from "../lib/speech";
import { Button, colors, styles as ui } from "./ui";

export type CaptureMode = "voice" | "type";

/** Centered modal that asks how the user wants to add tasks. Both choices lead to the same capture screen. */
export function NewTaskSheet({ visible, onChoose, onCancel }: {
  visible: boolean;
  onChoose: (mode: CaptureMode) => void;
  onCancel: () => void;
}) {
  const voiceSupported = getRecognitionCtor() !== null;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={s.backdrop} onPress={onCancel} accessibilityLabel="Close">
        <Pressable style={s.sheet} onPress={() => {}} testID="new-task-sheet">
          <Text style={ui.title}>New task</Text>
          <Text style={ui.muted}>Say or type what you need to do. AI will pull out the tasks, and you review them before saving.</Text>
          <Button title="🎙  Speak it" onPress={() => onChoose("voice")} testID="choose-voice" />
          {!voiceSupported ? (
            <Text style={s.note} testID="voice-unsupported-note">
              Voice input isn't available in this browser, so Speak it will open the typing screen instead.
            </Text>
          ) : null}
          <Button title="⌨️  Type it" variant="secondary" onPress={() => onChoose("type")} testID="choose-type" />
          <Button title="Cancel" variant="secondary" onPress={onCancel} testID="choose-cancel" />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(17,24,39,0.5)", alignItems: "center", justifyContent: "center", padding: 20 },
  sheet: { width: "100%", maxWidth: 420, backgroundColor: "#fff", borderRadius: 14, padding: 20, gap: 12 },
  note: { color: colors.muted, fontSize: 13 },
});
