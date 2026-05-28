"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html, OrbitControls, ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Humanoid3D } from "./Humanoid3D";
import { TechnogymMachine } from "./TechnogymMachine";
import { frameFor, type EquipmentRig } from "@/features/workouts/lib/exercisePoses";
import type { AnimationPattern } from "@/features/workouts/lib/exerciseTechnique";

type Props = {
  pattern: AnimationPattern;
  cycleSeconds?: number;
  /** Optional equipment id — when supplied we render the matching machine. */
  equipmentId?: string;
};

/** Cosine ease over a closed loop: phase 0..1..0..1… */
function cyclePhase(t: number, period: number) {
  const x = (t % period) / period;
  return 0.5 - 0.5 * Math.cos(2 * Math.PI * x);
}

function PhaseDriver({ playing, cycleSeconds, onPhase }: { playing: boolean; cycleSeconds: number; onPhase: (p: number, t: number) => void }) {
  const startRef = useRef<number | null>(null);
  const pausedAtRef = useRef(0);
  useFrame(({ clock }) => {
    if (!playing) {
      startRef.current = null;
      return;
    }
    const now = clock.getElapsedTime();
    if (startRef.current == null) startRef.current = now - pausedAtRef.current;
    const t = now - startRef.current;
    pausedAtRef.current = t;
    const phase = cyclePhase(t, cycleSeconds);
    onPhase(phase, t);
  });
  return null;
}

function PoseTarget({
  pattern,
  phase,
  equipmentId,
}: {
  pattern: AnimationPattern;
  phase: number;
  equipmentId?: string;
}) {
  const frame = useMemo(() => frameFor(pattern, phase), [pattern, phase]);

  // Pull dynamic state for the machine from the equipment list (handle position,
  // weight stack lift). This drives the lever arms + plate stack on the
  // procedural Technogym model.
  const handleEq = frame.equipment.find((e) => e.kind === "machine_handle");
  const machineState =
    handleEq?.position && pattern === "chest_press"
      ? {
          handleY: handleEq.position[1] + 0.45, // adjust for figure offset
          handleZ: handleEq.position[2] + 0.1,
          stackY: 1 - phase, // pulled-down stack = at rest, peak press = lifted
        }
      : { stackY: 1 - phase };

  const showMachine = !!equipmentId || pattern === "chest_press";

  return (
    <group>
      {showMachine && <TechnogymMachine equipmentId={equipmentId ?? "chest_press"} state={machineState} />}
      <Humanoid3D pose={frame.pose} muscleHighlight={Math.sin(phase * Math.PI)} />
      {/* Render any remaining free-weight equipment (barbells / cables / etc.) */}
      {frame.equipment.map((eq, i) => {
        if (eq.kind === "machine_handle" || eq.kind === "seat") return null;
        return <EquipmentMesh key={i} eq={eq} />;
      })}
    </group>
  );
}

