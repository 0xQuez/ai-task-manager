import { Stack } from "expo-router";
import { DraftsProvider } from "../../lib/drafts";

export default function AppLayout() {
  return (
    <DraftsProvider>
      <Stack>
        <Stack.Screen name="index" options={{ title: "Tasks" }} />
        <Stack.Screen name="capture" options={{ title: "New task" }} />
        <Stack.Screen name="review" options={{ title: "Review tasks" }} />
        <Stack.Screen name="draft/[draftId]" options={{ title: "Edit draft" }} />
        <Stack.Screen name="task/[id]" options={{ title: "Edit task" }} />
      </Stack>
    </DraftsProvider>
  );
}
