import { router } from "expo-router";
import { Screen } from "../../../components/ui";
import { TaskForm } from "../../../components/TaskForm";
import { useCreateTasks } from "../../../lib/tasks";

export default function NewTask() {
  const create = useCreateTasks();
  return (
    <Screen>
      <TaskForm
        initial={{ title: "", description: "", priority: "medium", status: "todo", deadline: "" }}
        submitLabel="Create task"
        saving={create.isPending}
        error={create.error?.message}
        onSubmit={(values) => create.mutate([values], { onSuccess: () => router.back() })}
      />
    </Screen>
  );
}
