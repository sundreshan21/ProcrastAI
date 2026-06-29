"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth, signInWithGoogle, signInMock } from "@/lib/auth";

export default function LandingPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [signingIn, setSigningIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);

  // Redirect to dashboard if already authenticated
  useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [user, loading, router]);

  // Show nothing while checking auth (prevents flash)
  if (loading || user) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#FAFAFA]">
        <div className="flex items-center gap-3">
          <svg className="w-5 h-5 animate-spin text-black/20" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
        </div>
      </main>
    );
  }

  const handleSignIn = async () => {
    setSigningIn(true);
    setSignInError(null);
    try {
      await signInWithGoogle();
      router.replace("/dashboard");
    } catch (err) {
      console.error("Sign in failed:", err);
      setSignInError("Sign-in failed — please try again or use Demo Mode.");
      setSigningIn(false);
    }
  };

  const handleMockSignIn = async () => {
    setSigningIn(true);
    setSignInError(null);
    try {
      await signInMock();
      router.replace("/dashboard");
    } catch (err) {
      console.error("Mock sign in failed:", err);
      setSignInError("Demo Mode sign-in failed — please try again.");
      setSigningIn(false);
    }
  };


  return (
    <main className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden bg-[#FAFAFA] animate-page-enter">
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

      {/* Main content */}
      <div className="relative z-10 flex flex-col items-center gap-6 px-6 text-center max-w-3xl">
        {/* Logo pill */}
        <div className="opacity-0 animate-fade-in-up">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-black/[0.08] bg-white shadow-sm">
            <div className="w-2 h-2 rounded-full bg-[#C9A100] shadow-[0_0_8px_rgba(201,161,0,0.4)]" />
            <span className="text-xs font-medium tracking-wider text-black/40 uppercase">
              AI-Powered Productivity
            </span>
          </div>
        </div>

        {/* Title */}
        <h1 className="opacity-0 animate-fade-in-up animation-delay-200">
          <span className="block text-5xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-[#111111]">
            Procrast<span className="text-[#C9A100]">AI</span>
          </span>
        </h1>

        {/* Tagline */}
        <p className="text-base sm:text-lg text-black/40 font-light leading-relaxed max-w-xl opacity-0 animate-fade-in-up animation-delay-400">
          Your AI-powered{" "}
          <span className="text-black/70 font-medium">last-minute</span> life
          saver — tell me what&apos;s due and I&apos;ll plan your week.
        </p>

        {/* Sign in buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-4 opacity-0 animate-fade-in-up animation-delay-600" style={{ animationFillMode: "forwards" }}>
          <button
            id="sign-in-btn"
            onClick={handleSignIn}
            disabled={signingIn}
            className="group relative inline-flex items-center gap-3 px-8 py-4 rounded-2xl font-semibold text-sm tracking-wide overflow-hidden transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:scale-100 bg-[#111111] text-white hover:bg-[#222222] hover:shadow-[0_4px_24px_rgba(0,0,0,0.12)] w-full sm:w-auto justify-center"
          >
            {signingIn ? (
              <>
                <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Signing in…
              </>
            ) : (
              <>
                {/* Google icon */}
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                    fill="#4285F4"
                  />
                  <path
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    fill="#34A853"
                  />
                  <path
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    fill="#FBBC05"
                  />
                  <path
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    fill="#EA4335"
                  />
                </svg>
                Sign in with Google
              </>
            )}
          </button>

          <button
            id="demo-sign-in-btn"
            onClick={handleMockSignIn}
            disabled={signingIn}
            className="group relative inline-flex items-center gap-3 px-8 py-4 rounded-2xl font-semibold text-sm tracking-wide overflow-hidden transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:scale-100 border border-black/10 bg-white text-black/70 hover:bg-black/[0.02] hover:text-black hover:border-black/20 w-full sm:w-auto justify-center"
          >
            <svg className="w-5 h-5 opacity-60 group-hover:opacity-85 transition-opacity" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
            </svg>
            Continue as Guest
          </button>
        </div>

        {/* Sign-in error toast */}
        {signInError && (
          <div className="flex flex-col sm:flex-row items-center gap-3 px-4 py-3 rounded-xl bg-red-50 border border-red-200 animate-slide-in-down max-w-md w-full">
            <div className="flex items-center gap-2.5 self-start sm:self-center">
              <svg className="w-4 h-4 text-red-500 shrink-0 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
              </svg>
              <p className="flex-1 text-xs text-red-600 leading-relaxed font-medium">{signInError}</p>
            </div>
            <div className="flex gap-2 shrink-0 w-full sm:w-auto justify-end">
              <button
                onClick={handleSignIn}
                className="px-3 py-1.5 rounded-lg text-[10px] font-semibold uppercase tracking-wider text-red-600 border border-red-200 hover:bg-red-100 transition-colors"
              >
                Retry
              </button>
              <button
                onClick={handleMockSignIn}
                className="px-3 py-1.5 rounded-lg text-[10px] font-semibold uppercase tracking-wider text-red-600 bg-red-100 hover:bg-red-200 transition-colors"
              >
                Use Demo
              </button>
            </div>
          </div>
        )}


        {/* Subtle info text */}
        <p className="text-xs text-black/25 opacity-0 animate-fade-in-up animation-delay-600" style={{ animationFillMode: "forwards" }}>
          Your plans are saved securely to your account
        </p>
      </div>

      {/* Footer */}
      <div className="absolute bottom-8 text-xs text-black/20 tracking-widest uppercase opacity-0 animate-fade-in-up animation-delay-600" style={{ animationFillMode: "forwards" }}>
        Built with Next.js &middot; Gemini AI &middot; Firebase
      </div>
    </main>
  );
}
