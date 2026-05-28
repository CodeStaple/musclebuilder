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

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const tokens = await api<{ access_token: string; refresh_token: string }>("/auth/signup", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
    setTokens(tokens.access_token, tokens.refresh_token);
    router.push("/onboarding");
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4">
        <h1 className="text-2xl font-bold">Create Account</h1>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" required className="w-full rounded-lg bg-zinc-900 p-3 text-white" />
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" required className="w-full rounded-lg bg-zinc-900 p-3 text-white" />
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (8+ chars)" required minLength={8} className="w-full rounded-lg bg-zinc-900 p-3 text-white" />
        <button type="submit" className="w-full rounded-lg bg-red-600 py-3 text-white">Sign Up</button>
        <p className="text-center text-sm text-zinc-400"><Link href="/login" className="text-red-400">Already have an account?</Link></p>
      </form>
    </div>
  );
}
