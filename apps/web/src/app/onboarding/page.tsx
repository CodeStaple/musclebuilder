"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, setTokens } from "@/core/api-client";

const STEPS = ["Body Data", "Goal", "Experience", "Gym Profile", "Program"];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState("hypertrophy");
  const [equipment, setEquipment] = useState<string[]>([]);

  const finish = async () => {
    await api("/me/goal", { method: "POST", body: JSON.stringify({ type: goal }) });
    await api("/me/gym-profile", { method: "PUT", body: JSON.stringify({ available_equipment_ids: equipment }) });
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
          <div className="space-y-3">
            <input placeholder="Height (cm)" className="w-full rounded-lg bg-zinc-900 p-3 text-white" />
            <input placeholder="Weight (kg)" className="w-full rounded-lg bg-zinc-900 p-3 text-white" />
          </div>
        )}
        {step === 1 && (
          <div className="grid grid-cols-2 gap-2">
            {["hypertrophy", "strength", "cut", "recomp", "maintain"].map((g) => (
              <button key={g} onClick={() => setGoal(g)} className={`rounded-lg p-3 text-sm capitalize ${goal === g ? "bg-red-600 text-white" : "bg-zinc-900 text-zinc-400"}`}>{g}</button>
            ))}
          </div>
        )}
        {step === 2 && (
          <div className="grid grid-cols-3 gap-2">
            {["beginner", "intermediate", "advanced"].map((e) => (
              <button key={e} className="rounded-lg bg-zinc-900 p-3 text-sm capitalize text-zinc-300">{e}</button>
            ))}
          </div>
        )}
        {step === 3 && (
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {["sel700_chest_press", "sel700_leg_press", "skillmill", "kinesis_personal"].map((eq) => (
              <label key={eq} className="flex items-center gap-2 text-sm text-zinc-300">
                <input type="checkbox" checked={equipment.includes(eq)} onChange={(e) => setEquipment(e.target.checked ? [...equipment, eq] : equipment.filter((x) => x !== eq))} />
                {eq.replace(/_/g, " ")}
              </label>
            ))}
          </div>
        )}
        {step === 4 && (
          <p className="text-sm text-zinc-400">Pick a program from the Library later, or skip for now.</p>
        )}
        <div className="flex gap-2">
          {step > 0 && <button onClick={() => setStep(step - 1)} className="flex-1 rounded-lg border border-zinc-700 py-3 text-zinc-300">Back</button>}
          {step < STEPS.length - 1 ? (
            <button onClick={() => setStep(step + 1)} className="flex-1 rounded-lg bg-red-600 py-3 text-white">Next</button>
          ) : (
            <button onClick={finish} className="flex-1 rounded-lg bg-red-600 py-3 text-white">Finish</button>
          )}
        </div>
      </div>
    </div>
  );
}
