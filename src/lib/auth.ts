"use client";

import { useState, useEffect } from "react";
import {
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
  GoogleAuthProvider,
} from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";

/**
 * Sign in with Google popup.
 * Returns the authenticated user and OAuth access token.
 */
export async function signInWithGoogle(): Promise<{ user: User; accessToken: string | null }> {
  if (typeof window !== "undefined") {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mock") === "true" || localStorage.getItem("mockAuth") === "true") {
      const mockUser = {
        uid: "mock-user-123",
        email: "mockuser@example.com",
        displayName: "Mock User",
        photoURL: null,
      } as any;
      localStorage.setItem("mockAuth", "true");
      sessionStorage.setItem("google_access_token", "mock-access-token-123");
      return { user: mockUser, accessToken: "mock-access-token-123" };
    }
  }

  googleProvider.addScope("https://www.googleapis.com/auth/calendar.events");
  const result = await signInWithPopup(auth, googleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken || null;
  if (accessToken && typeof window !== "undefined") {
    sessionStorage.setItem("google_access_token", accessToken);
  }
  return { user: result.user, accessToken };
}

/**
 * Sign in with a mock user for guest/demo access.
 */
export async function signInMock(): Promise<{ user: User; accessToken: string | null }> {
  const mockUser = {
    uid: "mock-user-123",
    email: "mockuser@example.com",
    displayName: "Mock User",
    photoURL: null,
  } as any;
  if (typeof window !== "undefined") {
    localStorage.setItem("mockAuth", "true");
    sessionStorage.setItem("google_access_token", "mock-access-token-123");
  }
  return { user: mockUser, accessToken: "mock-access-token-123" };
}


/**
 * Sign out the current user.
 */
export async function signOutUser(): Promise<void> {
  if (typeof window !== "undefined") {
    localStorage.removeItem("mockAuth");
    sessionStorage.removeItem("google_access_token");
  }
  await signOut(auth);
}

/**
 * React hook that subscribes to Firebase Auth state.
 * Returns { user, accessToken, setAccessToken, loading }
 */
export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("mock") === "true" || localStorage.getItem("mockAuth") === "true") {
        localStorage.setItem("mockAuth", "true");
        setUser({
          uid: "mock-user-123",
          email: "mockuser@example.com",
          displayName: "Mock User",
          photoURL: null,
        } as any);
        setAccessToken("mock-access-token-123");
        sessionStorage.setItem("google_access_token", "mock-access-token-123");
        setLoading(false);
        return;
      }

      const cachedToken = sessionStorage.getItem("google_access_token");
      if (cachedToken) {
        setAccessToken(cachedToken);
      }
    }

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (typeof window !== "undefined") {
        const cachedToken = sessionStorage.getItem("google_access_token");
        setAccessToken(cachedToken);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return { user, accessToken, setAccessToken, loading };
}
