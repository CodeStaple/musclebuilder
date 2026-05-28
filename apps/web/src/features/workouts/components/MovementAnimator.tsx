"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { AnimationPattern } from "@/features/workouts/lib/exerciseTechnique";

type Props = {
  pattern: AnimationPattern;
  /** Loop period in seconds (one full eccentric+concentric cycle) */
  cycleSeconds?: number;
};

/**
 * Stick-figure SVG animation for major movement patterns.
 * Uses a single oscillating `phase` value 0..1 (1 = top / lockout, 0 = bottom / stretched).
 * Light on the GPU — pure SVG transforms, runs at ~60 FPS via rAF.
 */
export function MovementAnimator({ pattern, cycleSeconds = 4 }: Props) {
  const [phase, setPhase] = useState(0);
  const [playing, setPlaying] = useState(true);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);
  const pausedAtRef = useRef<number>(0);

  useEffect(() => {
    if (!playing) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      startRef.current = null;
      return;
    }
    const step = (ts: number) => {
      if (startRef.current == null) startRef.current = ts - pausedAtRef.current * 1000;
      const elapsed = (ts - startRef.current) / 1000;
      // smooth ease in/out between 0 and 1 each half-cycle
      const t = (elapsed % cycleSeconds) / cycleSeconds;
      const p = 0.5 - 0.5 * Math.cos(2 * Math.PI * t);
      setPhase(p);
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      // Persist phase so resuming continues where we paused.
      pausedAtRef.current = (phase / 1) * cycleSeconds;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, cycleSeconds]);

  const phaseLabel = phase < 0.4 ? "Bottom / Stretch" : phase > 0.6 ? "Top / Lockout" : "Mid-rep";

  return (
    <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-gradient-to-b from-zinc-900/60 to-zinc-950">
      <div className="absolute left-3 top-3 z-10 flex items-center gap-2 rounded-full bg-black/40 px-2 py-1 text-[10px] backdrop-blur">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
        <span className="text-zinc-300">{phaseLabel}</span>
      </div>
      <button
        type="button"
        onClick={() => setPlaying((p) => !p)}
        className="absolute right-3 top-3 z-10 rounded-full bg-black/40 p-1.5 text-zinc-200 backdrop-blur hover:bg-black/60"
        aria-label={playing ? "Pause animation" : "Play animation"}
      >
        {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
      </button>

      <svg viewBox="0 0 320 240" className="h-full w-full" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="floor" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#1f1f25" />
            <stop offset="100%" stopColor="#0a0a0c" />
          </linearGradient>
          <linearGradient id="bar" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#ef4444" />
          </linearGradient>
          <linearGradient id="body" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#3f3f46" />
            <stop offset="100%" stopColor="#18181b" />
          </linearGradient>
          <linearGradient id="muscle" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#fda4a4" />
            <stop offset="100%" stopColor="#fb7185" />
          </linearGradient>
          <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#ef4444" />
          </marker>
        </defs>
        <rect width="320" height="240" fill="#0a0a0c" />
        <rect x="0" y="210" width="320" height="30" fill="url(#floor)" />
        {/* Subtle grid baseline */}
        <line x1="0" x2="320" y1="210" y2="210" stroke="#27272a" strokeWidth="1" />

        <Figure pattern={pattern} phase={phase} />
      </svg>
    </div>
  );
}

function Figure({ pattern, phase }: { pattern: AnimationPattern; phase: number }) {
  switch (pattern) {
    case "chest_press":
      return <ChestPress phase={phase} />;
    case "overhead_press":
      return <OverheadPress phase={phase} />;
    case "row":
      return <Row phase={phase} />;
    case "pulldown":
      return <Pulldown phase={phase} />;
    case "squat":
      return <Squat phase={phase} />;
    case "deadlift":
      return <Deadlift phase={phase} />;
    case "hinge":
      return <Hinge phase={phase} />;
    case "curl":
      return <Curl phase={phase} />;
    case "extension":
      return <Extension phase={phase} />;
    case "raise":
      return <LateralRaise phase={phase} />;
    case "fly":
      return <Fly phase={phase} />;
    case "isometric":
      return <Plank />;
    default:
      return null;
  }
}

const PRIMARY = "#fda4a4";
const ARM_W = 9;
const FOREARM_W = 8;

