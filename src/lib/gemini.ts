import { GoogleGenerativeAI } from "@google/generative-ai";
import { DayPlan } from "@/types/task";

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  throw new Error(
    "GEMINI_API_KEY is not set. Please add it to your .env.local file."
  );
}

const genAI = new GoogleGenerativeAI(apiKey);

// ---------------------------------------------------------------------------
// Model fallback chain
// ---------------------------------------------------------------------------

const MODEL_FALLBACK_CHAIN = [
  "gemini-3.5-flash",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
];

// ---------------------------------------------------------------------------
// System prompts
// ---------------------------------------------------------------------------

const GENERATE_SYSTEM_PROMPT = `You are an expert productivity planner and time management specialist. Your job is to take a user's raw, unstructured text describing their upcoming tasks, deadlines, and events — and transform it into a structured, realistic day-by-day plan.

Rules:
1. Extract EVERY task/event mentioned. Give each a clear, concise title.
2. Resolve relative dates (e.g. "Friday", "next Wednesday", "in 3 days") using the provided current date. Output deadlines as ISO date strings (YYYY-MM-DD).
3. Estimate realistic effort for each task (e.g. "30 minutes", "2 hours", "4 hours").
4. Assign priority: "high" for urgent/high-stakes items, "medium" for important but flexible, "low" for nice-to-have or easy wins.
5. Distribute tasks across days leading up to their deadlines. Don't overload any single day. Aim for 4-6 productive hours per day max.
6. For EACH task, write a short, specific one-sentence "reasoning" explaining why it's scheduled on that day and prioritized as it is. Be concrete, not generic.
7. For EACH day, write a short "aiSummary" (1-2 sentences) explaining the overall strategy for that day.
8. Set all task statuses to "pending".
9. Generate unique IDs for each task (use format like "task-1", "task-2", etc.).
10. Set "createdAt" to the current date/time in ISO format.

CRITICAL: Respond ONLY with valid JSON matching this exact structure. No markdown, no code fences, no extra text — JUST the JSON array:

[
  {
    "date": "YYYY-MM-DD",
    "tasks": [
      {
        "id": "task-1",
        "title": "Task title",
        "deadline": "YYYY-MM-DD",
        "estimatedEffort": "2 hours",
        "priority": "high",
        "reasoning": "Specific reason...",
        "status": "pending",
        "createdAt": "ISO datetime"
      }
    ],
    "aiSummary": "Strategy for this day..."
  }
]`;

const REPLAN_SYSTEM_PROMPT = `You are an expert productivity planner reacting to REAL-TIME progress updates on a user's plan. A task just changed status and you need to intelligently adjust the remaining plan.

Core principles:
1. If a task was marked "done" early: see if the freed time can be reallocated — pull a future task earlier, add buffer time, or give the user a lighter day. Explain the benefit.
2. If a task was marked "missed" or is now overdue: intelligently reshuffle. Decide what to deprioritize, compress, or push back. Clearly explain the tradeoff in reasoning.
3. If a task was marked "in-progress": no major reshuffling needed, just acknowledge it.
4. PRESERVE CONTINUITY: keep all tasks not meaningfully affected COMPLETELY UNCHANGED — same id, same title, same reasoning, same schedule. Do NOT regenerate everything from scratch.
5. For any task whose schedule, priority, or day changed as a result of the replan, write an UPDATED "reasoning" sentence explaining WHY it changed (e.g. "Moved to tomorrow since you finished the assignment early, freeing up time today").
6. For each day that was meaningfully affected by the change, include a "changeNotice" field — a short, human, slightly urgent note (1 sentence) explaining what changed on that day and why. Examples:
   - "You missed the assignment deadline — I've pushed it to tomorrow and compressed your gym session."
   - "Great work finishing early! I've pulled your interview prep forward to take advantage of the free time."
   - Only include changeNotice on days that actually changed. Omit it (or set null) for unaffected days.
7. Update "aiSummary" for any day whose task composition changed.
8. Preserve all task IDs — do NOT generate new IDs for existing tasks.
10. COMMITMENT CONTRACTS: Some tasks have a "commitment" field with "stakes" (what the user pledged they'd do if they missed it). If a task WITH a commitment is marked "missed", you MUST reference the stakes directly in the changeNotice for that day, e.g. "You missed [task] — remember, you said you'd [stakes]. Time to follow through." Make it personal and direct, not generic.
11. FLEXIBLE TASKS: Some tasks have a "flexible" field (boolean). If a task has "flexible": true, it CAN be deprioritized (priority lowered), delayed (moved to a later date), or compressed (estimated effort reduced) if the schedule gets tight (e.g., due to other tasks being missed or overdue). However, you must NEVER fully remove a flexible task from the plan; it must always remain present somewhere in the plan. Non-flexible tasks (where flexible is false, undefined, or missing) must be treated as fixed and stable, same as current behavior. Preserve the "flexible" property exactly as it is for every task in the output JSON.

CRITICAL: Respond ONLY with valid JSON matching this structure. No markdown, no code fences, no extra text — JUST the JSON array:

[
  {
    "date": "YYYY-MM-DD",
    "tasks": [...],
    "aiSummary": "Updated strategy...",
    "changeNotice": "Optional notice if this day changed..."
  }
]`;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Sleep for ms */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Strip markdown code fences and parse JSON from Gemini response */
function parseGeminiJson(text: string): DayPlan[] {
  let cleaned = text.trim();
  if (cleaned.startsWith("```json")) {
    cleaned = cleaned.slice(7);
  } else if (cleaned.startsWith("```")) {
    cleaned = cleaned.slice(3);
  }
  if (cleaned.endsWith("```")) {
    cleaned = cleaned.slice(0, -3);
  }
  cleaned = cleaned.trim();

  const parsed: DayPlan[] = JSON.parse(cleaned);

  if (!Array.isArray(parsed)) {
    throw new Error("Response is not an array");
  }

  for (const day of parsed) {
    if (!day.date || !Array.isArray(day.tasks) || !day.aiSummary) {
      throw new Error(
        "Invalid DayPlan structure: missing date, tasks, or aiSummary"
      );
    }
  }

  return parsed;
}

