import { Task } from "@/types/task";

/**
 * Parses estimated effort text (e.g. "2 hours", "30 mins") into duration in minutes.
 * Defaults to 60 minutes if not parseable.
 */
export function parseEffortToMinutes(effort: string): number {
  const clean = effort.toLowerCase().trim();
  
  // Match hours, e.g. "2 hours", "1.5 h", "3h"
  const hoursMatch = clean.match(/([\d.]+)\s*(hour|hr|h)/);
  if (hoursMatch) {
    return Math.round(parseFloat(hoursMatch[1]) * 60);
  }
  
  // Match minutes, e.g. "30 minutes", "45 mins", "15m"
  const minsMatch = clean.match(/([\d.]+)\s*(minute|min|m)/);
  if (minsMatch) {
    return Math.round(parseFloat(minsMatch[1]));
  }
  
  // Fallback direct number (assume hours if no unit)
  const directNum = parseFloat(clean);
  if (!isNaN(directNum)) {
    return Math.round(directNum * 60);
  }
  
  return 60; // default 1 hour
}

/**
 * Syncs a task to the user's primary Google Calendar.
 * Returns the created event ID.
 */
export async function syncTaskToCalendar(
  accessToken: string,
  task: Task
): Promise<string> {
  // Support developer mock testing
  if (accessToken === "mock-access-token-123") {
    console.log("Mock syncing task to Google Calendar:", task.title);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return "mock-event-" + Math.random().toString(36).substring(2, 9);
  }

  let startIso: string;
  let endIso: string;

  try {
    let endDate: Date;
    // Check if the deadline contains a time part (ISO string)
    if (task.deadline.includes("T")) {
      endDate = new Date(task.deadline);
    } else {
      // Treat as standard YYYY-MM-DD and set end time to 5:00 PM local
      endDate = new Date(task.deadline + "T17:00:00");
    }

    const durationMinutes = parseEffortToMinutes(task.estimatedEffort || "1 hour");
    const startDate = new Date(endDate.getTime() - durationMinutes * 60 * 1000);

    startIso = startDate.toISOString();
    endIso = endDate.toISOString();
  } catch (error) {
    console.error("Failed to parse task timing, falling back to current time:", error);
    const now = new Date();
    startIso = now.toISOString();
    endIso = new Date(now.getTime() + 60 * 60 * 1000).toISOString();
  }

  const response = await fetch(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        summary: task.title,
        description: task.reasoning || "Synced from ProcrastAI",
        start: {
          dateTime: startIso,
        },
        end: {
          dateTime: endIso,
        },
      }),
    }
  );

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("UNAUTHORIZED");
    }
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error?.message || "Failed to create Google Calendar event");
  }

  const data = await response.json();
  return data.id;
}