/**
 * Seated chest press, side view.
 * phase 1 = arms fully extended forward (lockout)
 * phase 0 = arms bent, handles near chest (deep stretch)
 *
 * The lifter faces right; handles travel left↔right along a horizontal ROM track.
 */
function ChestPress({ phase }: { phase: number }) {
  const shoulder = { x: 105, y: 105 };
  const minReach = 25;
  const maxReach = 105;
  const reach = minReach + phase * (maxReach - minReach);
  const handleX = shoulder.x + reach;
  const handleY = shoulder.y;
  // Elbow bends out as the arm retracts. We solve for an elbow that keeps
  // forearm + upper arm length constant (cheap 2-bone IK).
  const upperLen = 32;
  const foreLen = 32;
  const dx = handleX - shoulder.x;
  const dy = handleY - shoulder.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  // Distance from shoulder-wrist line to elbow:
  const totalLen = upperLen + foreLen;
  const t = dist / totalLen;
  // Drop the elbow downward (away from the chest) when bent
  const sag = Math.max(0, Math.sqrt(Math.max(0, totalLen * totalLen / 4 - dist * dist / 4)));
  const midX = (shoulder.x + handleX) / 2;
  const midY = (shoulder.y + handleY) / 2 + sag * (1 - t * 0.4);

  return (
    <g>
      {/* ── machine frame ── */}
      <rect x="195" y="60" width="14" height="155" rx="4" fill="#27272a" stroke="#3f3f46" />
      <rect x="35" y="200" width="180" height="10" rx="3" fill="#27272a" />
      <rect x="50" y="60" width="14" height="155" rx="4" fill="#27272a" stroke="#3f3f46" />
      {/* weight stack hint */}
      {[0, 1, 2, 3, 4].map((i) => (
        <rect
          key={i}
          x="38"
          y={140 - i * 14}
          width="12"
          height="12"
          rx="2"
          fill={i === 0 ? "#dc2626" : "#3f3f46"}
        />
      ))}

      {/* ── seat ── */}
      <rect x="75" y="155" width="60" height="14" rx="3" fill="#52525b" />
      {/* backrest */}
      <rect x="125" y="80" width="14" height="78" rx="3" fill="#52525b" />

      {/* ── lifter (side profile facing right) ── */}
      {/* head */}
      <circle cx="118" cy="78" r="11" fill="url(#body)" />
      {/* neck */}
      <line x1="118" y1="88" x2="118" y2="95" stroke="#3f3f46" strokeWidth="6" strokeLinecap="round" />
      {/* torso */}
      <path
        d="M 100,95 Q 95,130 105,160 L 130,160 Q 132,130 128,95 Z"
        fill="url(#body)"
      />
      {/* hip + thigh (seated) */}
      <rect x="105" y="160" width="50" height="14" rx="5" fill="url(#body)" />
      {/* shin */}
      <line x1="150" y1="170" x2="150" y2="210" stroke="url(#body)" strokeWidth="12" strokeLinecap="round" />
      {/* foot */}
      <line x1="150" y1="210" x2="170" y2="210" stroke="url(#body)" strokeWidth="6" strokeLinecap="round" />

      {/* ── ROM track (faint dashed arc showing handle path) ── */}
      <line
        x1={shoulder.x + minReach}
        y1={shoulder.y}
        x2={shoulder.x + maxReach}
        y2={shoulder.y}
        stroke="#52525b"
        strokeWidth="1"
        strokeDasharray="3 4"
        opacity="0.5"
      />
      <circle cx={shoulder.x + minReach} cy={shoulder.y} r="2.5" fill="#52525b" />
      <circle cx={shoulder.x + maxReach} cy={shoulder.y} r="2.5" fill="#52525b" />

      {/* ── arm (2-bone, dynamic) ── */}
      <line
        x1={shoulder.x}
        y1={shoulder.y}
        x2={midX}
        y2={midY}
        stroke={PRIMARY}
        strokeWidth={ARM_W}
        strokeLinecap="round"
      />
      <line
        x1={midX}
        y1={midY}
        x2={handleX}
        y2={handleY}
        stroke={PRIMARY}
        strokeWidth={FOREARM_W}
        strokeLinecap="round"
      />
      {/* elbow joint */}
      <circle cx={midX} cy={midY} r="4" fill="#7f1d1d" stroke="#fda4a4" strokeWidth="1" />

      {/* ── handle ── */}
      <line
        x1={handleX - 4}
        y1={handleY - 14}
        x2={handleX - 4}
        y2={handleY + 14}
        stroke="#27272a"
        strokeWidth="4"
      />
      <circle cx={handleX} cy={handleY} r="9" fill="url(#bar)" stroke="#7f1d1d" strokeWidth="1.5" />

      {/* ── direction arrow ── */}
      <line
        x1={handleX - 10 * (phase > 0.5 ? 1 : -1)}
        y1={handleY - 22}
        x2={handleX + 10 * (phase > 0.5 ? 1 : -1)}
        y2={handleY - 22}
        stroke="#ef4444"
        strokeWidth="2"
        markerEnd="url(#arrow)"
        opacity="0.85"
      />
    </g>
  );
}

