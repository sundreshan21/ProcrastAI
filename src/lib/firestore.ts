import { doc, setDoc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { DayPlan } from "@/types/task";

/**
 * Saves a plan to Firestore at users/{userId}/plan/current.
 */
export async function savePlan(
  userId: string,
  plan: DayPlan[]
): Promise<void> {
  if (userId === "mock-user-123") {
    if (typeof window !== "undefined") {
      localStorage.setItem("mock-plan", JSON.stringify(plan));
    }
    return;
  }
  const docRef = doc(db, "users", userId, "plan", "current");
  await setDoc(docRef, {
    plan,
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Loads a plan from Firestore at users/{userId}/plan/current.
 * Returns null if the document doesn't exist.
 */
export async function loadPlan(
  userId: string
): Promise<DayPlan[] | null> {
  if (userId === "mock-user-123") {
    if (typeof window !== "undefined") {
      const data = localStorage.getItem("mock-plan");
      return data ? JSON.parse(data) : null;
    }
    return null;
  }
  const docRef = doc(db, "users", userId, "plan", "current");
  const snapshot = await getDoc(docRef);

  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data();
  return (data.plan as DayPlan[]) || null;
}
