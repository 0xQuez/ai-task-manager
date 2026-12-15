import { router, useLocalSearchParams } from "expo-router";
import { Button, Screen } from "../../../components/ui";
import { TaskForm } from "../../../components/TaskForm";
import { useDrafts } from "../../../lib/drafts";

/** Edits one extracted draft in the same TaskForm used for saved tasks. Nothing is saved to the database here. */
export default function EditDraft() {
  const { draftId } = useLocalSearchParams<{ draftId: string }>();
  const { drafts, updateDraft } = useDrafts();
  const draft = drafts.find((d) => d.key === draftId);

  if (!draft) {
    return (
      <Screen>
        <Button title="Draft not found. Back to review" variant="secondary" onPress={() => router.dismissTo("/review")} />
      </Screen>
    );
  }
  return (
    <Screen>
      <TaskForm
        initial={{
          title: draft.title,
          description: draft.description ?? "",
          priority: draft.priority,
          status: draft.status,
          deadline: draft.deadline ?? "",
        }}
        submitLabel="Update draft"
        saving={false}
        onSubmit={(values) => {
          updateDraft(draft.key, values);
          router.back();
        }}
      />
    </Screen>
  );
}