/**
 * Standing person silhouette (side or front depending on caller).
 * Reusable so each pattern only has to draw the moving parts.
 */
function StandingTorso({ x = 160, hipY = 145 }: { x?: number; hipY?: number }) {
  return (
    <g>
      <circle cx={x} cy={hipY - 70} r="13" fill="url(#body)" />
      <line x1={x} y1={hipY - 57} x2={x} y2={hipY - 50} stroke="#3f3f46" strokeWidth="7" strokeLinecap="round" />
      <path
        d={`M ${x - 16},${hipY - 50} Q ${x - 19},${hipY - 20} ${x - 14},${hipY} L ${x + 14},${hipY} Q ${x + 19},${hipY - 20} ${x + 16},${hipY - 50} Z`}
        fill="url(#body)"
      />
      {/* legs */}
      <line x1={x - 8} y1={hipY} x2={x - 8} y2="210" stroke="url(#body)" strokeWidth="14" strokeLinecap="round" />
      <line x1={x + 8} y1={hipY} x2={x + 8} y2="210" stroke="url(#body)" strokeWidth="14" strokeLinecap="round" />
    </g>
  );
}

function OverheadPress({ phase }: { phase: number }) {
  const barY = 100 - phase * 50;
  return (
    <g>
      <StandingTorso x={160} hipY={145} />
      {/* arms */}
      <line x1="147" y1="98" x2="135" y2={barY + 18} stroke={PRIMARY} strokeWidth={ARM_W} strokeLinecap="round" />
      <line x1="173" y1="98" x2="185" y2={barY + 18} stroke={PRIMARY} strokeWidth={ARM_W} strokeLinecap="round" />
      <line x1="135" y1={barY + 18} x2="135" y2={barY} stroke={PRIMARY} strokeWidth={FOREARM_W} strokeLinecap="round" />
      <line x1="185" y1={barY + 18} x2="185" y2={barY} stroke={PRIMARY} strokeWidth={FOREARM_W} strokeLinecap="round" />
      {/* bar */}
      <line x1="80" y1={barY} x2="240" y2={barY} stroke="url(#bar)" strokeWidth="7" strokeLinecap="round" />
      <circle cx="80" cy={barY} r="10" fill="#27272a" stroke="#7f1d1d" />
      <circle cx="240" cy={barY} r="10" fill="#27272a" stroke="#7f1d1d" />
      {/* ROM */}
      <line x1="200" y1="50" x2="200" y2="100" stroke="#52525b" strokeDasharray="3 4" opacity="0.4" />
      <line
        x1="210"
        y1={barY - 15}
        x2="210"
        y2={barY + 15 - phase * 30}
        stroke="#ef4444"
        strokeWidth="2"
        markerEnd="url(#arrow)"
        opacity="0.85"
      />
    </g>
  );
}

