"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, apiForm, getToken } from "@/core/api-client";
import { useIsAuthed } from "@/core/useIsAuthed";
import { AuthPrompt } from "@/components/AuthPrompt";
import { QuickPickSheet, type QuickPickItem } from "@/components/QuickPickSheet";
import { track } from "@/core/analytics";

type TodayData = {
  total: { protein_g: number; carbs_g: number; fat_g: number; kcal: number };
  target: { protein_g: number; carbs_g: number; fat_g: number; kcal: number };
  hydration_ml: number;
  hydration_target_ml: number;
  entries: Array<{ id: string; food_item_id: string; grams: number }>;
};

type Food = { id: string; name: string; kcal: number; protein_g: number; category: string };
type MealTemplate = { id: string; name: string; kcal: number; protein_g: number };

export default function NutritionPage() {
  const [pickOpen, setPickOpen] = useState(false);
  const [mealOpen, setMealOpen] = useState(false);
  const [cameraResult, setCameraResult] = useState<Record<string, unknown> | null>(null);
  const qc = useQueryClient();
  const authed = useIsAuthed();

  const { data: today, isLoading, isError } = useQuery({
    queryKey: ["nutrition", "today"],
    queryFn: () => api<TodayData>("/nutrition/today"),
    enabled: authed,
    retry: false,
  });

  const { data: foods } = useQuery({
    queryKey: ["foods-catalog"],
    queryFn: () => api<Food[]>("/foods?limit=50"),
  });

  const { data: meals } = useQuery({
    queryKey: ["meal-templates"],
    queryFn: () => api<MealTemplate[]>("/meals/templates"),
  });

  const logFood = useMutation({
    mutationFn: (body: { food_id: string; grams: number }) => {
      if (!getToken()) throw new Error("Sign in to log food");
      return api("/nutrition/log", { method: "POST", body: JSON.stringify(body) });
    },
    onSuccess: () => {
      track("food_logged");
      toast.success("Food logged");
      qc.invalidateQueries({ queryKey: ["nutrition"] });
    },
  });

  const hydration = useMutation({
    mutationFn: () => api<{ total_ml: number }>("/nutrition/hydration", { method: "POST", body: JSON.stringify({ ml: 250 }) }),
    onSuccess: (d) => toast.success(`+250ml (${Math.round(d.total_ml)}ml today)`),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ["nutrition", "today"] });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["nutrition"] }),
  });

  const applyMeal = useMutation({
    mutationFn: (templateId: string) =>
      api("/meals/apply", { method: "POST", body: JSON.stringify({ template_id: templateId, meal_slot: "lunch" }) }),
    onSuccess: () => {
      toast.success("Meal logged");
      qc.invalidateQueries({ queryKey: ["nutrition"] });
    },
  });

  const handleCamera = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Image too large (max 10MB)");
      return;
    }
    const fd = new FormData();
    fd.append("file", file);
    const result = await apiForm<Record<string, unknown>>("/nutrition/photo", fd);
    setCameraResult(result);
  };

  const total = today?.total ?? { protein_g: 0, carbs_g: 0, fat_g: 0, kcal: 0 };
  const target = today?.target ?? { protein_g: 180, carbs_g: 250, fat_g: 70, kcal: 2400 };
  const foodItems: QuickPickItem[] = (foods ?? []).map((f) => ({
    id: f.id,
    label: f.name,
    subtitle: `${f.kcal} kcal/100g · ${f.protein_g}g protein`,
    badge: f.category,
  }));

  const empty = authed && !isLoading && (today?.entries?.length ?? 0) === 0;

  return (
    <div className="space-y-6 p-6 pb-24">
      {!authed && <AuthPrompt title="Sign in to track nutrition" />}
      {authed && isError && (
        <p className="rounded-lg bg-red-950/40 px-3 py-2 text-sm text-red-300">Could not load today&apos;s log. Try refreshing.</p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Nutrition</h1>
        <div className="flex gap-2">
          <button type="button" onClick={() => setMealOpen(true)} className="rounded-lg bg-zinc-800 px-3 py-2 text-xs text-white">
            Meal templates
          </button>
          <button type="button" onClick={() => setPickOpen(true)} className="rounded-lg bg-red-600 px-3 py-2 text-xs text-white">
            Log food
          </button>
        </div>
      </div>

      {empty && (
        <div className="rounded-xl border border-dashed border-zinc-700 p-6 text-center">
          <p className="text-sm text-zinc-400">No meals logged today.</p>
          <button type="button" onClick={() => setPickOpen(true)} className="mt-3 text-sm text-red-400">
            Log your first meal →
          </button>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-4">
        {(["Protein", "Carbs", "Fat", "Calories"] as const).map((label, i) => {
          const keys = ["protein_g", "carbs_g", "fat_g", "kcal"] as const;
          const k = keys[i];
          const pct = target[k] > 0 ? Math.min(100, (total[k] / target[k]) * 100) : 0;
          return (
            <div key={label} className="rounded-xl border border-zinc-800 p-4 text-center">
              <div className="relative mx-auto h-20 w-20">
                <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke="#27272a" strokeWidth="3" />
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke="#dc2626" strokeWidth="3" strokeDasharray={`${pct} 100`} />
                </svg>
              </div>
              <p className="mt-2 text-sm text-zinc-400">{label}</p>
              <p className="font-mono text-white">
                {Math.round(total[k])}/{target[k]}
                {k === "kcal" ? "" : "g"}
              </p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-zinc-800 p-4">
          <h2 className="mb-2 font-medium">Hydration</h2>
          <p className="font-mono text-2xl text-cyan-400">
            {(today?.hydration_ml ?? 0) / 1000}L / {(today?.hydration_target_ml ?? 2500) / 1000}L
          </p>
          <button
            type="button"
            onClick={() => hydration.mutate()}
            className="mt-2 rounded bg-cyan-800 px-3 py-2 text-xs text-white"
          >
            +250ml
          </button>
        </div>
        <div className="rounded-xl border border-zinc-800 p-4">
          <h2 className="mb-2 font-medium">Camera log</h2>
          <input type="file" accept="image/*" capture="environment" onChange={handleCamera} className="text-sm text-zinc-400" />
          {cameraResult && (
            <div className="mt-2 rounded bg-zinc-800 p-3 text-sm">
              <p>{String(cameraResult.name)} (~{String(cameraResult.grams_estimate)}g)</p>
              <button
                type="button"
                className="mt-2 rounded bg-red-600 px-3 py-1 text-xs text-white"
                onClick={() => {
                  logFood.mutate({ food_id: String(cameraResult.name), grams: Number(cameraResult.grams_estimate) || 100 });
                  setCameraResult(null);
                }}
              >
                Confirm & Log
              </button>
            </div>
          )}
        </div>
      </div>

      <QuickPickSheet
        open={pickOpen}
        onClose={() => setPickOpen(false)}
        title="Log food"
        items={foodItems}
        categories={[
          { id: "protein", label: "Protein" },
          { id: "carb", label: "Carbs" },
          { id: "fat", label: "Fat" },
          { id: "fruit", label: "Fruit" },
          { id: "snack", label: "Snack" },
        ]}
        onSelect={(item) => logFood.mutate({ food_id: item.id, grams: 100 })}
      />

      <QuickPickSheet
        open={mealOpen}
        onClose={() => setMealOpen(false)}
        title="Meal templates"
        items={(meals ?? []).map((m) => ({
          id: m.id,
          label: m.name,
          subtitle: `${m.kcal} kcal · ${m.protein_g}g protein`,
        }))}
        onSelect={(item) => applyMeal.mutate(item.id)}
      />
    </div>
  );
}
