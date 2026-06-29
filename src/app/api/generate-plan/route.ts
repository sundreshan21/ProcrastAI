import { NextRequest, NextResponse } from "next/server";
import { generatePlan } from "@/lib/gemini";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userInput } = body;

    if (!userInput || typeof userInput !== "string" || !userInput.trim()) {
      return NextResponse.json(
        { error: "userInput is required and must be a non-empty string." },
        { status: 400 }
      );
    }

    const currentDate = new Date().toISOString();
    const plan = await generatePlan(userInput.trim(), currentDate);

    return NextResponse.json({ plan }, { status: 200 });
  } catch (error) {
    console.error("[generate-plan] Error:", error);

    const message =
      error instanceof Error ? error.message : "An unexpected error occurred.";

    // Distinguish between Gemini API errors and parse errors
    const status = message.includes("GEMINI_API_KEY") ? 500 : 502;

    return NextResponse.json({ error: message }, { status });
  }
}