function Row({ phase }: { phase: number }) {
  // Seated cable row. Handle travels horizontally toward the lifter.
  const shoulder = { x: 215, y: 115 };
  const handleX = 145 - phase * 65;
  const handleY = shoulder.y + 5;
  const midX = (shoulder.x + handleX) / 2;
  const midY = shoulder.y + (phase < 0.5 ? 0 : 12);
  return (
    <g>
      {/* cable column behind lifter */}
      <rect x="40" y="55" width="14" height="155" rx="3" fill="#27272a" />
      {/* cable */}
      <line x1="47" y1="105" x2={handleX} y2={handleY} stroke="#52525b" strokeWidth="1.5" />
      {/* seat / platform */}
      <rect x="190" y="180" width="100" height="12" rx="3" fill="#52525b" />
      <rect x="190" y="120" width="12" height="60" rx="3" fill="#27272a" />
      {/* lifter (seated facing left) */}
      <circle cx="225" cy="88" r="11" fill="url(#body)" />
      <line x1="225" y1="99" x2="225" y2="106" stroke="#3f3f46" strokeWidth="6" strokeLinecap="round" />
      <path
        d="M 210,108 Q 205,140 215,170 L 240,170 Q 250,140 240,108 Z"
        fill="url(#body)"
      />
      <line x1="240" y1="170" x2="280" y2="170" stroke="url(#body)" strokeWidth="14" strokeLinecap="round" />
      {/* arm */}
      <line x1={shoulder.x} y1={shoulder.y} x2={midX} y2={midY} stroke={PRIMARY} strokeWidth={ARM_W} strokeLinecap="round" />
      <line x1={midX} y1={midY} x2={handleX} y2={handleY} stroke={PRIMARY} strokeWidth={FOREARM_W} strokeLinecap="round" />
      {/* handle */}
      <line x1={handleX - 8} y1={handleY - 6} x2={handleX - 8} y2={handleY + 6} stroke="#27272a" strokeWidth="3" />
      <circle cx={handleX} cy={handleY} r="9" fill="url(#bar)" stroke="#7f1d1d" />
      {/* ROM track */}
      <line x1="80" y1={handleY} x2="145" y2={handleY} stroke="#52525b" strokeDasharray="3 4" opacity="0.4" />
      {/* arrow */}
      <line
        x1={handleX + (phase > 0.5 ? 12 : -12)}
        y1={handleY - 20}
        x2={handleX - (phase > 0.5 ? 12 : -12)}
        y2={handleY - 20}
        stroke="#ef4444"
        strokeWidth="2"
        markerEnd="url(#arrow)"
        opacity="0.85"
      />
    </g>
  );
}

function Pulldown({ phase }: { phase: number }) {
  const handleY = 60 + (1 - phase) * 60; // pulled down vs stretched up
  return (
    <g>
      {/* cable tower */}
      <rect x="153" y="20" width="14" height="40" rx="3" fill="#27272a" />
      <rect x="120" y="55" width="80" height="10" rx="2" fill="#27272a" />
      {/* cable */}
      <line x1="160" y1="65" x2="160" y2={handleY} stroke="#52525b" strokeWidth="1.5" />
      {/* bar */}
      <line x1="105" y1={handleY} x2="215" y2={handleY} stroke="url(#bar)" strokeWidth="6" strokeLinecap="round" />
      {/* seat */}
      <rect x="135" y="195" width="50" height="12" rx="3" fill="#52525b" />
      <rect x="130" y="180" width="60" height="8" rx="3" fill="#52525b" />
      {/* lifter */}
      <circle cx="160" cy="155" r="11" fill="url(#body)" />
      <path
        d="M 145,165 Q 140,180 148,200 L 172,200 Q 180,180 175,165 Z"
        fill="url(#body)"
      />
      {/* arms */}
      <line x1="151" y1="160" x2="110" y2={handleY} stroke={PRIMARY} strokeWidth={ARM_W} strokeLinecap="round" />
      <line x1="169" y1="160" x2="210" y2={handleY} stroke={PRIMARY} strokeWidth={ARM_W} strokeLinecap="round" />
      {/* arrow */}
      <line
        x1="230"
        y1={handleY - 15}
        x2="230"
        y2={handleY + (phase > 0.5 ? -15 : 15)}
        stroke="#ef4444"
        strokeWidth="2"
        markerEnd="url(#arrow)"
        opacity="0.85"
      />
    </g>
  );
}

