import { Stack } from "expo-router";
import { View } from "react-native";
import { DraftsProvider } from "../../lib/drafts";
import { colors } from "../../theme";

// A cold load or reload straight onto a deep route (task/[id], review, ...) has no history.
// Seeding the stack with the task list underneath keeps the header back arrow working.
export const unstable_settings = { initialRouteName: "index" };

export default function AppLayout() {
  return (
    <DraftsProvider>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surfaceRaised },
          headerTintColor: colors.accent, // back button and its label
          headerTitleStyle: { color: colors.text, fontWeight: "700", fontSize: 22 },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: "transparent" },
          // 1px bottom border under the header, per the brief.
          headerBackground: () => (
            <View style={{ flex: 1, backgroundColor: colors.surfaceRaised, borderBottomWidth: 1, borderBottomColor: colors.border }} />
          ),
        }}
      >
        <Stack.Screen name="index" options={{ title: "Tasks" }} />
        <Stack.Screen name="capture" options={{ title: "New task" }} />
        <Stack.Screen name="review" options={{ title: "Review tasks" }} />
        <Stack.Screen name="draft/[draftId]" options={{ title: "Edit draft" }} />
        <Stack.Screen name="task/[id]" options={{ title: "Edit task" }} />
      </Stack>
    </DraftsProvider>
  );
}
