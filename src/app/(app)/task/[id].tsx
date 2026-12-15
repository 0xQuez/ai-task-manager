import { router, useLocalSearchParams } from "expo-router";
import { Button, ErrorState, Loading, Screen } from "../../../components/ui";
import { TaskForm } from "../../../components/TaskForm";
import { confirm } from "../../../lib/confirm";
import { useDeleteTask, useTask, useUpdateTask } from "../../../lib/tasks";

export default function EditTask() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const task = useTask(id);
  const update = useUpdateTask();
  const remove = useDeleteTask();

  if (task.isPending) return <Loading />;
  if (task.isError) return <ErrorState message={task.error.message} onRetry={() => task.refetch()} />;
  const t = task.data;

  const onDelete = async () => {
    if (await confirm("Delete task?", `"${t.title}" will be permanently deleted.`)) {
      remove.mutate(t.id, { onSuccess: () => router.back() });
    }
  };

  return (
    <Screen>
      <TaskForm
        initial={{ title: t.title, description: t.description ?? "", priority: t.priority, status: t.status, deadline: t.deadline ?? "" }}
        submitLabel="Save changes"
        saving={update.isPending}
        error={update.error?.message ?? remove.error?.message}
        onSubmit={(patch) => update.mutate({ id: t.id, patch }, { onSuccess: () => router.back() })}
        footer={<Button title="Delete task" variant="danger" onPress={onDelete} loading={remove.isPending} />}
      />
    </Screen>
  );
}
