"use client";

import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { DayPlan, Task } from "@/types/task";
import { useAuth, signOutUser, signInWithGoogle } from "@/lib/auth";
import { savePlan, loadPlan } from "@/lib/firestore";
import TaskInput from "@/components/TaskInput";
import PlanView from "@/components/PlanView";
import CalendarView from "@/components/CalendarView";
import NudgeBanner from "@/components/NudgeBanner";
import StatsPanel from "@/components/StatsPanel";

export default function DashboardPage() {
  const { user, accessToken, setAccessToken, loading: authLoading } = useAuth();
  const router = useRouter();

  const [plan, setPlan] = useState<DayPlan[] | null>(null);
  const [planLoading, setPlanLoading] = useState(true);
  const [planLoadError, setPlanLoadError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [replanningTaskId, setReplanningTaskId] = useState<string | null>(null);
  const [replanError, setReplanError] = useState<string | null>(null);
  const [lastReplanAction, setLastReplanAction] = useState<{ taskId: string; status: string } | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Redirect to landing if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/");
    }
  }, [user, authLoading, router]);

  // Load saved plan from Firestore on mount
  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    async function fetchPlan() {
      try {
        const savedPlan = await loadPlan(user!.uid);
        if (!cancelled) {
          setPlan(savedPlan);
          setPlanLoadError(null);
        }
      } catch (err) {
        console.error("Failed to load plan:", err);
        if (!cancelled) {
          setPlanLoadError("Couldn't load your plan. Check your connection and try again.");
        }
      } finally {
        if (!cancelled) {
          setPlanLoading(false);
        }
      }
    }

    fetchPlan();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Persist plan to Firestore whenever it changes
  const updatePlan = useCallback(
    (newPlan: DayPlan[] | null) => {
      setPlan(newPlan);
      if (user && newPlan) {
        savePlan(user.uid, newPlan).catch((err) =>
          console.error("Failed to save plan:", err)
        );
      }
    },
    [user]
  );

  const handlePlanGenerated = useCallback(
    (newPlan: DayPlan[]) => {
      updatePlan(newPlan);
    },
    [updatePlan]
  );

  const handleCommitmentAdd = useCallback(
    (taskId: string, stakes: string) => {
      if (!plan) return;
      const updatedPlan = plan.map((day) => ({
        ...day,
        tasks: day.tasks.map((task) =>
          task.id === taskId
            ? {
                ...task,
                commitment: {
                  stakes,
                  createdAt: new Date().toISOString(),
                },
              }
            : task
        ),
      }));
      updatePlan(updatedPlan);
    },
    [plan, updatePlan]
  );

  const handleTaskAdd = useCallback(
    (
      date: string,
      newTaskData: {
        title: string;
        priority: "high" | "medium" | "low";
        estimatedEffort: string;
        flexible?: boolean;
      }
    ) => {
      const newTask: Task = {
        id: "task-manual-" + Math.random().toString(36).substring(2, 9),
        title: newTaskData.title,
        deadline: date,
        estimatedEffort: newTaskData.estimatedEffort || "1 hour",
        priority: newTaskData.priority,
        reasoning: "Manually added by user.",
        status: "pending",
        createdAt: new Date().toISOString(),
        flexible: !!newTaskData.flexible,
      };

      // Check if DayPlan for this date already exists
      const dayPlanIndex = plan ? plan.findIndex((day) => day.date === date) : -1;
      let updatedPlan: DayPlan[];

      if (plan && dayPlanIndex > -1) {
        // Append task to existing day plan
        updatedPlan = plan.map((day, idx) => {
          if (idx === dayPlanIndex) {
            return {
              ...day,
              tasks: [...day.tasks, newTask],
            };
          }
          return day;
        });
      } else {
        // Create new DayPlan for this date
        const newDayPlan: DayPlan = {
          date,
          tasks: [newTask],
          aiSummary: "Manual additions for this day.",
        };
        // Sort the plans by date ascending
        updatedPlan = plan
          ? [...plan, newDayPlan].sort((a, b) => a.date.localeCompare(b.date))
          : [newDayPlan];
      }

      updatePlan(updatedPlan);
    },
    [plan, updatePlan]
  );

  const handleCalendarSync = useCallback(
    (taskId: string, calendarEventId: string) => {
      if (!plan) return;

      let taskTitle = "Task";
      for (const day of plan) {
        const found = day.tasks.find((t) => t.id === taskId);
        if (found) {
          taskTitle = found.title;
          break;
        }
      }

      const updatedPlan = plan.map((day) => ({
        ...day,
        tasks: day.tasks.map((task) =>
          task.id === taskId ? { ...task, calendarEventId } : task
        ),
      }));
      updatePlan(updatedPlan);

      setToast({
        message: ` Successfully synced "${taskTitle}" to your Google Calendar!`,
        type: "success",
      });
      setTimeout(() => setToast(null), 4000);
    },
    [plan, updatePlan]
  );

  const handleReauth = useCallback(async () => {
    try {
      console.log("Triggering Google Calendar re-authentication...");
      const result = await signInWithGoogle();
      if (result.accessToken) {
        setAccessToken(result.accessToken);
      }
    } catch (err) {
      console.error("Re-authentication failed:", err);
    }
  }, [setAccessToken]);

  const handleStatusChange = useCallback(
    async (taskId: string, newStatus: string) => {
      if (!plan) return;

      const previousPlan = plan;

      // Optimistically update the task status
      const optimisticPlan = plan.map((day) => ({
        ...day,
        tasks: day.tasks.map((task) =>
          task.id === taskId
            ? { ...task, status: newStatus as any }
            : task
        ),
      }));
      updatePlan(optimisticPlan);
      setReplanningTaskId(taskId);
      setReplanError(null);
      setLastReplanAction({ taskId, status: newStatus });

      try {
        const res = await fetch("/api/replan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            currentPlan: optimisticPlan,
            changedTaskId: taskId,
            newStatus,
          }),
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || "Replanning failed");
        }

        updatePlan(data.plan);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to replan";
        setReplanError(message);
        updatePlan(previousPlan);
        setTimeout(() => setReplanError(null), 5000);
      } finally {
        setReplanningTaskId(null);
      }
    },
    [plan, updatePlan]
  );

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOutUser();
      router.replace("/");
    } catch {
      setSigningOut(false);
    }
  };

  const handleRetryLoadPlan = async () => {
    if (!user) return;
    setPlanLoadError(null);
    setPlanLoading(true);
    try {
      const savedPlan = await loadPlan(user.uid);
      setPlan(savedPlan);
    } catch (err) {
      console.error("Failed to load plan:", err);
      setPlanLoadError("Couldn't load your plan. Check your connection and try again.");
    } finally {
      setPlanLoading(false);
    }
  };

  // Show spinner while auth or plan is loading
  if (authLoading || !user) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#FAFAFA]">
        <svg className="w-6 h-6 animate-spin text-black/20" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen flex flex-col items-center overflow-hidden bg-[#FAFAFA] animate-page-enter">
      {/* Background ambient glow effects */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 -left-32 w-[500px] h-[500px] rounded-full bg-[#C9A100]/[0.04] blur-[120px] animate-pulse-glow" />
        <div className="absolute bottom-1/4 -right-32 w-[400px] h-[400px] rounded-full bg-[#C9A100]/[0.06] blur-[100px] animate-pulse-glow animation-delay-200" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-black/[0.015] blur-[140px] animate-pulse-glow animation-delay-400" />
      </div>

      {/* Subtle grid overlay */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.03]"
        style={{
          backgroundImage: `linear-gradient(rgba(0,0,0,0.06) 1px, transparent 1px),
                            linear-gradient(90deg, rgba(0,0,0,0.06) 1px, transparent 1px)`,
          backgroundSize: "60px 60px",
        }}
      />

      {/* Dashboard header */}
      <header className="relative z-10 w-full border-b border-black/[0.06] bg-white/80 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-[#C9A100] shadow-[0_0_8px_rgba(201,161,0,0.4)]" />
            <h1 className="text-lg font-bold text-[#111111] tracking-tight">
              Procrast<span className="text-[#C9A100]">AI</span>
            </h1>
          </div>

          {/* User info + sign out */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2.5">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "User"}
                  className="w-8 h-8 rounded-full border border-black/[0.08] shadow-sm"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-black/[0.04] border border-black/[0.08] flex items-center justify-center">
                  <span className="text-xs font-semibold text-black/50">
                    {(user.displayName || user.email || "U")[0].toUpperCase()}
                  </span>
                </div>
              )}
              <span className="text-sm text-black/50 hidden sm:block">
                {user.displayName || user.email}
              </span>
            </div>
            <button
              id="sign-out-btn"
              onClick={handleSignOut}
              disabled={signingOut}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-black/40 border border-black/[0.08] bg-white hover:bg-black/[0.03] hover:text-black/60 hover:border-black/[0.12] transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {signingOut ? (
                <span className="flex items-center gap-1.5">
                  <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Signing out…
                </span>
              ) : (
                "Sign out"
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Content area */}
      <div className="relative z-10 flex-1 w-full flex flex-col items-center pt-10 pb-20">
        {/* Plan loading state */}
        {planLoading ? (
          <div className="flex flex-col items-center gap-4 pt-20">
            <svg className="w-6 h-6 animate-spin text-black/15" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <p className="text-sm text-black/30">Loading your plan…</p>
          </div>
        ) : (
          <>
            {/* Plan load error — dismissible banner, doesn't block UI */}
            {planLoadError && (
              <div className="w-full max-w-2xl mx-auto px-4 sm:px-6 pb-4 animate-slide-in-down">
                <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-red-50 border border-red-200">
                  <svg className="w-4 h-4 text-red-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                  </svg>
                  <p className="flex-1 text-xs text-red-600 leading-relaxed">
                    {planLoadError}
                  </p>
                  <button
                    onClick={handleRetryLoadPlan}
                    className="shrink-0 px-3 py-1.5 rounded-lg text-[10px] font-semibold uppercase tracking-wider text-red-600 border border-red-200 hover:bg-red-100 transition-colors"
                  >
                    Retry
                  </button>
                  <button
                    onClick={() => setPlanLoadError(null)}
                    className="text-red-300 hover:text-red-500 transition-colors text-sm leading-none shrink-0"
                    aria-label="Dismiss"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}

            {/* Task Input — always shown but compact if plan exists */}
            <div
              className={`w-full px-4 sm:px-6 ${
                plan ? "pb-4" : "pb-8"
              } opacity-0 animate-fade-in-up`}
              style={{ animationFillMode: "forwards" }}
            >
              <TaskInput
                onPlanGenerated={handlePlanGenerated}
                onManualTaskAdd={handleTaskAdd}
              />
            </div>

            {/* Replan error banner */}
            {replanError && (
              <div className="w-full max-w-2xl mx-auto px-4 sm:px-6 pb-4 animate-slide-in-down">
                <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-red-50 border border-red-200">
                  <svg
                    className="w-4 h-4 text-red-500 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
                    />
                  </svg>
                  <p className="flex-1 text-xs text-red-600 leading-relaxed">
                    {replanError.includes("429") || replanError.includes("quota")
                      ? "The AI is at capacity right now. Try again in a moment."
                      : replanError.includes("503")
                      ? "AI service is temporarily overloaded. Try again shortly."
                      : `Replan failed — ${replanError}`}
                  </p>
                  {lastReplanAction && (
                    <button
                      onClick={() => {
                        setReplanError(null);
                        handleStatusChange(lastReplanAction.taskId, lastReplanAction.status);
                      }}
                      className="shrink-0 px-3 py-1.5 rounded-lg text-[10px] font-semibold uppercase tracking-wider text-red-600 border border-red-200 hover:bg-red-100 transition-colors"
                    >
                      Retry
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Nudge banner — most urgent nudge */}
            {plan && <NudgeBanner plan={plan} />}

            {/* Stats panel */}
            {plan && <StatsPanel plan={plan} />}

            {/* Plan View */}
            {plan && (
              <div className="w-full px-4 sm:px-6 pb-20">
                <div className="max-w-2xl mx-auto mb-6">
                  <div className="h-px bg-gradient-to-r from-transparent via-black/[0.08] to-transparent mb-6" />
                  
                  {/* View Mode Toggle */}
                  <div className="flex justify-end">
                    <div className="inline-flex rounded-xl border border-black/[0.08] bg-white p-0.5 shadow-sm">
                      <button
                        onClick={() => setViewMode("list")}
                        className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          viewMode === "list"
                            ? "bg-[#C9A100]/10 text-[#9A7B00] border border-[#C9A100]/15"
                            : "text-black/45 hover:text-black/70 hover:bg-black/[0.02]"
                        }`}
                      >
                        List View
                      </button>
                      <button
                        onClick={() => setViewMode("calendar")}
                        className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          viewMode === "calendar"
                            ? "bg-[#C9A100]/10 text-[#9A7B00] border border-[#C9A100]/15"
                            : "text-black/45 hover:text-black/70 hover:bg-black/[0.02]"
                        }`}
                      >
                        Calendar View
                      </button>
                    </div>
                  </div>
                </div>

                {viewMode === "list" ? (
                  <PlanView
                    plan={plan}
                    onStatusChange={handleStatusChange}
                    onCommitmentAdd={handleCommitmentAdd}
                    replanningTaskId={replanningTaskId}
                    accessToken={accessToken}
                    onCalendarSync={handleCalendarSync}
                    onReauthRequired={handleReauth}
                  />
                ) : (
                  <CalendarView
                    plan={plan}
                    onStatusChange={handleStatusChange}
                    onCommitmentAdd={handleCommitmentAdd}
                    replanningTaskId={replanningTaskId}
                    onTaskAdd={handleTaskAdd}
                    accessToken={accessToken}
                    onCalendarSync={handleCalendarSync}
                    onReauthRequired={handleReauth}
                  />
                )}
              </div>
            )}

            {/* Empty state when no plan */}
            {!plan && (
              <div className="flex flex-col items-center gap-5 pt-12 px-6 opacity-0 animate-fade-in-up animation-delay-400" style={{ animationFillMode: "forwards" }}>
                <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-[#C9A100]/[0.06] border border-[#C9A100]/[0.12]">
                  <svg className="w-7 h-7 text-[#C9A100]/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456z" />
                  </svg>
                </div>
                <div className="text-center space-y-2">
                  <p className="text-base font-medium text-black/50">
                    Ready when you are
                  </p>
                  <p className="text-sm text-black/30 max-w-sm leading-relaxed">
                    Describe your tasks, deadlines, and events in the box above — the AI will build a smart day-by-day plan for you in seconds.
                  </p>
                </div>
                {/* Arrow pointing up at TaskInput */}
                <svg className="w-5 h-5 text-black/15 rotate-180 animate-float" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.5 13.5L12 21m0 0l-7.5-7.5M12 21V3" />
                </svg>
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer */}
      <div className="absolute bottom-8 text-xs text-black/20 tracking-widest uppercase">
        Built with Next.js &middot; Gemini AI &middot; Firebase
      </div>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 animate-slide-in-up bg-white border border-emerald-100 shadow-xl rounded-xl p-4 flex items-center gap-3 max-w-sm">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 font-bold shrink-0">
            ✓
          </div>
          <div>
            <p className="text-xs font-semibold text-[#111111]">{toast.message}</p>
            <p className="text-[10px] text-black/30 mt-0.5">Google Calendar notification reminder is successfully scheduled.</p>
          </div>
        </div>
      )}
    </main>
  );
}
