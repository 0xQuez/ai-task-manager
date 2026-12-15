import { Stack } from "expo-router";
import { DraftsProvider } from "../../lib/drafts";

export default function AppLayout() {
  return (
    <DraftsProvider>
      <Stack>
        <Stack.Screen name="index" options={{ title: "Tasks" }} />
        <Stack.Screen name="task/new" options={{ title: "New task" }} />
        <Stack.Screen name="task/[id]" options={{ title: "Edit task" }} />
        <Stack.Screen name="extract" options={{ title: "Extract with AI" }} />
        <Stack.Screen name="review" options={{ title: "Review drafts" }} />
      </Stack>
    </DraftsProvider>
  );
}