function EquipmentMesh({ eq }: { eq: EquipmentRig }) {
  if (eq.kind === "barbell" && eq.primary && eq.secondary) {
    const a = new THREE.Vector3(...eq.primary);
    const b = new THREE.Vector3(...eq.secondary);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const len = a.distanceTo(b);
    return (
      <group position={mid.toArray()}>
        <mesh>
          <cylinderGeometry args={[0.018, 0.018, len, 12]} />
          <meshStandardMaterial color="#7c7c82" roughness={0.3} metalness={0.85} />
        </mesh>
        {/* Plates */}
        {[-1, 1].map((side) => (
          <group key={side} position={[(len / 2 + 0.04) * side, 0, 0]}>
            <mesh>
              <cylinderGeometry args={[0.13, 0.13, 0.05, 24]} />
              <meshStandardMaterial color="#1f1f25" roughness={0.4} metalness={0.6} />
            </mesh>
            <mesh position={[0, 0.001, 0]}>
              <cylinderGeometry args={[0.13, 0.13, 0.052, 24, 1, true]} />
              <meshStandardMaterial color="#dc2626" roughness={0.4} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  if (eq.kind === "machine_handle" && eq.position) {
    return (
      <group position={eq.position}>
        <mesh>
          <cylinderGeometry args={[0.022, 0.022, 0.22, 12]} />
          <meshStandardMaterial color="#27272a" roughness={0.5} metalness={0.4} />
        </mesh>
        <mesh position={[0, 0, 0]}>
          <torusGeometry args={[0.04, 0.012, 8, 24]} />
          <meshStandardMaterial color="#dc2626" roughness={0.4} metalness={0.4} />
        </mesh>
      </group>
    );
  }

  if (eq.kind === "cable_handle" && eq.position) {
    const [x, y, z] = eq.position;
    return (
      <group>
        {/* Cable from anchor (above) */}
        <mesh position={[x, y + 0.5, z]}>
          <cylinderGeometry args={[0.005, 0.005, 1, 6]} />
          <meshStandardMaterial color="#52525b" />
        </mesh>
        {/* Handle */}
        <group position={[x, y, z]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.08, 0.018, 8, 24]} />
            <meshStandardMaterial color="#7c7c82" roughness={0.3} metalness={0.7} />
          </mesh>
        </group>
      </group>
    );
  }

  if (eq.kind === "seat") {
    return (
      <group position={eq.position ?? [0, 0.42, -0.05]}>
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[0.45, 0.06, 0.45]} />
          <meshStandardMaterial color="#18181b" roughness={0.6} metalness={0.1} />
        </mesh>
        {/* Backrest */}
        <mesh position={[0, 0.45, -0.22]}>
          <boxGeometry args={[0.45, 0.85, 0.06]} />
          <meshStandardMaterial color="#18181b" roughness={0.6} metalness={0.1} />
        </mesh>
        {/* Frame */}
        <mesh position={[0, -0.18, 0]}>
          <boxGeometry args={[0.5, 0.04, 0.6]} />
          <meshStandardMaterial color="#27272a" />
        </mesh>
      </group>
    );
  }

  return null;
}

function Scene({
  pattern,
  cycleSeconds,
  playing,
  onPhaseUpdate,
  equipmentId,
}: Props & { playing: boolean; onPhaseUpdate: (p: number) => void }) {
  const [phase, setPhase] = useState(0);

  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 5, 4]} intensity={1.4} color="#fff5e8" castShadow={false} />
      <directionalLight position={[-3, 4, -2]} intensity={0.6} color="#a3c5ff" castShadow={false} />
      <pointLight position={[-3, 2, -2]} intensity={0.55} color="#dc2626" />
      <pointLight position={[3, 1, -3]} intensity={0.4} color="#fb923c" />

      <PhaseDriver
        playing={playing}
        cycleSeconds={cycleSeconds ?? 4}
        onPhase={(p) => {
          setPhase(p);
          onPhaseUpdate(p);
        }}
      />

      <Suspense
        fallback={
          <Html center>
            <div className="text-xs text-zinc-500">Loading…</div>
          </Html>
        }
      >
        <PoseTarget pattern={pattern} phase={phase} equipmentId={equipmentId} />
      </Suspense>

      <ContactShadows position={[0, 0, 0]} opacity={0.6} blur={2.6} far={2.2} resolution={256} />

      {/* Floor — slight gradient with grid lines for spatial depth */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
        <circleGeometry args={[2.0, 48]} />
        <meshStandardMaterial color="#0a0a0c" roughness={0.95} metalness={0} />
      </mesh>
    </>
  );
}

export function Exercise3DAnimator({ pattern, cycleSeconds = 4, equipmentId }: Props) {
  const [playing, setPlaying] = useState(true);
  const [phaseLabel, setPhaseLabel] = useState("Mid-rep");
  const [contextLost, setContextLost] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const canvas = wrapper.querySelector("canvas");
    if (!canvas) return;
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    return () => {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
    };
  }, []);

  return (
    <div ref={wrapperRef} className="relative h-full w-full overflow-hidden rounded-2xl border border-zinc-800 bg-gradient-to-b from-zinc-900/60 to-zinc-950">
      {!contextLost ? (
        <Canvas
          camera={{ position: [2.2, 1.6, 2.4], fov: 32 }}
          dpr={[1, 1.5]}
          gl={{ antialias: true, alpha: false, powerPreference: "low-power" }}
          shadows={false}
          style={{ background: "#08080a" }}
        >
          <Scene
            pattern={pattern}
            cycleSeconds={cycleSeconds}
            playing={playing}
            equipmentId={equipmentId}
            onPhaseUpdate={(p) => {
              setPhaseLabel(p < 0.35 ? "Bottom / Stretch" : p > 0.65 ? "Top / Lockout" : "Mid-rep");
            }}
          />
          <OrbitControls
            enablePan={false}
            enableZoom={false}
            minPolarAngle={Math.PI / 2.6}
            maxPolarAngle={Math.PI / 1.8}
            rotateSpeed={0.5}
            target={[0, 0.9, 0]}
            dampingFactor={0.08}
          />
        </Canvas>
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center">
          <p className="text-sm text-zinc-300">3D view paused</p>
          <button
            type="button"
            onClick={() => setContextLost(false)}
            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs text-white hover:bg-red-500"
          >
            Restart
          </button>
        </div>
      )}

      {/* Overlay */}
      <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-2 rounded-full bg-black/50 px-2 py-1 text-[10px] backdrop-blur">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
        <span className="text-zinc-200">{phaseLabel}</span>
      </div>
      <div className="absolute right-3 top-3 z-10 flex items-center gap-1">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="rounded-full bg-black/50 p-1.5 text-zinc-200 backdrop-blur hover:bg-black/70"
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 z-10 rounded-full bg-black/40 px-2 py-1 text-[10px] text-zinc-400 backdrop-blur">
        Drag to rotate
      </div>
    </div>
  );
}
