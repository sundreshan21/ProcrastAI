export interface Task {
  id: string;
  title: string;
  deadline: string; // ISO date string
  estimatedEffort: string; // e.g. "2 hours"
  priority: "high" | "medium" | "low";
  reasoning: string; // why the AI assigned this priority/slot
  status: "pending" | "in-progress" | "done" | "missed";
  createdAt: string;
  commitment?: { stakes: string; createdAt: string }; // optional accountability contract
  flexible?: boolean;
  calendarEventId?: string;
}

export interface DayPlan {
  date: string; // ISO date string (YYYY-MM-DD)
  tasks: Task[];
  aiSummary: string; // short note on the day's strategy
  changeNotice?: string; // optional notice shown when a replan changes this day
}
