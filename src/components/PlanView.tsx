"use client";

import { useState } from "react";
import { DayPlan, Task } from "@/types/task";
import { syncTaskToCalendar } from "@/lib/calendar";

interface PlanViewProps {
  plan: DayPlan[];
  onStatusChange?: (taskId: string, newStatus: string) => void;
  onCommitmentAdd?: (taskId: string, stakes: string) => void;
  replanningTaskId?: string | null;
  accessToken?: string | null;
  onCalendarSync?: (taskId: string, calendarEventId: string) => void;
  onReauthRequired?: () => void;
}

export const priorityConfig = {
  high: {
    color: "text-red-600",
    bg: "bg-red-50",
    border: "border-red-200",
    dot: "bg-red-500",
    glow: "shadow-[0_0_6px_rgba(239,68,68,0.3)]",
    label: "High",
  },
  medium: {
    color: "text-[#9A7B00]",
    bg: "bg-[#C9A100]/[0.08]",
    border: "border-[#C9A100]/25",
    dot: "bg-[#C9A100]",
    glow: "shadow-[0_0_6px_rgba(201,161,0,0.3)]",
    label: "Medium",
  },
  low: {
    color: "text-emerald-600",
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    dot: "bg-emerald-400",
    glow: "",
    label: "Low",
  },
};

export const statusConfig = {
  pending: {
    icon: "○",
    label: "Pending",
    cardClass: "",
    dotClass: "",
    titleClass: "",
  },
  "in-progress": {
    icon: "▶",
    label: "In Progress",
    cardClass: "border-[#C9A100]/25 bg-[#C9A100]/[0.03]",
    dotClass: "animate-status-pulse",
    titleClass: "",
  },
  done: {
    icon: "✓",
    label: "Done",
    cardClass: "opacity-60",
    dotClass: "",
    titleClass: "line-through text-black/30",
  },
  missed: {
    icon: "✗",
    label: "Missed",
    cardClass: "border-red-200 bg-red-50/50",
    dotClass: "",
    titleClass: "line-through text-red-400",
  },
};

function formatDate(dateStr: string): string {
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
}

function getRelativeDay(dateStr: string): string {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(dateStr + "T00:00:00");
    target.setHours(0, 0, 0, 0);
    const diffDays = Math.round(
      (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    );

    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Tomorrow";
    if (diffDays === -1) return "Yesterday";
    if (diffDays > 0 && diffDays <= 7) return `In ${diffDays} days`;
    return "";
  } catch {
    return "";
  }
}

export function StatusControls({
  task,
  onStatusChange,
}: {
  task: Task;
  onStatusChange?: (taskId: string, newStatus: string) => void;
}) {
  if (!onStatusChange) return null;

  const statuses: { value: string; icon: string; label: string; activeClass: string }[] = [
    { value: "in-progress", icon: "▶", label: "In Progress", activeClass: "bg-[#C9A100]/15 text-[#9A7B00] border-[#C9A100]/30" },
    { value: "done", icon: "✓", label: "Done", activeClass: "bg-emerald-100 text-emerald-600 border-emerald-300" },
    { value: "missed", icon: "✗", label: "Missed", activeClass: "bg-red-100 text-red-600 border-red-300" },
  ];

  return (
    <div className="flex items-center gap-1 sm:opacity-0 sm:group-hover/task:opacity-100 transition-opacity duration-200">
      {statuses.map((s) => {
        const isActive = task.status === s.value;
        return (
          <button
            key={s.value}
            onClick={() => onStatusChange(task.id, s.value)}
            disabled={isActive}
            title={s.label}
            className={`
              flex items-center justify-center w-7 h-7 rounded-lg border text-xs font-bold
              transition-all duration-200 
              ${isActive
                ? `${s.activeClass} cursor-default`
                : "border-black/[0.08] text-black/25 hover:text-black/60 hover:border-black/[0.15] hover:bg-black/[0.03] cursor-pointer"
              }
            `}
          >
            {s.icon}
          </button>
        );
      })}
    </div>
  );
}

