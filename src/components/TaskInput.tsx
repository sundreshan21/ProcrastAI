"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { DayPlan } from "@/types/task";
import ManualTaskInput from "./ManualTaskInput";

interface TaskInputProps {
  onPlanGenerated: (plan: DayPlan[]) => void;
  onManualTaskAdd: (date: string, task: { title: string; priority: "high" | "medium" | "low"; estimatedEffort: string; flexible: boolean }) => void;
}

// Type declarations for Web Speech API (not in standard TS lib)
interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
}

type SpeechRecognitionInstance = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
};

function getSpeechRecognition(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === "undefined") return null;
  return (
    (window as any).SpeechRecognition ||
    (window as any).webkitSpeechRecognition ||
    null
  );
}

export default function TaskInput({ onPlanGenerated, onManualTaskAdd }: TaskInputProps) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inputMode, setInputMode] = useState<"text" | "manual">("text");

  // Voice input state
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [textareaFlash, setTextareaFlash] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const baseTextRef = useRef(""); // text that existed before current speech session

  // Check for speech recognition support on mount
  useEffect(() => {
    setSpeechSupported(getSpeechRecognition() !== null);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, []);

  const flashTextarea = useCallback(() => {
    setTextareaFlash(true);
    setTimeout(() => setTextareaFlash(false), 1200);
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    const SpeechRecognition = getSpeechRecognition();
    if (!SpeechRecognition) return;

    // Store the current text so we can append to it
    baseTextRef.current = input;

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interimTranscript = "";
      let finalTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0].transcript;
        if (result.isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      // Build the full text: base text + finalized speech + interim speech
      const separator = baseTextRef.current.trim() ? " " : "";
      if (finalTranscript) {
        baseTextRef.current =
          baseTextRef.current.trim() + separator + finalTranscript.trim();
      }
      const displayText = interimTranscript
        ? baseTextRef.current.trim() +
          (baseTextRef.current.trim() ? " " : "") +
          interimTranscript.trim()
        : baseTextRef.current.trim();

      setInput(displayText);
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      console.error("Speech recognition error:", event.error);
      if (event.error !== "no-speech" && event.error !== "aborted") {
        setError(`Voice input error: ${event.error}`);
      }
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
      // Flash the textarea to indicate speech was captured
      if (baseTextRef.current.trim()) {
        flashTextarea();
      }
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
      setIsListening(true);
      setError(null);
    } catch (err) {
      console.error("Failed to start speech recognition:", err);
      setError("Failed to start voice input. Please try again.");
    }
  }, [input, flashTextarea]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, stopListening, startListening]);

  const handleSubmit = async () => {
    if (!input.trim()) return;

    // Stop listening if active
    if (isListening) {
      stopListening();
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/generate-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userInput: input }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Something went wrong");
      }

      onPlanGenerated(data.plan);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to generate plan";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="relative group">
        {/* Outer glow on focus */}
        <div className="absolute -inset-0.5 bg-[#C9A100]/[0.04] rounded-2xl blur-sm opacity-0 group-focus-within:opacity-100 transition-opacity duration-500" />

        <div className="relative rounded-2xl border border-black/[0.06] bg-white shadow-sm p-6 space-y-5">
          {/* Header */}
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
                  d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456z"
                />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#111111]">
                What&apos;s on your plate?
              </h2>
              <p className="text-xs text-black/40">
                Describe your tasks, deadlines, and events — type or{" "}
                {speechSupported ? (
                  <span className="text-black/60">use your voice</span>
                ) : (
                  "type below"
                )}
              </p>
            </div>
          </div>

          {/* Mode Toggle */}
          <div className="flex border-b border-black/[0.04] pb-1">
            <button
              type="button"
              onClick={() => setInputMode("text")}
              className={`pb-2 px-1 text-xs font-bold transition-all border-b-2 cursor-pointer mr-6 ${
                inputMode === "text"
                  ? "border-[#C9A100] text-[#9A7B00]"
                  : "border-transparent text-black/35 hover:text-black/60"
              }`}
            >
              Describe in your own words
            </button>
            <button
              type="button"
              onClick={() => setInputMode("manual")}
              className={`pb-2 px-1 text-xs font-bold transition-all border-b-2 cursor-pointer ${
                inputMode === "manual"
                  ? "border-[#C9A100] text-[#9A7B00]"
                  : "border-transparent text-black/35 hover:text-black/60"
              }`}
            >
              Add task manually
            </button>
          </div>

          {inputMode === "text" ? (
            <div className="space-y-5 animate-fade-in" style={{ animationDuration: "0.3s" }}>
              {/* Textarea with mic button */}
              <div className="relative">
                <textarea
                  id="task-input"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder='e.g. "Assignment due Friday, interview Wednesday 3pm, rent due 30th, buy groceries, gym 3x this week..."'
                  rows={5}
                  className={`w-full resize-none rounded-xl border bg-[#FAFAFA] px-4 py-3.5 pr-14 text-sm text-[#111111] placeholder:text-black/25 focus:outline-none focus:border-[#C9A100]/40 focus:bg-white focus:shadow-[0_0_0_3px_rgba(201,161,0,0.08)] transition-all duration-300 leading-relaxed ${
                    textareaFlash
                      ? "border-[#C9A100]/50 shadow-[0_0_12px_rgba(201,161,0,0.12)]"
                      : isListening
                      ? "border-red-400/40 shadow-[0_0_12px_rgba(239,68,68,0.08)]"
                      : "border-black/[0.08]"
                  }`}
                  disabled={loading}
                />

                {/* Mic button — positioned inside textarea, top-right */}
                {speechSupported && (
                  <button
                    id="voice-input-btn"
                    type="button"
                    onClick={toggleListening}
                    disabled={loading}
                    title={isListening ? "Stop listening" : "Voice input"}
                    className={`absolute top-3 right-3 flex items-center justify-center w-9 h-9 rounded-lg border transition-all duration-300 ${
                      isListening
                        ? "bg-red-50 border-red-300 text-red-500 hover:bg-red-100"
                        : "bg-white border-black/[0.08] text-black/30 hover:text-black/60 hover:bg-black/[0.03] hover:border-black/[0.12]"
                    } disabled:opacity-30 disabled:cursor-not-allowed`}
                  >
                    {isListening ? (
                      /* Pulsing red dot when listening */
                      <div className="relative">
                        <div className="w-3 h-3 rounded-full bg-red-500 animate-status-pulse" />
                        <div className="absolute inset-0 w-3 h-3 rounded-full bg-red-500/50 animate-ping" />
                      </div>
                    ) : (
                      /* Microphone icon */
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z"
                        />
                      </svg>
                    )}
                  </button>
                )}

                {/* Listening indicator */}
                {isListening && (
                  <div className="absolute bottom-3 right-3 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-50 border border-red-200">
                    <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-status-pulse" />
                    <span className="text-[10px] font-medium text-red-500 uppercase tracking-wider">
                      Listening...
                    </span>
                  </div>
                )}
              </div>

              {/* Error message */}
              {error && (
                <div className="flex items-start sm:items-center gap-2.5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 animate-slide-in-down">
                  <svg
                    className="w-4 h-4 text-red-500 shrink-0 mt-0.5 sm:mt-0"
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
                    {error.includes("429") || error.includes("quota")
                      ? "The AI is currently at capacity. Please wait a moment and try again."
                      : error.includes("503")
                      ? "The AI service is temporarily overloaded. Try again in a few seconds."
                      : error.includes("Failed to fetch") || error.includes("network") || error.includes("NetworkError")
                      ? "Network error — check your connection and try again."
                      : "Something went wrong generating your plan. Give it another shot!"}
                  </p>
                  <button
                    onClick={() => { setError(null); handleSubmit(); }}
                    disabled={loading}
                    className="shrink-0 px-3 py-1.5 rounded-lg text-[10px] font-semibold uppercase tracking-wider text-red-600 border border-red-200 hover:bg-red-100 transition-colors disabled:opacity-30"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Submit button */}
              <button
                id="plan-my-week-btn"
                onClick={handleSubmit}
                disabled={loading || !input.trim()}
                className="group/btn relative w-full py-3.5 rounded-xl font-semibold text-sm tracking-wide overflow-hidden transition-all duration-300 disabled:opacity-30 disabled:cursor-not-allowed hover:scale-[1.01] active:scale-[0.99] bg-[#111111] text-white hover:bg-[#222222] hover:shadow-[0_4px_24px_rgba(0,0,0,0.12)] cursor-pointer"
              >
                <span className="relative z-10 flex items-center justify-center gap-2.5">
                  {loading ? (
                    <>
                      <svg
                        className="w-4 h-4 animate-spin"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                      AI is crafting your plan...
                    </>
                  ) : (
                    <>
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M13 10V3L4 14h7v7l9-11h-7z"
                        />
                      </svg>
                      Plan my week
                    </>
                  )}
                </span>
              </button>
            </div>
          ) : (
            <ManualTaskInput
              onSubmit={(taskData) => {
                onManualTaskAdd(taskData.date, {
                  title: taskData.title,
                  priority: taskData.priority,
                  estimatedEffort: taskData.estimatedEffort,
                  flexible: taskData.flexible,
                });
              }}
              loading={loading}
            />
          )}
        </div>
      </div>
    </div>
  );
}
