"use client";

import { useState, useMemo, useEffect } from "react";
import { DayPlan } from "@/types/task";
import { getMostUrgentNudge } from "@/lib/nudges";

interface NudgeBannerProps {
  plan: DayPlan[];
}

const urgencyConfig = {
  calm: {
    bg: "bg-blue-50",
    border: "border-blue-200",
    text: "text-blue-700",
    dismissText: "text-blue-300 hover:text-blue-500",
    icon: (
      <svg className="w-4 h-4 text-blue-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  warning: {
    bg: "bg-[#C9A100]/[0.06]",
    border: "border-[#C9A100]/25",
    text: "text-[#9A7B00]",
    dismissText: "text-[#C9A100]/30 hover:text-[#C9A100]/60",
    icon: (
      <svg className="w-4 h-4 text-[#C9A100] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
      </svg>
    ),
  },
  urgent: {
    bg: "bg-red-50",
    border: "border-red-200",
    text: "text-red-700",
    dismissText: "text-red-300 hover:text-red-500",
    icon: (
      <svg className="w-4 h-4 text-red-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
      </svg>
    ),
  },
};

export default function NudgeBanner({ plan }: NudgeBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  // Flatten all tasks from the plan
  const allTasks = useMemo(
    () => plan.flatMap((day) => day.tasks),
    [plan]
  );

  // Compute the most urgent nudge
  const nudge = useMemo(
    () => getMostUrgentNudge(allTasks, new Date().toISOString()),
    [allTasks]
  );

  // Reset dismiss state when the nudge content changes
  const nudgeKey = nudge ? `${nudge.taskId}-${nudge.urgency}` : null;
  useEffect(() => {
    setDismissed(false);
  }, [nudgeKey]);

  if (!nudge || dismissed) return null;

  const config = urgencyConfig[nudge.urgency];

  return (
    <div className="w-full max-w-2xl mx-auto px-4 sm:px-6 pb-4 animate-slide-in-down">
      <div
        className={`flex items-start gap-3 px-4 py-3.5 rounded-xl ${config.bg} ${config.border} border`}
      >
        <div className="mt-0.5">{config.icon}</div>
        <p className={`flex-1 text-xs leading-relaxed font-medium ${config.text}`}>
          {nudge.message}
        </p>
        <button
          onClick={() => setDismissed(true)}
          className={`${config.dismissText} transition-colors text-sm leading-none shrink-0 mt-0.5`}
          aria-label="Dismiss nudge"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
