import { router } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Banner, Button, colors, PriorityChip, Screen, styles } from "../../components/ui";
import { useDrafts } from "../../lib/drafts";
import { useCreateTasks } from "../../lib/tasks";

/** Extracted drafts, reviewed before anything is saved. Tap a draft to edit it in the full task form. */
export default function Review() {
  const { drafts, setDrafts, removeDraft } = useDrafts();
  const create = useCreateTasks();

  const saveAll = () =>
    create.mutate(drafts.map(({ key: _key, ...task }) => task), {
      onSuccess: () => {
        setDrafts([]);
        router.dismissTo("/");
      },
    });

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 40 }}>
        <Text style={styles.muted}>
          {drafts.length
            ? `${drafts.length} task${drafts.length === 1 ? "" : "s"} found. Tap one to edit it. Nothing is saved until you tap Save all.`
            : "No drafts to review."}
        </Text>
        {create.isError ? <Banner message={create.error.message} onRetry={saveAll} /> : null}

        {drafts.map((d, i) => (
          <View key={d.key} style={[styles.card, { flexDirection: "row", alignItems: "center", gap: 12 }]} testID={`draft-${i}`}>
            <Pressable
              style={{ flex: 1, gap: 4 }}
              role="button"
              aria-label={`Edit draft: ${d.title}`}
              onPress={() => router.push({ pathname: "/draft/[draftId]", params: { draftId: d.key } })}
            >
              <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text }}>{d.title}</Text>
              <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <PriorityChip priority={d.priority} />
                <Text style={styles.muted}>{d.deadline ? `due ${d.deadline}` : "no deadline"}</Text>
              </View>
              {d.description ? <Text style={styles.muted} numberOfLines={2}>{d.description}</Text> : null}
            </Pressable>
            <Pressable
              role="button"
              aria-label={`Remove draft: ${d.title}`}
              onPress={() => removeDraft(d.key)}
              disabled={create.isPending}
              hitSlop={8}
              style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 4 }}
            >
              {({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => (
                <Text style={[styles.meta, (pressed || hovered) && { color: colors.danger }]}>Remove</Text>
              )}
            </Pressable>
          </View>
        ))}

        {drafts.length ? (
          <Button testID="save-all" title={`Save all (${drafts.length})`} onPress={saveAll} loading={create.isPending} />
        ) : (
          <Button title="Back to tasks" variant="secondary" onPress={() => router.dismissTo("/")} />
        )}
      </ScrollView>
    </Screen>
  );
}
