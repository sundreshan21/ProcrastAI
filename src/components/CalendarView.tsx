"use client";

import { useState, useMemo } from "react";
import { DayPlan, Task } from "@/types/task";
import { TaskCard, priorityConfig } from "@/components/PlanView";

interface CalendarViewProps {
  plan: DayPlan[];
  onStatusChange?: (taskId: string, newStatus: string) => void;
  onCommitmentAdd?: (taskId: string, stakes: string) => void;
  replanningTaskId?: string | null;
  onTaskAdd: (date: string, task: { title: string; priority: "high" | "medium" | "low"; estimatedEffort: string }) => void;
  accessToken?: string | null;
  onCalendarSync?: (taskId: string, calendarEventId: string) => void;
  onReauthRequired?: () => void;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function CalendarView({
  plan,
  onStatusChange,
  onCommitmentAdd,
  replanningTaskId,
  onTaskAdd,
  accessToken,
  onCalendarSync,
  onReauthRequired,
}: CalendarViewProps) {
  // Navigation state
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [isAddingTask, setIsAddingTask] = useState(false);

  // Form State for manual add
  const [newTitle, setNewTitle] = useState("");
  const [newPriority, setNewPriority] = useState<"high" | "medium" | "low">("medium");
  const [newEffort, setNewEffort] = useState("1 hour");

  // Create a map of dates to DayPlan for quick O(1) lookup
  const planMap = useMemo(() => {
    const map = new Map<string, DayPlan>();
    plan.forEach((dp) => {
      map.set(dp.date, dp);
    });
    return map;
  }, [plan]);

  // Today's date string in YYYY-MM-DD format (local time)
  const todayStr = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }, []);

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  // Calendar calculations
  const monthName = currentMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const cells = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const startDayOfWeek = firstDay.getDay(); // 0 is Sunday
    const totalDays = new Date(year, month + 1, 0).getDate();
    const prevMonthLastDate = new Date(year, month, 0).getDate();

    const gridCells: { dateStr: string; dayNum: number; isCurrentMonth: boolean }[] = [];

    // Prev month padding
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const d = prevMonthLastDate - i;
      const pm = month === 0 ? 11 : month - 1;
      const py = month === 0 ? year - 1 : year;
      const dateStr = `${py}-${String(pm + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      gridCells.push({ dateStr, dayNum: d, isCurrentMonth: false });
    }

    // Current month days
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      gridCells.push({ dateStr, dayNum: d, isCurrentMonth: true });
    }

    // Next month padding to make full 7-column rows
    const totalCells = gridCells.length;
    const nextMonthPadding = (7 - (totalCells % 7)) % 7;
    for (let d = 1; d <= nextMonthPadding; d++) {
      const nm = month === 11 ? 0 : month + 1;
      const ny = month === 11 ? year + 1 : year;
      const dateStr = `${ny}-${String(nm + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      gridCells.push({ dateStr, dayNum: d, isCurrentMonth: false });
    }

    return gridCells;
  }, [year, month]);

  // Navigate months
  const handlePrevMonth = () => {
    setCurrentMonth(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(new Date(year, month + 1, 1));
  };

  // Find priority info for a day
  const getDayPriority = (dateStr: string) => {
    const dayPlan = planMap.get(dateStr);
    if (!dayPlan || dayPlan.tasks.length === 0) return null;

    let highest: "high" | "medium" | "low" = "low";
    for (const t of dayPlan.tasks) {
      if (t.priority === "high") {
        highest = "high";
        break; // high is absolute highest
      } else if (t.priority === "medium") {
        highest = "medium";
      }
    }
    return highest;
  };

  const handleDayClick = (dateStr: string) => {
    setSelectedDate(dateStr);
    setIsAddingTask(false);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDate || !newTitle.trim()) return;

    onTaskAdd(selectedDate, {
      title: newTitle.trim(),
      priority: newPriority,
      estimatedEffort: newEffort.trim() || "1 hour",
    });

    // Reset Form
    setNewTitle("");
    setNewPriority("medium");
    setNewEffort("1 hour");
    setIsAddingTask(false);
  };

  // Get active day plan
  const selectedDayPlan = selectedDate ? planMap.get(selectedDate) : null;
  const selectedDayTasks = selectedDayPlan ? selectedDayPlan.tasks : [];

  const formatModalDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr + "T00:00:00");
      return date.toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-6">
      {/* Calendar Header / Nav */}
      <div className="flex items-center justify-between px-1 opacity-0 animate-fade-in-up">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-[#C9A100]/[0.06] border border-[#C9A100]/[0.12]">
            <svg
              className="w-5 h-5 text-[#C9A100]"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
              />
            </svg>
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#111111]">
              Calendar View
            </h2>
            <p className="text-xs text-black/40">
              Month-at-a-glance dashboard
            </p>
          </div>
        </div>

        {/* Month selector controls */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={handlePrevMonth}
            className="p-1.5 rounded-lg border border-black/[0.08] bg-white hover:bg-black/[0.03] text-black/50 hover:text-black/80 transition-colors"
            title="Previous Month"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <span className="text-sm font-semibold text-[#111111] min-w-[120px] text-center">
            {monthName}
          </span>
          <button
            onClick={handleNextMonth}
            className="p-1.5 rounded-lg border border-black/[0.08] bg-white hover:bg-black/[0.03] text-black/50 hover:text-black/80 transition-colors"
            title="Next Month"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>

      {/* Grid container */}
      <div className="rounded-2xl border border-black/[0.06] bg-white shadow-sm overflow-hidden p-4 space-y-3 opacity-0 animate-fade-in-up">
        {/* Weekday labels */}
        <div className="grid grid-cols-7 text-center border-b border-black/[0.04] pb-2">
          {WEEKDAYS.map((day) => (
            <span key={day} className="text-xs font-semibold text-black/30 tracking-wider">
              {day}
            </span>
          ))}
        </div>

        {/* Day cells */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {cells.map(({ dateStr, dayNum, isCurrentMonth }) => {
            const isToday = dateStr === todayStr;
            const highestPriority = getDayPriority(dateStr);
            const planForDay = planMap.get(dateStr);
            const taskCount = planForDay?.tasks.length || 0;

            let priorityColorDot = "";
            let glowShadow = "";
            if (highestPriority) {
              priorityColorDot = priorityConfig[highestPriority].dot;
              glowShadow = priorityConfig[highestPriority].glow;
            }

            return (
              <button
                key={dateStr}
                onClick={() => handleDayClick(dateStr)}
                className={`
                  relative flex flex-col items-center justify-between py-2.5 sm:py-3.5 aspect-square rounded-xl border transition-all duration-200 cursor-pointer group/cell
                  ${isCurrentMonth ? "bg-white" : "bg-black/[0.01] opacity-40"}
                  ${
                    isToday
                      ? "border-[#C9A100] bg-[#C9A100]/[0.04] shadow-[0_0_8px_rgba(201,161,0,0.15)]"
                      : "border-black/[0.04] hover:border-black/[0.12] hover:bg-black/[0.01]"
                  }
                `}
                style={{ minHeight: "48px" }}
              >
                {/* Day number */}
                <span
                  className={`
                    text-xs sm:text-sm font-semibold tracking-tight
                    ${isToday ? "text-[#9A7B00]" : "text-black/70 group-hover/cell:text-black"}
                  `}
                >
                  {dayNum}
                </span>

                {/* Indicators section */}
                <div className="flex flex-col items-center gap-1 min-h-[14px]">
                  {taskCount > 0 && (
                    <div className="flex items-center gap-1.5">
                      {/* Priority Dot */}
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${priorityColorDot} ${glowShadow}`}
                      />
                      {/* Task Count Badge on desktop */}
                      <span className="hidden sm:inline text-[9px] text-black/35 font-medium">
                        {taskCount}
                      </span>
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Day Details Modal */}
      {selectedDate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm animate-fade-in">
          <div
            className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-black/[0.08] overflow-hidden flex flex-col max-h-[85vh] animate-scale-in"
            role="dialog"
            aria-modal="true"
          >
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-black/[0.05] bg-[#FAFAFA] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#111111]">
                  {formatModalDate(selectedDate)}
                </h3>
                <p className="text-[11px] text-black/40 mt-0.5">
                  {selectedDayTasks.length} task{selectedDayTasks.length !== 1 ? "s" : ""} planned
                </p>
              </div>
              <button
                onClick={() => setSelectedDate(null)}
                className="w-7 h-7 rounded-lg border border-black/[0.08] bg-white flex items-center justify-center text-black/40 hover:text-black/70 hover:bg-black/[0.02] transition-all cursor-pointer font-bold text-xs"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* AI Summary */}
              {selectedDayPlan?.aiSummary && (
                <div className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl bg-[#C9A100]/[0.03] border border-[#C9A100]/15">
                  <span className="text-xs shrink-0 mt-px text-[#C9A100]">✦</span>
                  <p className="text-[11px] text-[#9A7B00] leading-relaxed font-medium">
                    {selectedDayPlan.aiSummary}
                  </p>
                </div>
              )}

              {/* Tasks List */}
              <div className="space-y-3">
                {selectedDayTasks.length > 0 ? (
                  selectedDayTasks.map((task, idx) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      index={idx}
                      onStatusChange={onStatusChange}
                      onCommitmentAdd={onCommitmentAdd}
                      isReplanning={replanningTaskId === task.id}
                      accessToken={accessToken}
                      onCalendarSync={onCalendarSync}
                      onReauthRequired={onReauthRequired}
                    />
                  ))
                ) : (
                  <div className="py-8 text-center space-y-2">
                    <p className="text-xs font-semibold text-black/40">No tasks on this day</p>
                    <p className="text-[11px] text-black/25 max-w-xs mx-auto">
                      Add a manual task below to schedule work for this specific day.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer / Add Task Section */}
            <div className="border-t border-black/[0.05] bg-[#FAFAFA] p-4">
              {!isAddingTask ? (
                <button
                  onClick={() => setIsAddingTask(true)}
                  className="w-full py-2.5 rounded-xl border border-dashed border-[#C9A100]/30 hover:border-[#C9A100]/60 bg-[#C9A100]/[0.02] hover:bg-[#C9A100]/[0.05] text-[#9A7B00] text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span className="text-sm font-bold leading-none">+</span> Add New Task
                </button>
              ) : (
                <form onSubmit={handleFormSubmit} className="space-y-3.5 animate-fade-in-up" style={{ animationDuration: "0.25s" }}>
                  <h4 className="text-xs font-bold text-black/60">New Manual Task</h4>
                  
                  {/* Task Title */}
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Task title..."
                    required
                    className="w-full px-3 py-2 rounded-xl border border-black/[0.08] bg-white text-xs text-[#111111] placeholder:text-black/30 focus:outline-none focus:border-[#C9A100]/40 transition-colors"
                  />

                  <div className="grid grid-cols-2 gap-3">
                    {/* Priority Selector */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-black/40 uppercase tracking-wider">Priority</label>
                      <div className="flex rounded-lg border border-black/[0.08] bg-white p-0.5 overflow-hidden">
                        {(["low", "medium", "high"] as const).map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setNewPriority(p)}
                            className={`
                              flex-1 py-1 rounded-md text-[10px] font-bold capitalize transition-all cursor-pointer
                              ${
                                newPriority === p
                                  ? p === "high"
                                    ? "bg-red-50 text-red-600 border border-red-200"
                                    : p === "medium"
                                    ? "bg-[#C9A100]/10 text-[#9A7B00] border border-[#C9A100]/20"
                                    : "bg-emerald-50 text-emerald-600 border border-emerald-200"
                                  : "text-black/40 hover:text-black/70 hover:bg-black/[0.02]"
                              }
                            `}
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Effort Input */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-black/40 uppercase tracking-wider">Est. Effort</label>
                      <input
                        type="text"
                        value={newEffort}
                        onChange={(e) => setNewEffort(e.target.value)}
                        placeholder="e.g. 2 hours"
                        required
                        className="w-full px-3 py-1.5 rounded-lg border border-black/[0.08] bg-white text-xs text-[#111111] focus:outline-none focus:border-[#C9A100]/40 transition-colors"
                      />
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsAddingTask(false)}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold text-black/40 hover:text-black/70 hover:bg-black/[0.03] border border-transparent transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-[#C9A100] hover:bg-[#A88600] text-white text-xs font-bold shadow-md shadow-[#C9A100]/15 hover:shadow-[#C9A100]/25 transition-all cursor-pointer"
                    >
                      Add Task
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
