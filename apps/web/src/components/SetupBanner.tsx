"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useState } from "react";
import { api } from "@/core/api-client";
import { useDemoMode } from "@/core/useDemoMode";

type SetupStatus = {
  has_goal: boolean;
  has_gym_profile: boolean;
  has_logged_workout: boolean;
  has_logged_meal: boolean;
  has_ios_pairing: boolean;
};

export function SetupBanner() {
  const isDemo = useDemoMode();
  const [dismissed, setDismissed] = useState(false);
  const { data } = useQuery({
    queryKey: ["setup-status"],
    queryFn: () => api<SetupStatus>("/me/setup-status"),
    enabled: !isDemo,
  });

  if (isDemo || dismissed || !data) return null;
  const done = Object.values(data).filter(Boolean).length;
  if (done >= 5) return null;

  return (
    <div className="flex items-center justify-between gap-2 border-b border-amber-900/40 bg-amber-950/30 px-4 py-2 text-sm text-amber-100">
      <span>
        Finish setup ({done}/5) —{" "}
        <Link href="/onboarding" className="underline">
          continue onboarding
        </Link>
      </span>
      <button type="button" onClick={() => setDismissed(true)} aria-label="Dismiss">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
