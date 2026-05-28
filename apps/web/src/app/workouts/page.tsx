"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import Link from "next/link";
import { api } from "@/core/api-client";

export default function WorkoutsPage() {
  const { data: sessions } = useQuery({
    queryKey: ["workouts"],
    queryFn: () => api<Array<{ id: string; started_at: string; finished_at: string | null }>>("/workouts"),
  });

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Workouts</h1>
        <Link href="/workouts/new" className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white">New Workout</Link>
      </div>
      <ul className="space-y-2">
        {(sessions || []).map((s) => (
          <li key={s.id} className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
            <div className="flex justify-between text-sm">
              <span>{new Date(s.started_at).toLocaleString()}</span>
              <span className={s.finished_at ? "text-green-400" : "text-amber-400"}>{s.finished_at ? "Complete" : "In progress"}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