export function TaskCard({
  task,
  index,
  onStatusChange,
  onCommitmentAdd,
  isReplanning,
  accessToken,
  onCalendarSync,
  onReauthRequired,
}: {
  task: Task;
  index: number;
  onStatusChange?: (taskId: string, newStatus: string) => void;
  onCommitmentAdd?: (taskId: string, stakes: string) => void;
  isReplanning: boolean;
  accessToken?: string | null;
  onCalendarSync?: (taskId: string, calendarEventId: string) => void;
  onReauthRequired?: () => void;
}) {
  const [showCommitmentInput, setShowCommitmentInput] = useState(false);
  const [stakesInput, setStakesInput] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const config = priorityConfig[task.priority] || priorityConfig.medium;
  const status = statusConfig[task.status] || statusConfig.pending;

  const handleCalendarSyncClick = async () => {
    setSyncError(null);
    const activeToken = accessToken || (typeof window !== "undefined" ? sessionStorage.getItem("google_access_token") : null);

    if (!activeToken) {
      setSyncError("Please sign in again to enable Calendar sync");
      return;
    }

    setSyncing(true);
    try {
      const eventId = await syncTaskToCalendar(activeToken, task);
      if (onCalendarSync) {
        onCalendarSync(task.id, eventId);
      }
    } catch (err) {
      console.error("Failed to sync to calendar:", err);
      const errMsg = err instanceof Error ? err.message : "";
      if (errMsg === "UNAUTHORIZED") {
        if (typeof window !== "undefined") {
          sessionStorage.removeItem("google_access_token");
        }
        if (onReauthRequired) {
          onReauthRequired();
        }
        setSyncError("Please sign in again to enable Calendar sync");
      } else {
        setSyncError("Failed to sync: " + (errMsg || "unknown error"));
      }
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div
      className={`group/task relative rounded-xl border border-black/[0.06] bg-white hover:bg-black/[0.01] hover:border-black/[0.10] hover:shadow-sm transition-all duration-300 p-4 opacity-0 animate-fade-in-up ${status.cardClass}`}
      style={{ animationDelay: `${index * 80}ms`, animationFillMode: "forwards" }}
    >
      {/* Shimmer overlay when replanning */}
      {isReplanning && (
        <div className="absolute inset-0 rounded-xl animate-shimmer pointer-events-none z-10" />
      )}

      <div className="flex items-start justify-between gap-3">
        {/* Left content */}
        <div className="flex-1 min-w-0 space-y-2.5 overflow-hidden">
          {/* Title row */}
          <div className="flex items-center gap-2.5">
            {/* Status indicator */}
            {task.status === "done" ? (
              <div className="w-5 h-5 rounded-full shrink-0 bg-emerald-100 border border-emerald-300 flex items-center justify-center">
                <span className="text-emerald-600 text-[10px] font-bold">✓</span>
              </div>
            ) : task.status === "missed" ? (
              <div className="w-5 h-5 rounded-full shrink-0 bg-red-100 border border-red-300 flex items-center justify-center">
                <span className="text-red-600 text-[10px] font-bold">✗</span>
              </div>
            ) : task.status === "in-progress" ? (
              <div className={`w-5 h-5 rounded-full shrink-0 bg-[#C9A100]/15 border border-[#C9A100]/30 flex items-center justify-center ${status.dotClass}`}>
                <span className="text-[#9A7B00] text-[10px] font-bold">▶</span>
              </div>
            ) : (
              <div
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${config.dot} ${config.glow}`}
              />
            )}
            <h4 className={`text-sm font-medium leading-tight ${status.titleClass || "text-[#111111]"}`} style={{ wordBreak: 'break-word' }}>
              {task.title}
            </h4>
          </div>

          {/* Meta pills */}
          <div className="flex flex-wrap items-center gap-2 pl-4">
            {/* Priority */}
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider ${config.bg} ${config.color} ${config.border} border`}
            >
              {config.label}
            </span>

            {/* Status badge */}
            {task.status !== "pending" && (
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider border ${
                  task.status === "done"
                    ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                    : task.status === "missed"
                    ? "bg-red-50 text-red-600 border-red-200"
                    : "bg-[#C9A100]/[0.08] text-[#9A7B00] border-[#C9A100]/25"
                }`}
              >
                {status.label}
              </span>
            )}

            {/* Flexible badge */}
            {task.flexible && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-purple-50 text-purple-600 border border-purple-200">
                <span>✦</span> Flexible
              </span>
            )}

            {/* Effort */}
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium text-black/40 bg-black/[0.02] border border-black/[0.06]">
              <svg
                className="w-3 h-3"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              {task.estimatedEffort}
            </span>

            {/* Deadline */}
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium text-black/40 bg-black/[0.02] border border-black/[0.06]">
              <svg
                className="w-3 h-3"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
                />
              </svg>
              Due {task.deadline}
            </span>

            {/* Google Calendar sync pill */}
            {task.calendarEventId ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold text-emerald-600 bg-emerald-50 border border-emerald-200">
                <svg className="w-2.5 h-2.5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
                Synced
              </span>
            ) : (
              <button
                type="button"
                onClick={handleCalendarSyncClick}
                disabled={syncing}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold text-[#9A7B00] bg-[#C9A100]/10 border border-[#C9A100]/25 hover:bg-[#C9A100]/20 transition-all cursor-pointer disabled:opacity-50"
              >
                {syncing ? (
                  <svg className="w-2.5 h-2.5 animate-spin text-[#9A7B00]" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                ) : (
                  <svg className="w-2.5 h-2.5 text-[#9A7B00]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                )}
                Add to Calendar
              </button>
            )}
          </div>

          {/* Sync error display */}
          {syncError && (
            <div className="text-[10px] font-semibold text-red-600 flex items-center gap-2 pl-4 pt-1 animate-fade-in">
              <span>⚠️ {syncError}</span>
              {syncError.includes("sign in again") && onReauthRequired && (
                <button
                  type="button"
                  onClick={() => {
                    setSyncError(null);
                    onReauthRequired();
                  }}
                  className="px-2 py-0.5 rounded-md bg-red-100 text-red-700 hover:bg-red-200 transition-colors font-bold uppercase text-[9px] cursor-pointer"
                >
                  Sign In
                </button>
              )}
            </div>
          )}

          {/* Reasoning */}
          {task.reasoning && (
            <p className="pl-4 text-xs text-black/30 italic leading-relaxed">
              {task.reasoning}
            </p>
          )}

          {/* Commitment display */}
          {task.commitment && (
            <div className="pl-4 flex items-start gap-1.5 mt-1">
              <span className="text-[10px] mt-px">⚡</span>
              <p className="text-[11px] text-[#9A7B00] leading-relaxed font-medium">
                Stakes: {task.commitment.stakes}
              </p>
            </div>
          )}

          {/* Add commitment link / inline input */}
          {!task.commitment && task.status !== "done" && task.status !== "missed" && onCommitmentAdd && (
            <div className="pl-4 mt-1">
              {showCommitmentInput ? (
                <div className="flex items-center gap-2 animate-fade-in-up" style={{ animationDuration: '0.3s' }}>
                  <input
                    type="text"
                    value={stakesInput}
                    onChange={(e) => setStakesInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && stakesInput.trim()) {
                        onCommitmentAdd(task.id, stakesInput.trim());
                        setShowCommitmentInput(false);
                        setStakesInput("");
                      }
                      if (e.key === "Escape") {
                        setShowCommitmentInput(false);
                        setStakesInput("");
                      }
                    }}
                    placeholder="What happens if you miss this?"
                    autoFocus
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-black/[0.08] bg-[#FAFAFA] text-[11px] text-[#111111] placeholder:text-black/25 focus:outline-none focus:border-[#C9A100]/40 transition-colors"
                  />
                  <button
                    onClick={() => {
                      if (stakesInput.trim()) {
                        onCommitmentAdd(task.id, stakesInput.trim());
                        setShowCommitmentInput(false);
                        setStakesInput("");
                      }
                    }}
                    disabled={!stakesInput.trim()}
                    className="px-2.5 py-1.5 rounded-lg text-[10px] font-semibold uppercase tracking-wider bg-[#C9A100]/10 text-[#9A7B00] border border-[#C9A100]/25 hover:bg-[#C9A100]/20 transition-colors disabled:opacity-30"
                  >
                    Set
                  </button>
                  <button
                    onClick={() => { setShowCommitmentInput(false); setStakesInput(""); }}
                    className="text-black/20 hover:text-black/40 text-xs transition-colors"
                  >
                    ✕
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowCommitmentInput(true)}
                  className="text-[10px] text-black/20 hover:text-[#C9A100] transition-colors font-medium"
                >
                  ⚡ Add a commitment
                </button>
              )}
            </div>
          )}
        </div>

        {/* Status controls (right side) */}
        <StatusControls task={task} onStatusChange={onStatusChange} />
      </div>
    </div>
  );
}

function ChangeNoticeBanner({
  notice,
  onDismiss,
}: {
  notice: string;
  onDismiss: () => void;
}) {
  return (
    <div className="animate-slide-in-down flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[#C9A100]/[0.06] border border-[#C9A100]/20 mb-3">
      <span className="text-[#C9A100] text-sm mt-0.5 shrink-0">⚡</span>
      <p className="flex-1 text-xs text-[#9A7B00] leading-relaxed font-medium">
        {notice}
      </p>
      <button
        onClick={onDismiss}
        className="text-[#C9A100]/40 hover:text-[#C9A100]/70 transition-colors text-sm leading-none shrink-0 mt-0.5"
        aria-label="Dismiss notice"
      >
        ✕
      </button>
    </div>
  );
}

export default function PlanView({
  plan,
  onStatusChange,
  onCommitmentAdd,
  replanningTaskId,
  accessToken,
  onCalendarSync,
  onReauthRequired,
}: PlanViewProps) {
  if (!plan || plan.length === 0) return null;

  const totalTasks = plan.reduce((sum, day) => sum + day.tasks.length, 0);

  return (
    <div className="w-full max-w-2xl mx-auto space-y-6">
      {/* Plan header */}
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
                d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15a2.25 2.25 0 012.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z"
              />
            </svg>
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#111111]">
              Your AI Plan
            </h2>
            <p className="text-xs text-black/40">
              {totalTasks} tasks across {plan.length} days
            </p>
          </div>
        </div>
      </div>

      {/* Day cards */}
      {plan.map((day, dayIndex) => {
        const relative = getRelativeDay(day.date);

        return (
          <div
            key={day.date}
            className="rounded-2xl border border-black/[0.06] bg-white shadow-sm overflow-hidden opacity-0 animate-fade-in-up"
            style={{
              animationDelay: `${dayIndex * 120}ms`,
              animationFillMode: "forwards",
            }}
          >
            {/* Change notice banner */}
            {day.changeNotice && (
              <ChangeNoticeBanner
                notice={day.changeNotice}
                onDismiss={() => {
                  // Dismissed via parent state — for now just hide with CSS
                  const el = document.getElementById(`notice-${day.date}`);
                  if (el) el.style.display = "none";
                }}
              />
            )}

            {/* Day header */}
            <div className="px-4 sm:px-5 py-4 border-b border-black/[0.04] bg-[#FAFAFA]/60">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-white border border-black/[0.06] shadow-sm">
                    <span className="text-xs font-bold text-[#111111]">
                      {new Date(day.date + "T00:00:00").getDate()}
                    </span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-[#111111]">
                        {formatDate(day.date)}
                      </h3>
                      {relative && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wider text-[#9A7B00] bg-[#C9A100]/[0.08] border border-[#C9A100]/15">
                          {relative}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-black/30 mt-0.5">
                      {day.tasks.length} task{day.tasks.length !== 1 ? "s" : ""}
                    </p>
                  </div>
                </div>
              </div>

              {/* AI Summary */}
              {day.aiSummary && (
                <div className="mt-3 flex items-start gap-2 px-3 py-2.5 rounded-lg bg-white border border-black/[0.05]">
                  <span className="text-xs shrink-0 mt-px">✦</span>
                  <p className="text-[11px] text-black/40 leading-relaxed">
                    {day.aiSummary}
                  </p>
                </div>
              )}
            </div>

            {/* Tasks list */}
            <div className="p-4 space-y-3">
              {day.tasks.map((task, taskIndex) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  index={taskIndex}
                  onStatusChange={onStatusChange}
                  onCommitmentAdd={onCommitmentAdd}
                  isReplanning={replanningTaskId === task.id}
                  accessToken={accessToken}
                  onCalendarSync={onCalendarSync}
                  onReauthRequired={onReauthRequired}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
