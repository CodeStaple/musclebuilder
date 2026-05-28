"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Dumbbell } from "lucide-react";
import { api } from "@/core/api-client";
import { ExerciseVideoSheet } from "@/features/workouts/components/ExerciseVideoSheet";
import { ExerciseTechniqueCard } from "@/features/workouts/components/ExerciseTechniqueCard";
import { EquipmentRecommendationCard } from "@/features/equipment/components/EquipmentRecommendationCard";
import { EquipmentExerciseList } from "@/features/equipment/components/EquipmentExerciseList";
import { MuscleActivationBar } from "@/features/equipment/components/MuscleActivationBar";

const EquipmentAnatomyHero = dynamic(
  () =>
    import("@/features/equipment/components/EquipmentAnatomyHero").then((m) => m.EquipmentAnatomyHero),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center text-xs text-zinc-500">
        Loading anatomy…
      </div>
    ),
  },
);

type Equipment = {
  id: string;
  name: string;
  line?: string;
  image_url?: string;
  primary_muscles?: Record<string, number>;
  secondary_muscles?: Record<string, number>;
  movement_pattern?: string;
  manufacturer?: string;
};

type RankedExercise = {
  exercise_id: string;
  name: string;
  score: number;
  freshness: number;
  is_compound: boolean;
  days_since_last: number | null;
  last_session: { weight_kg: number; reps: number; rpe: number | null; date: string | null } | null;
  personal_best: { weight_kg: number; reps: number; estimated_1rm: number; date: string | null } | null;
  prescription: { sets: number; reps: number; weight_kg: number; rpe: number; source: "default" | "progression" };
  primary_muscles: string[];
  secondary_muscles: string[];
  cues: string[];
  video_url?: string | null;
};

type Recommendation = {
  equipment_id: string;
  equipment_name?: string;
  headline: string;
  rationale: string;
  recommended: RankedExercise | null;
  ranked: RankedExercise[];
  muscle_freshness: Record<string, number>;
  muscle_freshness_mean?: number;
};

export default function EquipmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [video, setVideo] = useState<{ id: string; name: string; muscles: string[] } | null>(null);

  const { data: eq, isLoading: loadingEq } = useQuery({
    queryKey: ["equipment", id],
    queryFn: () => api<Equipment>(`/equipment/${encodeURIComponent(id)}`),
  });

  const { data: rec, isLoading: loadingRec } = useQuery({
    queryKey: ["equipment-recommendation", id],
    queryFn: () => api<Recommendation>(`/equipment/${encodeURIComponent(id)}/recommendation`),
  });

  const activations = useMemo(() => {
    const primary = eq?.primary_muscles ?? {};
    const secondary = eq?.secondary_muscles ?? {};
    const freshness = rec?.muscle_freshness ?? {};
    return { primary, secondary, freshness };
  }, [eq, rec]);

  return (
    <div className="space-y-6 p-6 pb-24 max-w-5xl">
      <Link
        href="/equipment"
        className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white"
      >
        <ArrowLeft className="h-3 w-3" />
        All equipment
      </Link>

      {/* Hero: 3D anatomy + metadata */}
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="relative h-[420px] overflow-hidden rounded-2xl border border-zinc-800 bg-gradient-to-b from-zinc-900 via-zinc-950 to-black">
          <EquipmentAnatomyHero activations={activations} rotationSpeed={0.18} />
          {/* Equipment image inset */}
          {eq?.image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={eq.image_url}
              alt={eq.name}
              className="pointer-events-none absolute bottom-3 right-3 h-20 w-28 rounded-lg border border-zinc-800 bg-zinc-950 object-cover opacity-90 shadow-xl"
            />
          )}
        </div>

        <div className="space-y-4">
          {loadingEq ? (
            <div className="h-32 animate-pulse rounded-xl bg-zinc-900" />
          ) : eq ? (
            <div>
              <p className="text-xs uppercase tracking-wide text-zinc-500">
                {eq.manufacturer ?? "Equipment"}
                {eq.line ? ` · ${eq.line}` : ""}
              </p>
              <h1 className="mt-0.5 text-2xl font-bold leading-tight">{eq.name}</h1>
              {eq.movement_pattern && (
                <span className="mt-2 inline-block rounded-full bg-zinc-800 px-2 py-0.5 text-xs capitalize text-zinc-300">
                  {eq.movement_pattern}
                </span>
              )}
            </div>
          ) : (
            <p className="text-sm text-zinc-400">Equipment not found.</p>
          )}

          {eq?.primary_muscles && Object.keys(eq.primary_muscles).length > 0 && (
            <div>
              <p className="mb-2 text-xs uppercase tracking-wide text-zinc-500">
                Muscle activation
              </p>
              <MuscleActivationBar
                muscles={eq.primary_muscles}
                freshness={rec?.muscle_freshness}
              />
            </div>
          )}

          {eq?.secondary_muscles && Object.keys(eq.secondary_muscles).length > 0 && (
            <div>
              <p className="mb-2 text-xs uppercase tracking-wide text-zinc-500">Synergists</p>
              <MuscleActivationBar
                muscles={eq.secondary_muscles}
                freshness={rec?.muscle_freshness}
              />
            </div>
          )}
        </div>
      </div>

      {/* Recommendation */}
      {loadingRec ? (
        <div className="h-48 animate-pulse rounded-2xl bg-zinc-900" />
      ) : rec ? (
        <EquipmentRecommendationCard data={rec} />
      ) : null}

      {/* Technique guide for the recommended exercise */}
      {rec?.recommended && (
        <ExerciseTechniqueCard
          exerciseId={rec.recommended.exercise_id}
          exerciseName={rec.recommended.name}
          cues={rec.recommended.cues}
          equipmentId={id}
        />
      )}

      {/* Ranked exercise list */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-zinc-300">
            All exercises on this equipment
            {rec?.ranked.length ? (
              <span className="ml-2 text-xs text-zinc-500">({rec.ranked.length})</span>
            ) : null}
          </h2>
          <p className="text-[11px] text-zinc-600">Sorted by recovery score for today</p>
        </div>

        {loadingRec ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-20 animate-pulse rounded-xl bg-zinc-900" />
            ))}
          </div>
        ) : rec ? (
          <EquipmentExerciseList
            ranked={rec.ranked}
            onPreview={(ex) => setVideo(ex)}
          />
        ) : (
          <div className="rounded-xl border border-dashed border-zinc-800 p-6 text-center text-sm text-zinc-500">
            <Dumbbell className="mx-auto h-6 w-6 text-zinc-700" />
            <p className="mt-2">No exercises found.</p>
          </div>
        )}
      </section>

      {video && (
        <ExerciseVideoSheet
          open={!!video}
          onClose={() => setVideo(null)}
          exerciseId={video.id}
          exerciseName={video.name}
          muscles={video.muscles}
        />
      )}
    </div>
  );
}
