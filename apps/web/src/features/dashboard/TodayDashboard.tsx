"use client";

import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  Bot,
  Box,
  ChevronRight,
  ClipboardCheck,
  Dumbbell,
  Flame,
  HeartPulse,
  Sparkles,
  Trophy,
  Utensils,
} from "lucide-react";
import { api } from "@/core/api-client";
import { useAppStore } from "@/core/store";
import { useIsAuthed } from "@/core/useIsAuthed";
import { TodaySuggestionCard } from "@/features/schedule/components/TodaySuggestionCard";
import {
  AnimatedBar,
  AnimatedNumber,
  FadeIn,
  Stagger,
  StaggerItem,
  motion,
} from "@/components/motion";
import { ProgressRing } from "./components/ProgressRing";

const WELCOME_FEATURES = [
  { icon: HeartPulse, color: "text-rose-400", title: "Live recovery heatmap", body: "Every set lights up a 3D muscle model that cools as you recover." },
  { icon: Bot, color: "text-red-400", title: "AI coach everywhere", body: "Reads your readiness, streak and PRs to plan exactly what to train today." },
  { icon: Activity, color: "text-cyan-400", title: "Readiness, streaks & PRs", body: "Auto-regulated load, progress curves and personal records — all tracked for you." },
];

type Readiness = {
  score: number | null;
  band: string;
  advice: string;
  components: Record<string, number | null>;
};

type Streak = { current: number; longest: number; last_workout: string | null };

type PR = {
  exercise_id: string;
  name: string;
  weight_kg: number;
  reps: number;
  e1rm: number;
  achieved_at: string;
};

type Volume = {
  total_sets: number;
  per_muscle: Record<string, { actual: number; target: number; pct: number }>;
};

const BAND_COLOR: Record<string, string> = {
  high: "#34d399",
  moderate: "#fbbf24",
  low: "#f87171",
  unknown: "#71717a",
};

const CARD = "rounded-2xl border border-border bg-gradient-to-br from-surface/80 to-background p-4";

const pretty = (s: string) => s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

function CardLabel({ icon: Icon, color, children, href }: { icon: typeof Activity; color?: string; children: React.ReactNode; href?: string }) {
  const label = (
    <p className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-subtle">
      <Icon className={`h-3 w-3 ${color ?? ""}`} /> {children}
    </p>
  );
  if (!href) return label;
  return (
    <Link href={href} className="flex items-center justify-between text-subtle hover:text-muted">
      {label}
      <ChevronRight className="h-3.5 w-3.5" />
    </Link>
  );
}

function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-surface-2/70 ${className}`} />;
}

function QuickActions() {
  const setDrawerOpen = useAppStore((s) => s.setDrawerOpen);
  const items = [
    { label: "Log workout", icon: Dumbbell, href: "/workouts/new", primary: true },
    { label: "Check-in", icon: ClipboardCheck, href: "/progress" },
    { label: "Log meal", icon: Utensils, href: "/nutrition" },
    { label: "Ask coach", icon: Bot, onClick: () => setDrawerOpen(true) },
  ];
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      {items.map((it) => {
        const Icon = it.icon;
        const inner = (
          <>
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                it.primary ? "bg-red-600 text-white" : "bg-surface-2 text-foreground group-hover:bg-red-600 group-hover:text-white"
              } transition-colors`}
            >
              <Icon className="h-4 w-4" />
            </span>
            <span className="truncate text-sm font-medium text-foreground">{it.label}</span>
          </>
        );
        const cls =
          "group flex items-center gap-2.5 rounded-2xl border border-border bg-surface/60 p-3 transition-colors hover:border-red-700/50 hover:bg-surface";
        return it.href ? (
          <motion.div key={it.label} whileHover={{ y: -3 }} whileTap={{ scale: 0.96 }}>
            <Link href={it.href} className={cls}>
              {inner}
            </Link>
          </motion.div>
        ) : (
          <motion.button key={it.label} type="button" onClick={it.onClick} className={cls} whileHover={{ y: -3 }} whileTap={{ scale: 0.96 }}>
            {inner}
          </motion.button>
        );
      })}
    </div>
  );
}

