"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

/**
 * Inline sign-in gate shown on pages that require an account. Modern glass card
 * with the brand mark and dual CTAs into the /login and /signup flows.
 */
export function AuthPrompt({
  title = "Sign in to continue",
  subtitle = "Your data is saved to your account after you sign in.",
}: {
  title?: string;
  subtitle?: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-foreground/10 bg-gradient-to-br from-surface/80 to-background p-8 text-center sm:p-10">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-red-600/20 blur-[100px]"
      />
      <div className="relative mx-auto flex max-w-sm flex-col items-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface ring-1 ring-foreground/10">
          <Image src="/icon.svg" alt="" width={26} height={26} />
        </span>
        <h2 className="mt-5 text-lg font-semibold tracking-tight text-foreground sm:text-xl">{title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">{subtitle}</p>
        <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link
            href="/login"
            className="group inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-900/30 transition hover:bg-red-500"
          >
            Sign in
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link
            href="/signup"
            className="inline-flex items-center justify-center rounded-xl border border-foreground/10 bg-foreground/5 px-5 py-2.5 text-sm font-medium text-foreground transition hover:border-foreground/20 hover:bg-foreground/10"
          >
            Create free account
          </Link>
        </div>
      </div>
    </div>
  );
}
