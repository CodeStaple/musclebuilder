"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, setTokens } from "@/core/api-client";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    try {
      const tokens = await api<{ access_token: string; refresh_token: string }>("/auth/signup", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), email: email.trim().toLowerCase(), password }),
      });
      setTokens(tokens.access_token, tokens.refresh_token);
      router.push("/onboarding");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign up failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4" noValidate>
        <h1 className="text-2xl font-bold">
          <span className="text-red-500">Muscle</span>Builder
        </h1>
        <p className="text-sm text-zinc-400">Create your account to log workouts, meals, and health data.</p>
        {error && (
          <p className="rounded-lg bg-red-950/50 px-3 py-2 text-sm text-red-300" role="alert">
            {error}
          </p>
        )}
        <label className="block">
          <span className="text-xs text-zinc-500">Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            required
            autoComplete="name"
            className="mt-1 w-full rounded-lg bg-zinc-900 p-3 text-white ring-1 ring-zinc-800"
          />
        </label>
        <label className="block">
          <span className="text-xs text-zinc-500">Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
            autoComplete="email"
            className="mt-1 w-full rounded-lg bg-zinc-900 p-3 text-white ring-1 ring-zinc-800"
          />
        </label>
        <label className="block">
          <span className="text-xs text-zinc-500">Password (8+ characters)</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
            minLength={8}
            autoComplete="new-password"
            className="mt-1 w-full rounded-lg bg-zinc-900 p-3 text-white ring-1 ring-zinc-800"
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-red-600 py-3 font-medium text-white hover:bg-red-500 disabled:opacity-60"
        >
          {loading ? "Creating account…" : "Sign up"}
        </button>
        <p className="text-center text-sm text-zinc-400">
          <Link href="/login" className="text-red-400 hover:underline">
            Already have an account?
          </Link>
        </p>
      </form>
    </div>
  );
}