function Squat({ phase }: { phase: number }) {
  const hipY = 120 + (1 - phase) * 35;
  const kneeY = hipY + 38;
  return (
    <g>
      {/* head */}
      <circle cx="160" cy={hipY - 70} r="13" fill="url(#body)" />
      {/* bar across traps */}
      <line x1="100" y1={hipY - 60} x2="220" y2={hipY - 60} stroke="url(#bar)" strokeWidth="7" strokeLinecap="round" />
      <circle cx="100" cy={hipY - 60} r="11" fill="#27272a" stroke="#7f1d1d" />
      <circle cx="220" cy={hipY - 60} r="11" fill="#27272a" stroke="#7f1d1d" />
      {/* torso */}
      <path
        d={`M 144,${hipY - 55} Q 138,${hipY - 25} 148,${hipY} L 172,${hipY} Q 182,${hipY - 25} 176,${hipY - 55} Z`}
        fill="url(#body)"
      />
      {/* thighs */}
      <line x1="155" y1={hipY} x2="138" y2={kneeY} stroke={PRIMARY} strokeWidth="11" strokeLinecap="round" />
      <line x1="165" y1={hipY} x2="182" y2={kneeY} stroke={PRIMARY} strokeWidth="11" strokeLinecap="round" />
      {/* shins */}
      <line x1="138" y1={kneeY} x2="138" y2="210" stroke={PRIMARY} strokeWidth="9" strokeLinecap="round" />
      <line x1="182" y1={kneeY} x2="182" y2="210" stroke={PRIMARY} strokeWidth="9" strokeLinecap="round" />
      {/* arrow */}
      <line
        x1="245"
        y1={hipY - 30}
        x2="245"
        y2={hipY + 5 - phase * 30}
        stroke="#ef4444"
        strokeWidth="2"
        markerEnd="url(#arrow)"
        opacity="0.85"
      />
    </g>
  );
}

function Deadlift({ phase }: { phase: number }) {
  const barY = 205 - phase * 65;
  const hipY = 155 - phase * 18;
  const torsoAngle = (1 - phase) * 50; // 0° tall, 50° forward hinge
  const rad = (torsoAngle * Math.PI) / 180;
  const shoulderX = 160 - 45 * Math.sin(rad);
  const shoulderY = hipY - 45 * Math.cos(rad);
  return (
    <g>
      {/* head */}
      <circle cx={shoulderX - 10 * Math.sin(rad)} cy={shoulderY - 14 * Math.cos(rad)} r="11" fill="url(#body)" />
      {/* torso */}
      <line x1="160" y1={hipY} x2={shoulderX} y2={shoulderY} stroke="url(#body)" strokeWidth="22" strokeLinecap="round" />
      {/* legs */}
      <line x1="150" y1={hipY} x2="146" y2="210" stroke={PRIMARY} strokeWidth="10" strokeLinecap="round" />
      <line x1="170" y1={hipY} x2="174" y2="210" stroke={PRIMARY} strokeWidth="10" strokeLinecap="round" />
      {/* arms hanging straight down to bar */}
      <line x1={shoulderX - 8} y1={shoulderY + 5} x2="145" y2={barY} stroke={PRIMARY} strokeWidth={ARM_W} strokeLinecap="round" />
      <line x1={shoulderX + 8} y1={shoulderY + 5} x2="175" y2={barY} stroke={PRIMARY} strokeWidth={ARM_W} strokeLinecap="round" />
      {/* bar */}
      <line x1="85" y1={barY} x2="235" y2={barY} stroke="url(#bar)" strokeWidth="7" strokeLinecap="round" />
      <circle cx="85" cy={barY} r="13" fill="#27272a" stroke="#7f1d1d" />
      <circle cx="235" cy={barY} r="13" fill="#27272a" stroke="#7f1d1d" />
      {/* arrow */}
      <line
        x1="265"
        y1={barY - 15}
        x2="265"
        y2={barY + (phase > 0.5 ? -15 : 25)}
        stroke="#ef4444"
        strokeWidth="2"
        markerEnd="url(#arrow)"
        opacity="0.85"
      />
    </g>
  );
}