/**
 * Call Gemini with retry logic across a fallback chain of models.
 * - Retries up to 2 attempts per model with a 2-second delay on 503 errors.
 * - Fails immediately on 429/400 errors with a clear message.
 */
async function callWithRetry(
  systemPrompt: string,
  userPrompt: string,
  label: string
): Promise<DayPlan[]> {
  let lastError: Error | null = null;

  for (const modelName of MODEL_FALLBACK_CHAIN) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        console.log(`[${label}] Trying model: ${modelName} (attempt ${attempt}/2)`);

        const model = genAI.getGenerativeModel({
          model: modelName,
          systemInstruction: systemPrompt,
        });

        const result = await model.generateContent(userPrompt);
        const text = result.response.text();
        const parsed = parseGeminiJson(text);

        console.log(`[${label}] Success with model: ${modelName}`);
        return parsed;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        const msg = lastError.message;

        // 503 Service Unavailable — retry same model after 2s delay
        if (msg.includes("503")) {
          console.warn(`[${label}] ${modelName} overloaded (503), waiting 2s before retry...`);
          await sleep(2000);
          continue;
        }

        // 429 Too Many Requests — skip to next model (don't retry, quota is exhausted)
        if (msg.includes("429")) {
          console.warn(`[${label}] ${modelName} quota exceeded (429), trying next model...`);
          break;
        }

        // Any other error (400, parse errors, auth) — fail immediately
        throw new Error(`[${label}] Failed with model ${modelName}: ${msg}`);
      }
    }
  }

  throw new Error(
    `[${label}] All models failed. Last error: ${lastError?.message ?? "Unknown"}. ` +
    `Try again later or check your quota at https://ai.google.dev/pricing`
  );
}

// ---------------------------------------------------------------------------
// Exported functions
// ---------------------------------------------------------------------------

/**
 * Sends user input to Gemini and returns a structured day-by-day plan.
 */
export async function generatePlan(
  userInput: string,
  currentDate: string
): Promise<DayPlan[]> {
  const prompt = `Current date and time: ${currentDate}

User's tasks/deadlines (raw input):
"${userInput}"

Generate a structured day-by-day plan as a JSON array of DayPlan objects. Remember: output ONLY valid JSON, nothing else.`;

  return callWithRetry(GENERATE_SYSTEM_PROMPT, prompt, "generate-plan");
}

/**
 * Replans the schedule in response to a task status change.
 * Sends the entire current plan + which task changed to Gemini for intelligent adjustment.
 */
export async function replan(
  currentPlan: DayPlan[],
  changedTaskId: string,
  newStatus: string,
  currentDate: string
): Promise<DayPlan[]> {
  // Find the changed task for context
  let changedTaskTitle = changedTaskId;
  let changedTaskStakes = "";
  for (const day of currentPlan) {
    const task = day.tasks.find((t) => t.id === changedTaskId);
    if (task) {
      changedTaskTitle = task.title;
      if (task.commitment?.stakes) {
        changedTaskStakes = task.commitment.stakes;
      }
      break;
    }
  }

  const prompt = `Current date and time: ${currentDate}

CURRENT PLAN (as JSON):
${JSON.stringify(currentPlan, null, 2)}

STATUS CHANGE:
- Task ID: "${changedTaskId}"
- Task title: "${changedTaskTitle}"
- New status: "${newStatus}"

The user just marked "${changedTaskTitle}" as "${newStatus}".${changedTaskStakes && newStatus === "missed" ? ` IMPORTANT: This task had a commitment contract — the user said: "${changedTaskStakes}". Reference this directly in the changeNotice.` : ""} Analyze the impact on the remaining plan and return the updated DayPlan[] JSON array. Remember:
- Keep unchanged tasks exactly as they are (same IDs, reasoning, scheduling)
- Only modify tasks/days that are meaningfully affected
- Include a "changeNotice" on any day that was changed
- Update "reasoning" for any task that moved or changed priority
- Output ONLY valid JSON, nothing else.`;

  return callWithRetry(REPLAN_SYSTEM_PROMPT, prompt, "replan");
}

export default genAI;
