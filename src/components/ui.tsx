import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";

export const colors = {
  bg: "#f6f7f9", card: "#ffffff", text: "#111827", muted: "#6b7280", border: "#e5e7eb",
  primary: "#4f46e5", danger: "#dc2626", high: "#dc2626", medium: "#d97706", low: "#6b7280",
};

export function Button({ title, onPress, disabled, loading, variant = "primary", testID }: {
  title: string; onPress: () => void; disabled?: boolean; loading?: boolean;
  variant?: "primary" | "secondary" | "danger"; testID?: string;
}) {
  const off = disabled || loading;
  return (
    <Pressable
      testID={testID}
      role="button"
      onPress={onPress}
      disabled={off}
      style={[styles.button, styles[variant], off && styles.disabled]}
    >
      {loading ? <ActivityIndicator color={variant === "secondary" ? colors.text : "#fff"} /> : (
        <Text style={[styles.buttonText, variant === "secondary" && { color: colors.text }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function Field({ label, error, ...props }: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.muted}
        {...props}
        style={[styles.input, props.multiline && { minHeight: 90, textAlignVertical: "top" }, error && { borderColor: colors.danger }]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: readonly T[]; onChange: (v: T) => void;
}) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.segment}>
        {options.map((o) => (
          <Pressable key={o} onPress={() => onChange(o)} style={[styles.segmentItem, o === value && styles.segmentActive]}>
            <Text style={[styles.segmentText, o === value && { color: "#fff" }]}>{o.replace("_", " ")}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function Loading({ label }: { label?: string }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
      {label ? <Text style={styles.muted}>{label}</Text> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.center}>
      <Text style={[styles.error, { textAlign: "center" }]}>{message}</Text>
      {onRetry ? <Button title="Retry" variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

export function Banner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.banner} role="alert">
      <Text style={[styles.error, { flex: 1 }]}>{message}</Text>
      {onRetry ? <Pressable onPress={onRetry}><Text style={styles.link}>Retry</Text></Pressable> : null}
    </View>
  );
}

export function Screen({ children }: { children: ReactNode }) {
  return <View style={styles.screen}>{children}</View>;
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, padding: 16, gap: 12, width: "100%", maxWidth: 720, alignSelf: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  card: { backgroundColor: colors.card, borderRadius: 10, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 10 },
  button: { paddingVertical: 12, paddingHorizontal: 16, borderRadius: 8, alignItems: "center", justifyContent: "center", minHeight: 44 },
  primary: { backgroundColor: colors.primary },
  secondary: { backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border },
  danger: { backgroundColor: colors.danger },
  disabled: { opacity: 0.5 },
  buttonText: { color: "#fff", fontWeight: "600" },
  label: { fontSize: 13, fontWeight: "600", color: colors.muted },
  input: { backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 10, fontSize: 16, color: colors.text },
  error: { color: colors.danger },
  muted: { color: colors.muted },
  hint: { color: colors.muted, fontSize: 13, marginTop: -4 },
  link: { color: colors.primary, fontWeight: "600" },
  title: { fontSize: 24, fontWeight: "700", color: colors.text },
  segment: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  segmentItem: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: "#fff" },
  segmentActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  segmentText: { color: colors.text, textTransform: "capitalize" },
  banner: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 8, backgroundColor: "#fef2f2", borderWidth: 1, borderColor: "#fecaca" },
});
