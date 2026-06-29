import { NextRequest, NextResponse } from "next/server";
import { replan } from "@/lib/gemini";
import { DayPlan } from "@/types/task";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { currentPlan, changedTaskId, newStatus } = body;

    if (!currentPlan || !Array.isArray(currentPlan) || currentPlan.length === 0) {
      return NextResponse.json(
        { error: "currentPlan is required and must be a non-empty array." },
        { status: 400 }
      );
    }

    if (!changedTaskId || typeof changedTaskId !== "string") {
      return NextResponse.json(
        { error: "changedTaskId is required and must be a string." },
        { status: 400 }
      );
    }

    const validStatuses = ["pending", "in-progress", "done", "missed"];
    if (!newStatus || !validStatuses.includes(newStatus)) {
      return NextResponse.json(
        { error: `newStatus must be one of: ${validStatuses.join(", ")}` },
        { status: 400 }
      );
    }

    const currentDate = new Date().toISOString();
    const plan: DayPlan[] = await replan(
      currentPlan,
      changedTaskId,
      newStatus,
      currentDate
    );

    return NextResponse.json({ plan }, { status: 200 });
  } catch (error) {
    console.error("[replan] Error:", error);

    const message =
      error instanceof Error ? error.message : "An unexpected error occurred.";

    return NextResponse.json({ error: message }, { status: 502 });
  }
}