function ReadinessCard() {
  const { data, isLoading } = useQuery({
    queryKey: ["readiness"],
    queryFn: () => api<Readiness>("/readiness"),
    retry: false,
  });
  const score = data?.score ?? null;
  const color = BAND_COLOR[data?.band ?? "unknown"];
  const needsCheckin = !isLoading && (score == null || data?.band === "low" || data?.band === "unknown");
  return (
    <div className={CARD}>
      <CardLabel icon={Activity} href="/progress">
        Readiness
      </CardLabel>
      {isLoading ? (
        <div className="mt-3 flex items-center gap-4">
          <Skeleton className="h-24 w-24 rounded-full" />
          <Skeleton className="h-10 flex-1" />
        </div>
      ) : (
        <div className="mt-2 flex items-center gap-4">
          <ProgressRing value={score ?? 0} color={color} label={score != null ? String(score) : "—"} sublabel={data?.band ?? ""} />
          <div className="flex-1">
            <p className="text-sm text-muted">
              {data?.advice ?? "Sync health data or log a check-in to see your readiness."}
            </p>
            {needsCheckin && (
              <Link href="/progress" className="mt-2 inline-block text-xs font-medium text-cyan-400 hover:text-cyan-300">
                Log a check-in →
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function StreakCard() {
  const { data, isLoading } = useQuery({
    queryKey: ["me", "streak"],
    queryFn: () => api<Streak>("/me/streak"),
    retry: false,
  });
  const current = data?.current ?? 0;
  return (
    <div className={`${CARD} relative overflow-hidden`}>
      <Flame className="absolute -right-3 -top-2 h-20 w-20 text-orange-500/10" />
      <CardLabel icon={Flame} color="text-orange-400">
        Streak
      </CardLabel>
      {isLoading ? (
        <Skeleton className="mt-3 h-10 w-24" />
      ) : (
        <>
          <p className="mt-2 text-3xl font-bold text-foreground">
            <AnimatedNumber value={current} />
            <span className="ml-1 text-sm font-normal text-subtle">days</span>
          </p>
          <p className="mt-1 text-xs text-subtle">Longest: {data?.longest ?? 0} days</p>
          {current === 0 && <p className="mt-1 text-xs text-orange-400/80">Train today to start a streak.</p>}
        </>
      )}
    </div>
  );
}

function heatBar(ratio: number): string {
  if (ratio > 0.66) return "bg-red-500";
  if (ratio > 0.33) return "bg-amber-500";
  return "bg-emerald-500";
}

function RecoveryCard() {
  const { data, isLoading } = useQuery({
    queryKey: ["heatmap", "current", "dashboard"],
    queryFn: () => api<Record<string, number>>("/heatmap/current"),
    retry: false,
  });
  const entries = Object.entries(data ?? {}).sort((a, b) => b[1] - a[1]);
  const max = entries[0]?.[1] ?? 1;
  const top = entries.slice(0, 5);
  return (
    <div className={CARD}>
      <CardLabel icon={HeartPulse} color="text-rose-400" href="/avatar">
        Muscle recovery
      </CardLabel>
      {isLoading ? (
        <div className="mt-3 space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </div>
      ) : top.length === 0 ? (
        <p className="mt-2 text-xs text-subtle">Log a workout to map muscle recovery.</p>
      ) : (
        <div className="mt-2 space-y-2">
          {top.map(([muscle, heat], index) => {
            const ratio = max > 0 ? heat / max : 0;
            return (
              <Link key={muscle} href={`/avatar?muscle=${muscle}`} className="block transition-opacity hover:opacity-80">
                <div className="flex justify-between text-xs text-muted">
                  <span className="capitalize">{pretty(muscle)}</span>
                  <span className="text-subtle">{ratio > 0.66 ? "fatigued" : ratio > 0.33 ? "working" : "fresh"}</span>
                </div>
                <AnimatedBar
                  ratio={Math.max(0.06, ratio)}
                  barClassName={heatBar(ratio)}
                  delay={index * 0.05}
                  className="mt-0.5"
                />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function RecentPRsCard() {
  const { data, isLoading } = useQuery({
    queryKey: ["analytics", "prs"],
    queryFn: () => api<PR[]>("/analytics/prs"),
    retry: false,
  });
  const prs = (data ?? []).slice(0, 4);
  return (
    <div className={CARD}>
      <CardLabel icon={Trophy} color="text-amber-400" href="/progress">
        Recent PRs
      </CardLabel>
      {isLoading ? (
        <div className="mt-3 space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </div>
      ) : prs.length === 0 ? (
        <p className="mt-2 text-xs text-subtle">Log sets to start setting records.</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {prs.map((p) => (
            <li key={p.exercise_id} className="flex items-center justify-between text-sm">
              <span className="truncate text-muted">{p.name && p.name !== p.exercise_id ? p.name : pretty(p.exercise_id)}</span>
              <span className="ml-2 shrink-0 font-mono text-xs text-amber-300">
                {p.weight_kg}kg × {p.reps}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function WeeklyVolumeCard() {
  const { data, isLoading } = useQuery({
    queryKey: ["analytics", "volume"],
    queryFn: () => api<Volume>("/analytics/volume"),
    retry: false,
  });
  const entries = Object.entries(data?.per_muscle ?? {})
    .sort((a, b) => b[1].actual - a[1].actual)
    .slice(0, 5);
  return (
    <div className={CARD}>
      <CardLabel icon={Activity} color="text-cyan-400" href="/progress">
        Weekly volume
      </CardLabel>
      {isLoading ? (
        <div className="mt-3 space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <p className="mt-2 text-xs text-subtle">No sets logged in the last 7 days.</p>
      ) : (
        <div className="mt-2 space-y-2">
          {entries.map(([muscle, v], index) => (
            <div key={muscle}>
              <div className="flex justify-between text-xs text-muted">
                <span className="capitalize">{muscle.replace(/_/g, " ")}</span>
                <span>
                  {v.actual}/{Math.round(v.target)} sets
                </span>
              </div>
              <AnimatedBar ratio={v.pct / 100} barClassName="bg-cyan-500" delay={index * 0.05} className="mt-0.5" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function TodayDashboard() {
  const authed = useIsAuthed();

  if (!authed) {
    return <WelcomeHero />;
  }

  return (
    <Stagger className="mx-auto max-w-5xl space-y-5 p-6 pb-24">
      <StaggerItem className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-red-500">Today</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-foreground">Your day</h1>
        </div>
        <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }}>
          <Link
            href="/avatar"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong px-3 py-1.5 text-xs text-muted hover:border-cyan-700 hover:text-foreground"
          >
            <Box className="h-3.5 w-3.5" /> 3D Arena
          </Link>
        </motion.div>
      </StaggerItem>

      <StaggerItem>
        <TodaySuggestionCard />
      </StaggerItem>

      <StaggerItem>
        <QuickActions />
      </StaggerItem>

      <StaggerItem className="grid gap-4 lg:grid-cols-3">
        <ReadinessCard />
        <StreakCard />
        <RecoveryCard />
      </StaggerItem>

      <StaggerItem className="grid gap-4 lg:grid-cols-2">
        <RecentPRsCard />
        <WeeklyVolumeCard />
      </StaggerItem>
    </Stagger>
  );
}

function WelcomeHero() {
  return (
    <div className="relative min-h-[calc(100vh-3.5rem)] overflow-hidden">
      {/* Ambient + photographic backdrop */}
      <Image
        src="/images/workout-hero.png"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover opacity-40"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/85 to-background/60" />
      <div
        aria-hidden
        className="pointer-events-none absolute -left-32 top-1/4 h-96 w-96 rounded-full bg-red-600/20 blur-[130px]"
      />

      <FadeIn className="relative mx-auto flex max-w-5xl flex-col px-6 py-16 sm:py-24">
        <motion.span
          className="inline-flex w-fit items-center gap-1.5 rounded-full border border-red-500/20 bg-red-500/10 px-3 py-1 text-xs font-medium text-red-300"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.05 }}
        >
          <Sparkles className="h-3.5 w-3.5" /> 100% free · AI everywhere
        </motion.span>

        <h1 className="mt-5 max-w-2xl text-4xl font-bold leading-[1.1] tracking-tight text-foreground sm:text-5xl">
          Train by recovery.{" "}
          <span className="bg-gradient-to-r from-red-500 to-orange-400 bg-clip-text text-transparent">
            Coached by AI.
          </span>
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
          Sign in to see your live muscle recovery heatmap, daily readiness, streak and the
          session your AI coach planned for today.
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
            <Link
              href="/signup"
              className="group inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-red-900/30 transition hover:bg-red-500"
            >
              Create free account
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </motion.div>
          <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-xl border border-foreground/15 bg-foreground/5 px-6 py-3.5 text-sm font-medium text-foreground backdrop-blur transition hover:border-foreground/30 hover:bg-foreground/10"
            >
              Sign in
            </Link>
          </motion.div>
        </div>

        <Stagger className="mt-14 grid gap-4 sm:grid-cols-3">
          {WELCOME_FEATURES.map(({ icon: Icon, color, title, body }) => (
            <StaggerItem
              key={title}
              className="rounded-2xl border border-foreground/10 bg-surface/50 p-5 backdrop-blur-sm"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-foreground/5 ring-1 ring-foreground/10">
                <Icon className={`h-4 w-4 ${color}`} />
              </span>
              <h3 className="mt-4 text-sm font-semibold text-foreground">{title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted">{body}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </FadeIn>
    </div>
  );
}
