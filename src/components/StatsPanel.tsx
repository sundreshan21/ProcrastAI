"use client";

import { useMemo } from "react";
import { DayPlan } from "@/types/task";
import { computeStats } from "@/lib/stats";

interface StatsPanelProps {
  plan: DayPlan[];
}

function CircularProgress({ percentage }: { percentage: number }) {
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;

  // Color based on rate
  const color =
    percentage >= 75
      ? "stroke-emerald-500"
      : percentage >= 40
      ? "stroke-[#C9A100]"
      : "stroke-red-500";

  const textColor =
    percentage >= 75
      ? "text-emerald-600"
      : percentage >= 40
      ? "text-[#9A7B00]"
      : "text-red-600";

  return (
    <div className="relative flex items-center justify-center w-20 h-20">
      <svg className="w-20 h-20 -rotate-90" viewBox="0 0 64 64">
        {/* Background circle */}
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          className="text-black/[0.06]"
        />
        {/* Progress arc */}
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={`${color} transition-all duration-700 ease-out`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-lg font-bold ${textColor}`}>
          {percentage}%
        </span>
      </div>
    </div>
  );
}

function StatTile({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: number;
  icon: string;
  color: string;
}) {
  return (
    <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-white border border-black/[0.06] shadow-sm">
      <span className={`text-sm ${color}`}>{icon}</span>
      <div>
        <p className="text-sm font-semibold text-[#111111]">{value}</p>
        <p className="text-[10px] text-black/30 uppercase tracking-wider font-medium">
          {label}
        </p>
      </div>
    </div>
  );
}

export default function StatsPanel({ plan }: StatsPanelProps) {
  const stats = useMemo(() => computeStats(plan), [plan]);

  // Don't show stats if there are no resolved tasks at all
  const hasActivity = stats.completed > 0 || stats.missed > 0 || stats.inProgress > 0;
  if (!hasActivity) return null;

  return (
    <div className="w-full max-w-2xl mx-auto px-4 sm:px-6 pb-4">
      <div className="rounded-2xl border border-black/[0.06] bg-white shadow-sm p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
          {/* Completion rate circle */}
          <div className="shrink-0">
            <CircularProgress percentage={stats.completionRate} />
            <p className="text-[10px] text-black/30 uppercase tracking-wider font-medium text-center mt-1.5">
              Success
            </p>
          </div>

          {/* Stats grid + streak */}
          <div className="flex-1 min-w-0 space-y-3">
            {/* Streak badge */}
            {stats.currentStreak > 0 && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C9A100]/[0.08] border border-[#C9A100]/20">
                <span className="text-sm">🔥</span>
                <span className="text-xs font-semibold text-[#9A7B00]">
                  {stats.currentStreak} day streak
                </span>
              </div>
            )}

            {/* Stat tiles */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <StatTile
                label="Total"
                value={stats.totalTasks}
                icon="📋"
                color="text-black/50"
              />
              <StatTile
                label="Done"
                value={stats.completed}
                icon="✓"
                color="text-emerald-500"
              />
              <StatTile
                label="Missed"
                value={stats.missed}
                icon="✗"
                color="text-red-500"
              />
              <StatTile
                label="Pending"
                value={stats.pending + stats.inProgress}
                icon="○"
                color="text-black/30"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
