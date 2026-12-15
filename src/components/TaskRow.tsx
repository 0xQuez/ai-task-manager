import { Link } from "expo-router";
import { useEffect, useRef, type RefObject } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import ReanimatedSwipeable, { type SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";
import type { Task } from "../lib/tasks";
import { colors, styles } from "./ui";

/**
 * Web: react-native-web renders Link as an <a>, and it drops a draggable prop, so set the
 * attribute on the DOM node. The ref type is the native view; on web it is the element.
 */
const disableNativeLinkDrag = (node: unknown) => {
  if (Platform.OS === "web" && node instanceof HTMLElement) node.setAttribute("draggable", "false");
};

/** Width of the red delete action revealed by swiping left. */
const ACTION_WIDTH = 84;

/**
 * One task row: checkbox to complete, tap to edit, swipe left to reveal Delete.
 * openRow is shared by all rows so only one can be open at a time.
 */
export function TaskRow({ task, onToggle, onDelete, openRow }: {
  task: Task;
  onToggle: () => void;
  onDelete: () => void;
  openRow: RefObject<SwipeableMethods | null>;
}) {
  const done = task.status === "done";
  const swipeable = useRef<SwipeableMethods>(null);
  // Set once a horizontal drag starts, so the click the browser fires after a mouse drag
  // doesn't follow the row's link to the edit screen.
  const dragged = useRef(false);
  const dragStarted = () => {
    dragged.current = true;
  };
  const guardRef = useRef<((e: MouseEvent) => void) | null>(null);
  const guardNode = useRef<HTMLElement | null>(null);
  // react-native-web doesn't forward onClickCapture, so listen on the DOM node directly.
  const attachClickGuard = (node: unknown) => {
    if (Platform.OS !== "web") return;
    if (guardNode.current && guardRef.current) guardNode.current.removeEventListener("click", guardRef.current, true);
    guardNode.current = node instanceof HTMLElement ? node : null;
    if (!guardNode.current) return;
    guardRef.current = (e: MouseEvent) => {
      if (!dragged.current) return;
      e.preventDefault();
      e.stopPropagation();
      dragged.current = false;
    };
    guardNode.current.addEventListener("click", guardRef.current, true);
  };

  const closeIfOpen = () => {
    if (openRow.current === swipeable.current) openRow.current = null;
  };

  const deleteAndClose = () => {
    swipeable.current?.close();
    closeIfOpen();
    onDelete();
  };

  // Clean up on unmount: forget this row if it was the open one, and drop the click guard.
  useEffect(() => {
    const self = swipeable.current;
    return () => {
      if (openRow.current === self) openRow.current = null;
      if (guardNode.current && guardRef.current) guardNode.current.removeEventListener("click", guardRef.current, true);
    };
  }, [openRow]);

  return (
    <ReanimatedSwipeable
      ref={swipeable}
      testID={"swipe-" + task.id}
      friction={1}
      rightThreshold={ACTION_WIDTH / 2}
      overshootRight={false}
      containerStyle={s.swipe}
      onSwipeableOpenStartDrag={dragStarted}
      onSwipeableCloseStartDrag={dragStarted}
      onSwipeableWillOpen={() => {
        if (openRow.current && openRow.current !== swipeable.current) openRow.current.close();
        openRow.current = swipeable.current;
      }}
      onSwipeableClose={() => closeIfOpen()}
      renderRightActions={() => (
        <Pressable
          role="button"
          aria-label={"Delete " + task.title}
          testID={"delete-" + task.id}
          onPress={deleteAndClose}
          style={s.deleteAction}
        >
          <Text style={s.trashIcon}>🗑</Text>
          <Text style={s.deleteLabel}>Delete</Text>
        </Pressable>
      )}
    >
      <View
        style={[styles.card, s.row]}
        ref={attachClickGuard}
      >
        <Pressable
          role="checkbox"
          aria-checked={done}
          aria-label={"Mark " + task.title + (done ? " not done" : " done")}
          onPress={onToggle}
          hitSlop={8}
          style={[s.checkbox, done && s.checkboxDone]}
        >
          {done ? <Text style={s.check}>✓</Text> : null}
        </Pressable>
        <Link href={{ pathname: "/task/[id]", params: { id: task.id } }} asChild>
          <Pressable
            style={s.body}
            // Web: a mouse drag on a link starts the browser's native link drag, which cancels the
            // pointer and stops the swipe. Disabling it lets mouse drags swipe the row.
            ref={disableNativeLinkDrag}
            // Keyboard and screen-reader fallback for deleting, with no permanent trash icon.
            aria-label={task.title + ". Press Delete to delete this task."}
            // @ts-expect-error onKeyDown is a react-native-web prop; ignored on native.
            onKeyDown={(e: { key: string; preventDefault: () => void }) => {
              if (e.key === "Delete" || e.key === "Backspace") {
                e.preventDefault();
                onDelete();
              }
            }}
            accessibilityActions={[{ name: "delete", label: "Delete task" }]}
            onAccessibilityAction={(e) => {
              if (e.nativeEvent.actionName === "delete") onDelete();
            }}
          >
            <Text style={[s.title, done && s.titleDone]}>{task.title}</Text>
            <View style={s.meta}>
              <Text style={{ color: colors[task.priority], fontWeight: "600", textTransform: "capitalize" }}>{task.priority}</Text>
              <Text style={styles.muted}>{task.status.replace("_", " ")}</Text>
              {task.deadline ? <Text style={styles.muted}>due {task.deadline}</Text> : null}
            </View>
          </Pressable>
        </Link>
      </View>
    </ReanimatedSwipeable>
  );
}

/** "Completed (N)" section header; tapping it collapses or expands the group. */
export function CompletedHeader({ count, expanded, onToggle }: { count: number; expanded: boolean; onToggle: () => void }) {
  return (
    <Pressable
      testID="completed-header"
      role="button"
      aria-expanded={expanded}
      aria-label={"Completed (" + count + "), " + (expanded ? "collapse" : "expand")}
      onPress={onToggle}
      style={s.header}
    >
      <Text style={s.headerChevron}>{expanded ? "▾" : "▸"}</Text>
      <Text style={s.headerText}>Completed ({count})</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  swipe: { borderRadius: 10 },
  row: { flexDirection: "row", alignItems: "center" },
  checkbox: {
    width: 24, height: 24, borderRadius: 6, borderWidth: 2, alignItems: "center", justifyContent: "center",
    borderColor: colors.border, backgroundColor: "#fff",
  },
  checkboxDone: { borderColor: colors.primary, backgroundColor: colors.primary },
  check: { color: "#fff", fontWeight: "700" },
  body: { flex: 1, gap: 4 },
  title: { fontSize: 16, fontWeight: "600", color: colors.text },
  titleDone: { color: colors.muted, textDecorationLine: "line-through" },
  meta: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
  deleteAction: {
    width: ACTION_WIDTH, marginLeft: 8, borderRadius: 10, backgroundColor: colors.danger,
    alignItems: "center", justifyContent: "center", gap: 2,
  },
  trashIcon: { fontSize: 18 },
  deleteLabel: { color: "#fff", fontWeight: "700", fontSize: 12 },
  header: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10, paddingHorizontal: 4, marginTop: 8 },
  headerChevron: { color: colors.muted, fontSize: 14, width: 14 },
  headerText: { color: colors.muted, fontWeight: "700", fontSize: 14 },
});
