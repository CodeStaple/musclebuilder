"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Activity, ArrowRight, Bot, HeartPulse, Loader2, Sparkles } from "lucide-react";

type Mode = "login" | "signup";

const COPY: Record<
  Mode,
  {
    eyebrow: string;
    title: string;
    subtitle: string;
    cta: string;
    altPrompt: string;
    altLabel: string;
    altHref: string;
  }
> = {
  login: {
    eyebrow: "Welcome back",
    title: "Pick up where your muscles left off.",
    subtitle: "Sign in to see your live recovery heatmap, readiness and today's AI-planned session.",
    cta: "Sign in",
    altPrompt: "New to MuscleBuilder?",
    altLabel: "Create a free account",
    altHref: "/signup",
  },
  signup: {
    eyebrow: "100% free · AI everywhere",
    title: "Train by recovery. Coached by AI.",
    subtitle: "Create your account in seconds. Every set lights up a 3D muscle heatmap your AI coach reads to plan what's next.",
    cta: "Create free account",
    altPrompt: "Already have an account?",
    altLabel: "Sign in",
    altHref: "/login",
  },
};

const FEATURES = [
  { icon: HeartPulse, label: "Live 3D recovery heatmap" },
  { icon: Bot, label: "AI coach in every screen" },
  { icon: Activity, label: "Readiness, streaks & PRs" },
];

/**
 * Branded welcome screen shown before handing off to Auth0 Universal Login.
 * Click-driven (rather than an instant redirect) so the brand and value props
 * actually render; the CTA navigates to the existing /auth/login flow.
 */
export function AuthScreen({ mode }: { mode: Mode }) {
  const [redirecting, setRedirecting] = useState(false);
  const copy = COPY[mode];

  const authHref =
    mode === "signup"
      ? "/auth/login?screen_hint=signup&returnTo=%2Fonboarding"
      : "/auth/login?returnTo=%2F";

  const go = () => {
    if (redirecting) return;
    setRedirecting(true);
    window.location.assign(authHref);
  };

  return (
    <main className="relative flex min-h-screen w-full items-stretch overflow-hidden bg-background text-foreground">
      {/* Ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -left-32 top-1/3 h-[28rem] w-[28rem] rounded-full bg-red-600/20 blur-[120px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-orange-500/10 blur-[120px]"
      />

      {/* Left: auth panel */}
      <div className="relative z-10 flex w-full flex-col px-6 py-10 sm:px-10 lg:w-[46%] lg:px-16">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface ring-1 ring-foreground/10">
            <Image src="/icon.svg" alt="" width={22} height={22} priority />
          </span>
          <span className="text-lg font-semibold tracking-tight">
            Muscle<span className="text-red-500">Builder</span>
          </span>
        </Link>

        <div className="flex flex-1 flex-col justify-center py-12">
          <div className="mx-auto w-full max-w-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/20 bg-red-500/10 px-3 py-1 text-xs font-medium text-red-300">
              <Sparkles className="h-3.5 w-3.5" />
              {copy.eyebrow}
            </span>

            <h1 className="mt-5 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              {copy.title}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">{copy.subtitle}</p>

            <button
              type="button"
              onClick={go}
              disabled={redirecting}
              className="group mt-8 flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-red-900/30 transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {redirecting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Redirecting…
                </>
              ) : (
                <>
                  {copy.cta}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>

            <p className="mt-4 text-center text-sm text-subtle">
              {copy.altPrompt}{" "}
              <Link href={copy.altHref} className="font-medium text-foreground underline-offset-4 hover:text-red-400 hover:underline">
                {copy.altLabel}
              </Link>
            </p>

            <ul className="mt-10 space-y-3 border-t border-foreground/5 pt-8">
              {FEATURES.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-3 text-sm text-muted">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-foreground/5 text-red-400 ring-1 ring-foreground/10">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="mx-auto w-full max-w-sm text-center text-xs leading-relaxed text-faint">
          By continuing you agree to our{" "}
          <a href="https://musclebuilder.io/terms" className="underline-offset-2 hover:text-muted hover:underline">
            Terms
          </a>{" "}
          and{" "}
          <a href="https://musclebuilder.io/privacy" className="underline-offset-2 hover:text-muted hover:underline">
            Privacy Policy
          </a>
          .
        </p>
      </div>

      {/* Right: hero imagery (desktop) */}
      <div className="relative hidden lg:block lg:w-[54%]">
        <Image
          src="/images/workout-hero.png"
          alt=""
          fill
          priority
          sizes="54vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-12">
          <div className="max-w-md rounded-2xl border border-foreground/10 bg-black/30 p-6 backdrop-blur-md">
            <p className="text-base font-medium leading-relaxed text-foreground">
              &ldquo;Every set you log lights up a live 3D muscle recovery heatmap — then AI tells you exactly what to train today.&rdquo;
            </p>
            <p className="mt-3 text-xs uppercase tracking-wider text-red-400">
              No paywalls · No tiers · AI in every screen
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
