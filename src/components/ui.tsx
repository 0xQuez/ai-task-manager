import { useState, type ReactNode } from "react";
import {
  ActivityIndicator, Image, Platform, Pressable, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type ViewStyle,
} from "react-native";
import { colors, radius } from "../theme";

export { colors } from "../theme";

/**
 * The faint Bayer dither behind the app background. One fixed, non-interactive layer,
 * rendered once at the root (see app/_layout.tsx). Never placed on cards, inputs, or buttons.
 */
export function DitherBackground() {
  return (
    <Image
      source={require("../../assets/dither-bayer.png")}
      resizeMode="repeat"
      // Decorative: hidden from screen readers and never intercepts touches.
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={[StyleSheet.absoluteFill, s.dither, { pointerEvents: "none" }]}
    />
  );
}

export function Button({ title, onPress, disabled, loading, variant = "primary", testID }: {
  title: string; onPress: () => void; disabled?: boolean; loading?: boolean;
  variant?: "primary" | "secondary" | "danger"; testID?: string;
}) {
  const off = disabled || loading;
  // Disabled: a raised neutral fill with muted label, instead of a muddy faded yellow.
  const labelColor = disabled && !loading ? colors.textMuted
    : variant === "primary" ? colors.onAccent
    : variant === "danger" ? colors.danger
    : colors.text;
  return (
    <Pressable
      testID={testID}
      role="button"
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        styles.button, styles[variant],
        pressed && !off && (variant === "primary" ? styles.primaryPressed : styles.pressedNeutral),
        disabled && !loading && styles.disabled,
      ]}
    >
      {loading ? <ActivityIndicator color={labelColor} style={styles.spinner} /> : null}
      <Text style={[styles.buttonText, { color: labelColor }]}>{title}</Text>
    </Pressable>
  );
}

export function Field({ label, error, style, onFocus, onBlur, ...props }: TextInputProps & { label: string; error?: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.textFaint}
        {...props}
        onFocus={(e) => { setFocused(true); onFocus?.(e); }}
        onBlur={(e) => { setFocused(false); onBlur?.(e); }}
        style={[
          styles.input,
          props.multiline && { minHeight: 90, textAlignVertical: "top" },
          focused && styles.inputFocused,
          error && { borderColor: colors.danger },
          style,
        ]}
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
          <Pressable
            key={o}
            role="radio"
            aria-checked={o === value}
            onPress={() => onChange(o)}
            style={[styles.segmentItem, o === value && styles.segmentActive]}
          >
            <Text style={[styles.segmentText, o === value && styles.segmentTextActive]}>{o.replace("_", " ")}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Small tinted pill. Priority chips in the list and on review drafts use this. */
export function Chip({ label, color, background, style }: {
  label: string; color: string; background: string; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.chip, { backgroundColor: background }, style]}>
      <Text style={[styles.chipText, { color }]}>{label}</Text>
    </View>
  );
}

const PRIORITY_CHIP = {
  high: { color: colors.high, background: colors.highBg },
  medium: { color: colors.medium, background: colors.mediumBg },
  low: { color: colors.low, background: colors.lowBg },
} as const;

export function PriorityChip({ priority }: { priority: keyof typeof PRIORITY_CHIP }) {
  const c = PRIORITY_CHIP[priority];
  // Capitalized label keeps the word, so priority is never color alone.
  return <Chip label={priority[0].toUpperCase() + priority.slice(1)} color={c.color} background={c.background} />;
}

export function StatusChip({ status }: { status: string }) {
  if (status === "in_progress") {
    return <Chip label="in progress" color={colors.statusInProgress} background={colors.statusInProgressBg} />;
  }
  return <Text style={styles.meta}>{status.replace("_", " ")}</Text>;
}

export function Loading({ label }: { label?: string }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.accent} />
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

/** Screen content column. The background and dither come from the root layout, so both show through. */
export function Screen({ children }: { children: ReactNode }) {
  return <View style={styles.screen}>{children}</View>;
}

const webFont = Platform.OS === "web" ? ({ fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif' } as const) : null;

const s = StyleSheet.create({
  dither: Platform.select({ web: { imageRendering: "pixelated" } as object, default: {} }),
});

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "transparent", padding: 16, gap: 12, width: "100%", maxWidth: 720, alignSelf: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24, backgroundColor: "transparent" },
  card: {
    backgroundColor: colors.card, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border,
    paddingVertical: 12, paddingHorizontal: 14, gap: 10,
  },
  button: {
    flexDirection: "row", gap: 8, paddingVertical: 12, paddingHorizontal: 16, borderRadius: radius.control,
    alignItems: "center", justifyContent: "center", minHeight: 48,
  },
  primary: { backgroundColor: colors.accent },
  primaryPressed: { backgroundColor: colors.accentPressed },
  pressedNeutral: { backgroundColor: colors.surfaceRaised },
  secondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong },
  // Quieter than Save: no solid red block, just a danger outline and label.
  danger: { backgroundColor: "transparent", borderWidth: 1, borderColor: colors.dangerBorder },
  disabled: { backgroundColor: colors.surfaceRaised, borderColor: colors.border },
  buttonText: { fontWeight: "600", fontSize: 16, ...webFont },
  spinner: { marginRight: 0 },
  label: { fontSize: 13, fontWeight: "600", color: colors.muted, ...webFont },
  input: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.control,
    padding: 12, fontSize: 16, color: colors.text, ...webFont,
  },
  // Accent focus border; on web also replace the browser's default (near-white) focus outline.
  inputFocused: { borderColor: colors.accent, ...Platform.select({ web: { outlineColor: colors.accent, outlineWidth: 1, outlineStyle: "solid" } as object, default: {} }) },
  error: { color: colors.danger, ...webFont },
  muted: { color: colors.muted, ...webFont },
  meta: { color: colors.muted, fontSize: 13, fontWeight: "500", ...webFont },
  hint: { color: colors.muted, fontSize: 13, marginTop: -4, ...webFont },
  link: { color: colors.accent, fontWeight: "600", ...webFont },
  title: { fontSize: 28, lineHeight: 34, fontWeight: "700", color: colors.text, ...webFont },
  segment: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  segmentItem: {
    paddingVertical: 8, paddingHorizontal: 14, minHeight: 40, justifyContent: "center",
    borderRadius: radius.control, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  segmentActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  segmentText: { color: colors.textMuted, textTransform: "capitalize", fontWeight: "500", ...webFont },
  segmentTextActive: { color: colors.onAccent, fontWeight: "600" },
  chip: { borderRadius: radius.chip, paddingVertical: 2, paddingHorizontal: 8, alignSelf: "flex-start" },
  chipText: { fontSize: 12, fontWeight: "600", ...webFont },
  banner: {
    flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: radius.control,
    backgroundColor: colors.dangerSurface, borderWidth: 1, borderColor: colors.dangerBorderSoft,
  },
});
