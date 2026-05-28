"use client";

import Link from "next/link";

export function AuthPrompt({ title = "Sign in to continue" }: { title?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-zinc-700 bg-zinc-900/50 p-6 text-center">
      <p className="text-sm text-zinc-300">{title}</p>
      <p className="mt-1 text-xs text-zinc-500">Your data is saved to your account after you sign in.</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Link href="/login" className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-500">
          Sign in
        </Link>
        <Link href="/signup" className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:border-zinc-500">
          Create account
        </Link>
      </div>
    </div>
  );
}
