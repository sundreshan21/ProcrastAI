import { DayPlan } from "@/types/task";

export interface PlanStats {
  totalTasks: number;
  completed: number;
  missed: number;
  pending: number;
  inProgress: number;
  completionRate: number;
  currentStreak: number;
}

/**
 * Computes aggregate stats across the entire plan.
 */
export function computeStats(plan: DayPlan[]): PlanStats {
  let totalTasks = 0;
  let completed = 0;
  let missed = 0;
  let pending = 0;
  let inProgress = 0;

  for (const day of plan) {
    for (const task of day.tasks) {
      totalTasks++;
      switch (task.status) {
        case "done":
          completed++;
          break;
        case "missed":
          missed++;
          break;
        case "in-progress":
          inProgress++;
          break;
        default:
          pending++;
      }
    }
  }

  // Completion rate: completed / (completed + missed), 0 if neither
  const resolved = completed + missed;
  const completionRate = resolved > 0 ? Math.round((completed / resolved) * 100) : 0;

  // Current streak: count consecutive days (most recent first)
  // where no task has status "missed". Skip days with no tasks.
  // Sort days by date descending to walk backwards from most recent.
  const sortedDays = [...plan]
    .filter((day) => day.tasks.length > 0)
    .sort((a, b) => b.date.localeCompare(a.date));

  let currentStreak = 0;
  for (const day of sortedDays) {
    const hasMissed = day.tasks.some((t) => t.status === "missed");
    if (hasMissed) break;
    // Only count days that have at least one resolved task toward the streak
    const hasResolved = day.tasks.some(
      (t) => t.status === "done" || t.status === "in-progress"
    );
    if (hasResolved) {
      currentStreak++;
    }
  }

  return {
    totalTasks,
    completed,
    missed,
    pending,
    inProgress,
    completionRate,
    currentStreak,
  };
}
