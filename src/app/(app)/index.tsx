import { Link, router, Stack } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { Banner, Button, colors, ErrorState, Loading, Screen, styles } from "../../components/ui";
import { supabase } from "../../lib/supabase";
import { useTasks, useUpdateTask, type Task } from "../../lib/tasks";

export default function TaskList() {
  const tasks = useTasks();
  const update = useUpdateTask();
  const [toggleError, setToggleError] = useState<string | null>(null);

  const toggle = (t: Task) => {
    setToggleError(null);
    update.mutate(
      { id: t.id, patch: { status: t.status === "done" ? "todo" : "done" } },
      { onError: (e) => setToggleError(`Couldn't update "${t.title}": ${e.message}`) },
    );
  };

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
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><Button title="✨ Extract with AI" onPress={() => router.push("/extract")} /></View>
        <View style={{ flex: 1 }}><Button title="+ New task" variant="secondary" onPress={() => router.push("/task/new")} /></View>
      </View>
      {toggleError ? <Banner message={toggleError} /> : null}
      {tasks.isPending ? (
        <Loading label="Loading tasks…" />
      ) : tasks.isError ? (
        <ErrorState message={tasks.error.message} onRetry={() => tasks.refetch()} />
      ) : tasks.data.length === 0 ? (
        <View style={styles.center}>
          <Text style={{ fontSize: 18, fontWeight: "600" }}>No tasks yet</Text>
          <Text style={[styles.muted, { textAlign: "center" }]}>Add one, or paste some notes and let AI pull out the tasks.</Text>
        </View>
      ) : (
        <FlatList
          data={tasks.data}
          keyExtractor={(t) => t.id}
          contentContainerStyle={{ gap: 8, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={tasks.isRefetching} onRefresh={() => void tasks.refetch()} />}
          renderItem={({ item }) => <TaskRow task={item} onToggle={() => toggle(item)} />}
        />
      )}
    </Screen>
  );
}

function TaskRow({ task, onToggle }: { task: Task; onToggle: () => void }) {
  const done = task.status === "done";
  return (
    <View style={[styles.card, { flexDirection: "row", alignItems: "center" }]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        accessibilityLabel={`Mark ${task.title} ${done ? "not done" : "done"}`}
        onPress={onToggle}
        hitSlop={8}
        style={{
          width: 24, height: 24, borderRadius: 6, borderWidth: 2, alignItems: "center", justifyContent: "center",
          borderColor: done ? colors.primary : colors.border, backgroundColor: done ? colors.primary : "#fff",
        }}
      >
        {done ? <Text style={{ color: "#fff", fontWeight: "700" }}>✓</Text> : null}
      </Pressable>
      <Link href={{ pathname: "/task/[id]", params: { id: task.id } }} asChild>
        <Pressable style={{ flex: 1, gap: 4 }}>
          <Text style={{ fontSize: 16, fontWeight: "600", color: done ? colors.muted : colors.text, textDecorationLine: done ? "line-through" : "none" }}>
            {task.title}
          </Text>
          <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
            <Text style={{ color: colors[task.priority], fontWeight: "600", textTransform: "capitalize" }}>{task.priority}</Text>
            <Text style={styles.muted}>{task.status.replace("_", " ")}</Text>
            {task.deadline ? <Text style={styles.muted}>due {task.deadline}</Text> : null}
          </View>
        </Pressable>
      </Link>
    </View>
  );
}
