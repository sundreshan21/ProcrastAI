import { Task } from "@/types/task";

interface Nudge {
  message: string;
  urgency: "calm" | "warning" | "urgent";
}

/**
 * Generates a context-aware nudge for a task based on how close its deadline is.
 * Returns null if the task is done, missed (already handled), or has plenty of time.
 */
export function getNudgeForTask(
  task: Task,
  currentDate: string
): Nudge | null {
  // No nudges for completed or already-missed tasks
  if (task.status === "done" || task.status === "missed") {
    return null;
  }

  const now = new Date(currentDate);
  const deadline = new Date(task.deadline + "T23:59:59");
  const hoursRemaining = (deadline.getTime() - now.getTime()) / (1000 * 60 * 60);
  const daysRemaining = hoursRemaining / 24;

  const title = task.title;
  const isHighPriority = task.priority === "high";

  // --- OVERDUE ---
  if (hoursRemaining < 0) {
    const hoursOverdue = Math.abs(hoursRemaining);
    if (hoursOverdue < 24) {
      return {
        message: `"${title}" was due today and it's still not done. Drop everything else and handle this now.`,
        urgency: "urgent",
      };
    }
    return {
      message: `"${title}" is overdue by ${Math.floor(hoursOverdue / 24)} day${Math.floor(hoursOverdue / 24) > 1 ? "s" : ""}. This needs your immediate attention — no more putting it off.`,
      urgency: "urgent",
    };
  }

  // --- VERY CLOSE (less than 3 hours) ---
  if (hoursRemaining < 3) {
    return {
      message: `"${title}" is due in less than ${Math.max(1, Math.ceil(hoursRemaining))} hour${Math.ceil(hoursRemaining) === 1 ? "" : "s"}. Stop scrolling — do this right now.`,
      urgency: "urgent",
    };
  }

  // --- CLOSE (less than 12 hours) ---
  if (hoursRemaining < 12) {
    return {
      message: `"${title}" is due in ${Math.ceil(hoursRemaining)} hours. You should be working on this now, not later.`,
      urgency: "urgent",
    };
  }

  // --- LESS THAN 1 DAY ---
  if (daysRemaining < 1) {
    return {
      message: `"${title}" is due tomorrow. Make sure it's the first thing you tackle${task.status === "in-progress" ? " — you've started, now finish it" : ""}.`,
      urgency: "warning",
    };
  }

  // --- 1-2 DAYS ---
  if (daysRemaining < 2) {
    if (isHighPriority) {
      return {
        message: `"${title}" is high priority and due in ${Math.ceil(daysRemaining)} day${Math.ceil(daysRemaining) === 1 ? "" : "s"}. Don't leave this until the last minute.`,
        urgency: "warning",
      };
    }
    return {
      message: `Heads up — "${title}" is due in about ${Math.ceil(daysRemaining)} day. Good time to get it started if you haven't already.`,
      urgency: "calm",
    };
  }

  // --- 2-4 DAYS (only nudge high-priority) ---
  if (daysRemaining < 4 && isHighPriority) {
    return {
      message: `"${title}" is a high-priority item due in ${Math.ceil(daysRemaining)} days. Keep it on your radar — don't let it sneak up on you.`,
      urgency: "calm",
    };
  }

  // --- PLENTY OF TIME: no nudge ---
  return null;
}

/** Urgency priority for sorting (higher = more urgent) */
const URGENCY_WEIGHT: Record<Nudge["urgency"], number> = {
  calm: 1,
  warning: 2,
  urgent: 3,
};

/**
 * Given a list of tasks, returns the single most urgent nudge,
 * or null if no tasks need nudging.
 */
export function getMostUrgentNudge(
  tasks: Task[],
  currentDate: string
): (Nudge & { taskId: string }) | null {
  let best: (Nudge & { taskId: string }) | null = null;

  for (const task of tasks) {
    const nudge = getNudgeForTask(task, currentDate);
    if (!nudge) continue;

    if (
      !best ||
      URGENCY_WEIGHT[nudge.urgency] > URGENCY_WEIGHT[best.urgency]
    ) {
      best = { ...nudge, taskId: task.id };
    }
  }

  return best;
}
