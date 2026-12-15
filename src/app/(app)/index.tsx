import { router, Stack } from "expo-router";
import { useRef, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import type { SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";
import { NewTaskSheet } from "../../components/NewTaskSheet";
import { CompletedHeader, TaskRow } from "../../components/TaskRow";
import { Banner, Button, ErrorState, Loading, Screen, styles } from "../../components/ui";
import { supabase } from "../../lib/supabase";
import { groupTasks, listItemKey } from "../../lib/taskList";
import { useDeleteTask, useTasks, useUpdateTask, type Task } from "../../lib/tasks";

export default function TaskList() {
  const tasks = useTasks();
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const [actionError, setActionError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  // Collapsed by default, so finished work stays out of the way. Remembered while the screen lives.
  const [completedExpanded, setCompletedExpanded] = useState(false);
  // The swipeable row that is currently open, so opening another closes it.
  const openRow = useRef<SwipeableMethods | null>(null);

  const toggle = (t: Task) => {
    setActionError(null);
    update.mutate(
      { id: t.id, patch: { status: t.status === "done" ? "todo" : "done" } },
      { onError: (e) => setActionError('Couldn\'t update "' + t.title + '": ' + e.message) },
    );
  };

  const deleteTask = (t: Task) => {
    setActionError(null);
    remove.mutate(t.id, { onError: (e) => setActionError('Couldn\'t delete "' + t.title + '": ' + e.message) });
  };

  const items = groupTasks(tasks.data ?? [], completedExpanded);

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable onPress={() => supabase.auth.signOut()} style={{ paddingHorizontal: 12 }}>
              <Text style={styles.link}>Sign out</Text>
            </Pressable>
          ),
        }}
      />
      <Button testID="new-task" title="New task" onPress={() => setSheetOpen(true)} />
      <NewTaskSheet
        visible={sheetOpen}
        onCancel={() => setSheetOpen(false)}
        onChoose={(mode) => {
          setSheetOpen(false);
          router.push({ pathname: "/capture", params: { mode } });
        }}
      />
      {actionError ? <Banner message={actionError} /> : null}
      {tasks.isPending ? (
        <Loading label="Loading tasks…" />
      ) : tasks.isError ? (
        <ErrorState message={tasks.error.message} onRetry={() => tasks.refetch()} />
      ) : tasks.data.length === 0 ? (
        <View style={styles.center}>
          <Text style={{ fontSize: 18, fontWeight: "600" }}>No tasks yet</Text>
          <Text style={[styles.muted, { textAlign: "center" }]}>Tap New task, then speak or type what you need to do. AI turns it into tasks you can review.</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={listItemKey}
          contentContainerStyle={{ gap: 8, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={tasks.isRefetching} onRefresh={() => void tasks.refetch()} />}
          renderItem={({ item }) =>
            item.kind === "completed-header" ? (
              <CompletedHeader count={item.count} expanded={completedExpanded} onToggle={() => setCompletedExpanded((v) => !v)} />
            ) : (
              <TaskRow task={item.task} onToggle={() => toggle(item.task)} onDelete={() => deleteTask(item.task)} openRow={openRow} />
            )
          }
        />
      )}
    </Screen>
  );
}
