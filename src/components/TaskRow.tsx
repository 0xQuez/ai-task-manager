import Feather from "@expo/vector-icons/Feather";
import { Link } from "expo-router";
import { useCallback, useEffect, useImperativeHandle, useRef, type RefObject } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { GestureDetector, usePanGesture, useTapGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import type { Task } from "../lib/tasks";
import { colors, radius } from "../theme";
import { PriorityChip, StatusChip, styles } from "./ui";

/**
 * Web: react-native-web renders Link as an <a>, and it drops a draggable prop, so set the
 * attribute on the DOM node. The ref type is the native view; on web it is the element.
 */
const disableNativeLinkDrag = (node: unknown) => {
  if (Platform.OS === "web" && node instanceof HTMLElement) node.setAttribute("draggable", "false");
};

/** Width of the delete action revealed by swiping left, plus its 8px gap from the row. */
const ACTION_WIDTH = 84;
const GAP = 8;
const REVEAL = ACTION_WIDTH + GAP;

/** Minimal handle so the list can close the row that is open. */
export type SwipeRowHandle = { close: () => void };

/**
 * Swipe left to slide the Delete action in from the right, over the row. The row itself stays
 * in place, so its checkbox and title never slide off (or get clipped by) the left edge.
 */
function SwipeReveal({ children, action, handle, onDragStart, onOpen, onClose }: {
  children: React.ReactNode;
  action: React.ReactNode;
  handle: RefObject<SwipeRowHandle | null>;
  onDragStart: () => void;
  onOpen: () => void;
  onClose: () => void;
}) {
  // 0 = closed, 1 = open. Follows the finger while dragging.
  const progress = useSharedValue(0);
  const start = useSharedValue(0);
  const open = useSharedValue(false);

  const settle = useCallback((toOpen: boolean) => {
    "worklet";
    open.set(toOpen);
    progress.set(withSpring(toOpen ? 1 : 0, { overshootClamping: true, damping: 20, stiffness: 200 }));
  }, [open, progress]);

  useImperativeHandle(handle, () => ({
    close: () => {
      open.value = false;
      progress.value = withSpring(0, { overshootClamping: true, damping: 20, stiffness: 200 });
    },
  }), [open, progress]);

  const pan = usePanGesture({
    activeOffsetX: [-12, 12],
    onActivate: () => {
      "worklet";
      start.value = progress.value;
      scheduleOnRN(onDragStart);
    },
    onUpdate: (e) => {
      "worklet";
      const next = start.value - e.translationX / REVEAL;
      progress.set(Math.min(1, Math.max(0, next)));
    },
    onDeactivate: (e) => {
      "worklet";
      // Open if past halfway, or on a quick left flick.
      const toOpen = e.velocityX < -500 ? true : e.velocityX > 500 ? false : progress.value > 0.5;
      settle(toOpen);
      if (toOpen) scheduleOnRN(onOpen);
      else scheduleOnRN(onClose);
    },
  });

  // A tap on an open row closes it instead of following the link.
  const tap = useTapGesture({
    onActivate: () => {
      "worklet";
      if (open.value) {
        settle(false);
        scheduleOnRN(onClose);
      }
    },
  });

  const actionStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (1 - progress.value) * REVEAL }],
    pointerEvents: progress.value > 0.5 ? "auto" : "none",
  }));
  // Hide the right end of the row under the action as it slides in, so text doesn't show through.
  const clipStyle = useAnimatedStyle(() => ({
    paddingRight: progress.value * REVEAL,
  }));

  return (
    <GestureDetector gesture={pan} touchAction="pan-y">
      <View style={s.swipe}>
        <GestureDetector gesture={tap} touchAction="pan-y">
          <Animated.View style={clipStyle}>{children}</Animated.View>
        </GestureDetector>
        <Animated.View style={[s.actionSlot, actionStyle]}>{action}</Animated.View>
      </View>
    </GestureDetector>
  );
}

/**
 * One task row: checkbox to complete, tap to edit, swipe left to reveal Delete.
 * openRowRef is shared by all rows so only one can be open at a time.
 */
export function TaskRow({ task, onToggle, onDelete, openRowRef }: {
  task: Task;
  onToggle: () => void;
  onDelete: () => void;
  openRowRef: RefObject<SwipeRowHandle | null>;
}) {
  const done = task.status === "done";
  const swipeable = useRef<SwipeRowHandle>(null);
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
    if (openRowRef.current === swipeable.current) openRowRef.current = null;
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
      if (openRowRef.current === self) openRowRef.current = null;
      if (guardNode.current && guardRef.current) guardNode.current.removeEventListener("click", guardRef.current, true);
    };
  }, [openRowRef]);

  return (
    <View testID={"swipe-" + task.id}>
      <SwipeReveal
        handle={swipeable}
        onDragStart={dragStarted}
        onOpen={() => {
          if (openRowRef.current && openRowRef.current !== swipeable.current) openRowRef.current.close();
          openRowRef.current = swipeable.current;
        }}
        onClose={closeIfOpen}
        action={
          <Pressable
            role="button"
            aria-label={"Delete " + task.title}
            testID={"delete-" + task.id}
            onPress={deleteAndClose}
            style={s.deleteAction}
          >
            <Feather name="trash-2" size={18} color={colors.danger} />
            <Text style={s.deleteLabel}>Delete</Text>
          </Pressable>
        }
      >
        <View
          style={[styles.card, s.row, done && s.rowDone]}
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
            {done ? <Feather name="check" size={16} color={colors.onAccent} /> : null}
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
                <PriorityChip priority={task.priority} />
                <StatusChip status={task.status} />
                {task.deadline ? <Text style={styles.meta}>due {task.deadline}</Text> : null}
              </View>
            </Pressable>
          </Link>
        </View>
      </SwipeReveal>
    </View>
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
  swipe: { borderRadius: radius.card, overflow: "hidden" },
  actionSlot: { position: "absolute", top: 0, bottom: 0, right: 0, width: ACTION_WIDTH },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  rowDone: { opacity: 0.85 },
  checkbox: {
    width: 24, height: 24, borderRadius: radius.checkbox, borderWidth: 2, alignItems: "center", justifyContent: "center",
    borderColor: colors.borderStrong, backgroundColor: "transparent",
  },
  checkboxDone: { borderColor: colors.accent, backgroundColor: colors.accent },
  body: { flex: 1, gap: 6 },
  title: { fontSize: 16, fontWeight: "600", color: colors.text },
  titleDone: { color: colors.muted, textDecorationLine: "line-through" },
  meta: { flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" },
  deleteAction: {
    flex: 1, borderRadius: radius.card, backgroundColor: colors.dangerSurface,
    borderWidth: 1, borderColor: colors.dangerBorderAction,
    alignItems: "center", justifyContent: "center", gap: 4,
  },
  deleteLabel: { color: colors.danger, fontWeight: "700", fontSize: 12 },
  header: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10, paddingHorizontal: 4, marginTop: 8 },
  headerChevron: { color: colors.muted, fontSize: 14, width: 14 },
  headerText: { color: colors.muted, fontWeight: "600", fontSize: 13, letterSpacing: 0.2 },
});