function Hinge({ phase }: { phase: number }) {
  const torsoAngle = 60 * (1 - phase);
  const rad = (torsoAngle * Math.PI) / 180;
  const hipY = 145;
  const shoulderX = 160 - 60 * Math.sin(rad);
  const shoulderY = hipY - 60 * Math.cos(rad);
  const barX = shoulderX + 10 * Math.sin(rad);
  const barY = shoulderY + 50 - 10 * Math.cos(rad);
  return (
    <g>
      <circle cx={shoulderX - 12 * Math.sin(rad)} cy={shoulderY - 14 * Math.cos(rad)} r="11" fill="url(#body)" />
      <line x1="160" y1={hipY} x2={shoulderX} y2={shoulderY} stroke="url(#body)" strokeWidth="22" strokeLinecap="round" />
      <line x1="152" y1={hipY} x2="148" y2="210" stroke={PRIMARY} strokeWidth="10" strokeLinecap="round" />
      <line x1="168" y1={hipY} x2="172" y2="210" stroke={PRIMARY} strokeWidth="10" strokeLinecap="round" />
      <line x1={shoulderX} y1={shoulderY} x2={barX} y2={barY} stroke={PRIMARY} strokeWidth={ARM_W} strokeLinecap="round" />
      <line x1={barX - 35} y1={barY} x2={barX + 35} y2={barY} stroke="url(#bar)" strokeWidth="6" strokeLinecap="round" />
      <circle cx={barX - 35} cy={barY} r="9" fill="#27272a" stroke="#7f1d1d" />
      <circle cx={barX + 35} cy={barY} r="9" fill="#27272a" stroke="#7f1d1d" />
    </g>
  );
}

function Curl({ phase }: { phase: number }) {
  const wristY = 175 - phase * 70;
  return (
    <g>
      <StandingTorso x={160} hipY={150} />
      {/* upper arms pinned by sides */}
      <line x1="146" y1="105" x2="138" y2="155" stroke={PRIMARY} strokeWidth={ARM_W} strokeLinecap="round" />
      <line x1="174" y1="105" x2="182" y2="155" stroke={PRIMARY} strokeWidth={ARM_W} strokeLinecap="round" />
      {/* forearms */}
      <line x1="138" y1="155" x2="138" y2={wristY} stroke={PRIMARY} strokeWidth={FOREARM_W} strokeLinecap="round" />
      <line x1="182" y1="155" x2="182" y2={wristY} stroke={PRIMARY} strokeWidth={FOREARM_W} strokeLinecap="round" />
      {/* bar */}
      <line x1="110" y1={wristY} x2="210" y2={wristY} stroke="url(#bar)" strokeWidth="6" strokeLinecap="round" />
      <circle cx="110" cy={wristY} r="9" fill="#27272a" stroke="#7f1d1d" />
      <circle cx="210" cy={wristY} r="9" fill="#27272a" stroke="#7f1d1d" />
      {/* arrow */}
      <line
        x1="240"
        y1={wristY + 15}
        x2="240"
        y2={wristY + (phase > 0.5 ? 5 : 35)}
        stroke="#ef4444"
        strokeWidth="2"
        markerEnd="url(#arrow)"
        opacity="0.85"
      />
    </g>
  );
}

function Extension({ phase }: { phase: number }) {
  // Triceps pushdown — cable from above, arms extend down
  const wristY = 130 + phase * 50;
  return (
    <g>
      {/* cable tower */}
      <rect x="153" y="20" width="14" height="40" rx="3" fill="#27272a" />
      <line x1="160" y1="60" x2="160" y2={wristY} stroke="#52525b" strokeWidth="1.5" />
      {/* lifter (front view) */}
      <StandingTorso x={160} hipY={155} />
      {/* upper arms pinned */}
      <line x1="148" y1="108" x2="145" y2="130" stroke={PRIMARY} strokeWidth={ARM_W} strokeLinecap="round" />
      <line x1="172" y1="108" x2="175" y2="130" stroke={PRIMARY} strokeWidth={ARM_W} strokeLinecap="round" />
      {/* forearms (extension) */}
      <line x1="145" y1="130" x2="150" y2={wristY} stroke={PRIMARY} strokeWidth={FOREARM_W} strokeLinecap="round" />
      <line x1="175" y1="130" x2="170" y2={wristY} stroke={PRIMARY} strokeWidth={FOREARM_W} strokeLinecap="round" />
      {/* bar/rope */}
      <line x1="138" y1={wristY} x2="182" y2={wristY} stroke="url(#bar)" strokeWidth="5" strokeLinecap="round" />
      {/* arrow */}
      <line
        x1="210"
        y1={wristY - 15}
        x2="210"
        y2={wristY + (phase > 0.5 ? -5 : 20)}
        stroke="#ef4444"
        strokeWidth="2"
        markerEnd="url(#arrow)"
        opacity="0.85"
      />
    </g>
  );
}

