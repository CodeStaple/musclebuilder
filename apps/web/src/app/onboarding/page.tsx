"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/core/api-client";
import { track } from "@/core/analytics";

const STEPS = ["Goal", "Gym preset", "Schedule", "iPhone sync", "Done"];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState("hypertrophy");
  const [presetId, setPresetId] = useState("full_commercial");

  const finish = async () => {
    try {
      await api("/me/goal", { method: "POST", body: JSON.stringify({ type: goal }) });
      await api("/me/gym-profile/preset", { method: "PUT", body: JSON.stringify({ preset_id: presetId }) });
      track("preset_set", { area: "onboarding", id: presetId });
    } catch {
      /* skippable offline */
    }
    router.push("/");
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex gap-1">
          {STEPS.map((_, i) => (
            <div key={i} className={`h-1 flex-1 rounded ${i <= step ? "bg-red-600" : "bg-zinc-800"}`} />
          ))}
        </div>
        <h1 className="text-xl font-bold">{STEPS[step]}</h1>
        {step === 0 && (
          <div className="grid grid-cols-2 gap-2">
            {["hypertrophy", "strength", "cut", "recomp", "maintain"].map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGoal(g)}
                className={`rounded-lg p-3 text-sm capitalize ${goal === g ? "bg-red-600 text-white" : "bg-zinc-900 text-zinc-400"}`}
              >
                {g}
              </button>
            ))}
          </div>
        )}
        {step === 1 && (
          <div className="space-y-2">
            {["bodyweight_only", "home_gym", "full_commercial", "travel_hotel"].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPresetId(p)}
                className={`block w-full rounded-lg p-3 text-left text-sm capitalize ${presetId === p ? "bg-red-600 text-white" : "bg-zinc-900 text-zinc-300"}`}
              >
                {p.replace(/_/g, " ")}
              </button>
            ))}
          </div>
        )}
        {step === 2 && (
          <p className="text-sm text-zinc-400">
            Apply a weekly template from <Link href="/schedule" className="text-red-400 underline">Schedule</Link> anytime — or skip.
          </p>
        )}
        {step === 3 && (
          <p className="text-sm text-zinc-400">
            Pair your iPhone from <Link href="/health" className="text-red-400 underline">Health</Link> for live sync — optional.
          </p>
        )}
        {step === 4 && <p className="text-sm text-zinc-400">You&apos;re ready. Log a workout or meal from the tabs.</p>}
        <div className="flex gap-2">
          {step > 0 && (
            <button type="button" onClick={() => setStep(step - 1)} className="flex-1 rounded-lg border border-zinc-700 py-3 text-zinc-300">
              Back
            </button>
          )}
          <button type="button" onClick={() => (step < STEPS.length - 1 ? setStep(step + 1) : finish())} className="flex-1 rounded-lg bg-red-600 py-3 text-white">
            {step < STEPS.length - 1 ? "Next" : "Finish"}
          </button>
          <button type="button" onClick={finish} className="rounded-lg px-3 py-3 text-xs text-zinc-500">
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}
