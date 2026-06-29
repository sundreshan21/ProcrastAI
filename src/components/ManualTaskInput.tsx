"use client";

import { useState } from "react";

interface ManualTaskInputProps {
  onSubmit: (task: {
    title: string;
    date: string;
    priority: "high" | "medium" | "low";
    estimatedEffort: string;
    flexible: boolean;
  }) => void;
  loading?: boolean;
}

export default function ManualTaskInput({ onSubmit, loading = false }: ManualTaskInputProps) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [priority, setPriority] = useState<"high" | "medium" | "low">("medium");
  const [effort, setEffort] = useState("1 hour");
  const [flexible, setFlexible] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;

    onSubmit({
      title: title.trim(),
      date,
      priority,
      estimatedEffort: effort.trim() || "1 hour",
      flexible,
    });

    // Reset Form
    setTitle("");
    setDate("");
    setPriority("medium");
    setEffort("1 hour");
    setFlexible(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 animate-fade-in" style={{ animationDuration: "0.3s" }}>
      {/* Task Title */}
      <div className="space-y-1.5">
        <label htmlFor="manual-title" className="text-xs font-semibold text-black/50">
          Task Title
        </label>
        <input
          id="manual-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Prep slide deck for board meeting"
          required
          disabled={loading}
          className="w-full px-4 py-3 rounded-xl border border-black/[0.08] bg-[#FAFAFA] text-sm text-[#111111] placeholder:text-black/25 focus:outline-none focus:border-[#C9A100]/40 focus:bg-white focus:shadow-[0_0_0_3px_rgba(201,161,0,0.08)] transition-all duration-300"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Date Picker */}
        <div className="space-y-1.5">
          <label htmlFor="manual-date" className="text-xs font-semibold text-black/50">
            Target Date
          </label>
          <input
            id="manual-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
            disabled={loading}
            className="w-full px-4 py-2.5 rounded-xl border border-black/[0.08] bg-[#FAFAFA] text-sm text-[#111111] focus:outline-none focus:border-[#C9A100]/40 focus:bg-white focus:shadow-[0_0_0_3px_rgba(201,161,0,0.08)] transition-all duration-300"
          />
        </div>

        {/* Estimated Effort */}
        <div className="space-y-1.5">
          <label htmlFor="manual-effort" className="text-xs font-semibold text-black/50">
            Est. Effort (optional)
          </label>
          <input
            id="manual-effort"
            type="text"
            value={effort}
            onChange={(e) => setEffort(e.target.value)}
            placeholder="e.g. 2 hours"
            disabled={loading}
            className="w-full px-4 py-2.5 rounded-xl border border-black/[0.08] bg-[#FAFAFA] text-sm text-[#111111] placeholder:text-black/25 focus:outline-none focus:border-[#C9A100]/40 focus:bg-white focus:shadow-[0_0_0_3px_rgba(201,161,0,0.08)] transition-all duration-300"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
        {/* Priority Selector */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-black/50">Priority</label>
          <div className="flex rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-0.5 overflow-hidden">
            {(["low", "medium", "high"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                disabled={loading}
                className={`
                  flex-1 py-2 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer
                  ${
                    priority === p
                      ? p === "high"
                        ? "bg-red-50 text-red-600 border border-red-200 shadow-sm"
                        : p === "medium"
                        ? "bg-[#C9A100]/10 text-[#9A7B00] border border-[#C9A100]/20 shadow-sm"
                        : "bg-emerald-50 text-emerald-600 border border-emerald-200 shadow-sm"
                      : "text-black/40 hover:text-black/70 hover:bg-black/[0.02]"
                  }
                `}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Deprioritize Toggle */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-black/50">
            Deprioritize if schedule gets tight?
          </label>
          <div className="flex rounded-xl border border-black/[0.08] bg-[#FAFAFA] p-0.5 overflow-hidden">
            <button
              type="button"
              onClick={() => setFlexible(true)}
              disabled={loading}
              className={`
                flex-1 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer
                ${
                  flexible
                    ? "bg-[#C9A100]/10 text-[#9A7B00] border border-[#C9A100]/20 shadow-sm"
                    : "text-black/40 hover:text-black/70 hover:bg-black/[0.02]"
                }
              `}
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => setFlexible(false)}
              disabled={loading}
              className={`
                flex-1 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer
                ${
                  !flexible
                    ? "bg-black/[0.05] text-black/60 border border-black/[0.08] shadow-sm"
                    : "text-black/40 hover:text-black/70 hover:bg-black/[0.02]"
                }
              `}
            >
              No
            </button>
          </div>
        </div>
      </div>

      {/* Submit Button */}
      <div className="pt-2">
        <button
          type="submit"
          disabled={loading || !title.trim() || !date}
          className="group/btn relative w-full py-3.5 rounded-xl font-semibold text-sm tracking-wide overflow-hidden transition-all duration-300 disabled:opacity-30 disabled:cursor-not-allowed hover:scale-[1.01] active:scale-[0.99] bg-[#111111] text-white hover:bg-[#222222] hover:shadow-[0_4px_24px_rgba(0,0,0,0.12)] cursor-pointer"
        >
          <span className="relative z-10 flex items-center justify-center gap-2">
            {loading ? (
              <>
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Adding task...
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Add Manual Task
              </>
            )}
          </span>
        </button>
      </div>
    </form>
  );
}