function LateralRaise({ phase }: { phase: number }) {
  // Arms sweep from sides up to shoulder height
  const angle = phase * 80; // 0° = arms down, 80° = arms at shoulder
  const rad = (angle * Math.PI) / 180;
  const armLen = 55;
  const lWristX = 146 - armLen * Math.sin(rad);
  const lWristY = 100 + armLen * Math.cos(rad);
  const rWristX = 174 + armLen * Math.sin(rad);
  const rWristY = 100 + armLen * Math.cos(rad);
  return (
    <g>
      <StandingTorso x={160} hipY={150} />
      {/* arms */}
      <line x1="146" y1="100" x2={lWristX} y2={lWristY} stroke={PRIMARY} strokeWidth={ARM_W} strokeLinecap="round" />
      <line x1="174" y1="100" x2={rWristX} y2={rWristY} stroke={PRIMARY} strokeWidth={ARM_W} strokeLinecap="round" />
      {/* dumbbells */}
      <circle cx={lWristX} cy={lWristY} r="11" fill="url(#bar)" stroke="#7f1d1d" />
      <circle cx={rWristX} cy={rWristY} r="11" fill="url(#bar)" stroke="#7f1d1d" />
      {/* ROM arc */}
      <path
        d={`M 90,155 A 55,55 0 0,1 145,100`}
        stroke="#52525b"
        strokeDasharray="3 4"
        fill="none"
        opacity="0.35"
      />
      <path
        d={`M 175,100 A 55,55 0 0,1 230,155`}
        stroke="#52525b"
        strokeDasharray="3 4"
        fill="none"
        opacity="0.35"
      />
    </g>
  );
}

function Fly({ phase }: { phase: number }) {
  // Cable / pec-deck fly — arms sweep horizontal arc
  const armSpread = 30 + (1 - phase) * 50;
  return (
    <g>
      <StandingTorso x={160} hipY={150} />
      {/* arms */}
      <line x1="160" y1="115" x2={160 - armSpread} y2="125" stroke={PRIMARY} strokeWidth={ARM_W} strokeLinecap="round" />
      <line x1="160" y1="115" x2={160 + armSpread} y2="125" stroke={PRIMARY} strokeWidth={ARM_W} strokeLinecap="round" />
      {/* handles */}
      <circle cx={160 - armSpread} cy="125" r="9" fill="url(#bar)" stroke="#7f1d1d" />
      <circle cx={160 + armSpread} cy="125" r="9" fill="url(#bar)" stroke="#7f1d1d" />
      {/* cable lines */}
      <line x1={160 - armSpread - 9} y1="125" x2="40" y2="80" stroke="#52525b" strokeWidth="1.5" />
      <line x1={160 + armSpread + 9} y1="125" x2="280" y2="80" stroke="#52525b" strokeWidth="1.5" />
      {/* anchors */}
      <rect x="34" y="70" width="14" height="20" rx="2" fill="#27272a" />
      <rect x="272" y="70" width="14" height="20" rx="2" fill="#27272a" />
    </g>
  );
}

function Plank() {
  return (
    <g>
      {/* body horizontal */}
      <line x1="80" y1="170" x2="240" y2="170" stroke="url(#body)" strokeWidth="22" strokeLinecap="round" />
      <circle cx="80" cy="170" r="13" fill="url(#body)" />
      {/* forearms */}
      <line x1="95" y1="170" x2="95" y2="200" stroke={PRIMARY} strokeWidth="9" strokeLinecap="round" />
      <line x1="95" y1="200" x2="130" y2="200" stroke={PRIMARY} strokeWidth="9" strokeLinecap="round" />
      {/* legs / toes */}
      <line x1="240" y1="170" x2="252" y2="200" stroke={PRIMARY} strokeWidth="9" strokeLinecap="round" />
      {/* bracing indicator */}
      <line x1="80" y1="155" x2="240" y2="155" stroke="#dc2626" strokeWidth="2" strokeDasharray="4 4" opacity="0.6" />
      <text x="160" y="148" textAnchor="middle" fontSize="10" fill="#fca5a5" fontFamily="sans-serif" letterSpacing="2">
        BRACE 360°
      </text>
    </g>
  );
}
