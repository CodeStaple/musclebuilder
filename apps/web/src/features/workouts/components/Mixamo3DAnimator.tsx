"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Html,
  OrbitControls,
} from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { Pause, Play } from "lucide-react";
import { AssetMissingFallback } from "./AssetMissingFallback";
import { GltfErrorBoundary } from "./GltfErrorBoundary";
import { RiggedCharacter, preloadExerciseGltf } from "./RiggedCharacter";
import { TechnogymMachine } from "./TechnogymMachine";
import {
  checkExerciseAssetsReady,
  getExerciseAssetConfig,
  type AssetReadiness,
} from "@/features/workouts/lib/exerciseAssetRegistry";
import type { AnimationPattern } from "@/features/workouts/lib/exerciseTechnique";

type Props = {
  pattern: AnimationPattern;
  cycleSeconds?: number;
  equipmentId?: string;
};

function phaseLabelFromNormalized(p: number): string {
  if (p < 0.35) return "Bottom / Stretch";
  if (p > 0.65) return "Top / Lockout";
  return "Mid-rep";
}

function ExerciseScene({
  pattern,
  equipmentId,
  playing,
  cycleSeconds,
  onPhaseChange,
  usePlaceholder,
}: Props & {
  playing: boolean;
  onPhaseChange: (p: number) => void;
  usePlaceholder: boolean;
}) {
  const config = useMemo(() => getExerciseAssetConfig(pattern), [pattern]);
  const showMachine =
    config.showMachine && (!!equipmentId || pattern === "chest_press");

  return (
    <>
      {/* Studio IBL fetches an HDR from a CDN; isolate it so a network failure
          degrades to the directional/ambient lights instead of breaking the
          whole scene (which would otherwise hit the asset-missing path). */}
      <GltfErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          <Environment preset="studio" environmentIntensity={0.55} />
        </Suspense>
      </GltfErrorBoundary>
      <ambientLight intensity={0.45} />
      <directionalLight
        position={[4, 6, 3]}
        intensity={1.2}
        color="#fff5e8"
        castShadow={false}
      />
      <directionalLight position={[-3, 4, -2]} intensity={0.45} color="#a3c5ff" />

      {showMachine && (
        <group position={config.machineOffset}>
          <TechnogymMachine
            equipmentId={equipmentId ?? (pattern === "chest_press" ? "chest_press" : undefined)}
            autoAnimate
          />
        </group>
      )}

      <RiggedCharacter
        config={config}
        playing={playing}
        cycleSeconds={cycleSeconds ?? 4}
        onPhaseChange={onPhaseChange}
        usePlaceholder={usePlaceholder}
      />

      <ContactShadows
        position={[0, 0, 0]}
        opacity={0.55}
        blur={2.5}
        far={2.2}
        resolution={256}
      />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
        <circleGeometry args={[2.2, 48]} />
        <meshStandardMaterial color="#0a0a0c" roughness={0.95} />
      </mesh>
    </>
  );
}

function LoadedCanvas({
  pattern,
  equipmentId,
  cycleSeconds,
  playing,
  onPhaseLabel,
  onLoadError,
  usePlaceholder,
}: Props & {
  playing: boolean;
  onPhaseLabel: (label: string) => void;
  onLoadError: () => void;
  usePlaceholder: boolean;
}) {
  const config = useMemo(() => getExerciseAssetConfig(pattern), [pattern]);

  return (
    <GltfErrorBoundary
      onError={onLoadError}
      fallback={
        <Html center>
          <div className="text-xs text-zinc-400">Failed to load 3D asset</div>
        </Html>
      }
    >
      <Suspense
        fallback={
          <Html center>
            <div className="text-xs text-zinc-500">Loading character…</div>
          </Html>
        }
      >
        <ExerciseScene
          pattern={pattern}
          equipmentId={equipmentId}
          playing={playing}
          cycleSeconds={cycleSeconds}
          onPhaseChange={(p) => onPhaseLabel(phaseLabelFromNormalized(p))}
          usePlaceholder={usePlaceholder}
        />
      </Suspense>

      <EffectComposer enableNormalPass={false} multisampling={0}>
        <Bloom intensity={0.3} luminanceThreshold={0.9} mipmapBlur />
        <Vignette eskil={false} offset={0.15} darkness={0.6} />
      </EffectComposer>

      <OrbitControls
        enablePan={false}
        enableZoom={false}
        minPolarAngle={Math.PI / 2.6}
        maxPolarAngle={Math.PI / 1.8}
        rotateSpeed={0.5}
        target={config.cameraTarget}
        dampingFactor={0.08}
      />
    </GltfErrorBoundary>
  );
}

export function Mixamo3DAnimator({
  pattern,
  cycleSeconds = 4,
  equipmentId,
}: Props) {
  const [readiness, setReadiness] = useState<AssetReadiness | null>(null);
  const [playing, setPlaying] = useState(true);
  const [phaseLabel, setPhaseLabel] = useState("Mid-rep");
  const [contextLost, setContextLost] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const config = useMemo(() => getExerciseAssetConfig(pattern), [pattern]);
  const usePlaceholder = readiness === "placeholder";

  useEffect(() => {
    let cancelled = false;
    checkExerciseAssetsReady(pattern).then((state) => {
      if (!cancelled) {
        setReadiness(state);
        if (state !== "missing") {
          preloadExerciseGltf(config, state === "placeholder");
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [pattern, config]);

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
  }, [readiness]);

  if (readiness === null) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-950 text-xs text-zinc-500">
        Checking 3D assets…
      </div>
    );
  }

  if (readiness === "missing") {
    return (
      <AssetMissingFallback
        pattern={pattern}
        mixamoSearchTerm={config.mixamoSearchTerm}
        equipmentId={equipmentId}
      />
    );
  }

  return (
    <div
      ref={wrapperRef}
      className="relative h-full w-full overflow-hidden rounded-2xl border border-zinc-800 bg-gradient-to-b from-zinc-900/60 to-zinc-950"
    >
      {!contextLost ? (
        <Canvas
          camera={{
            position: config.cameraPosition,
            fov: 32,
          }}
          dpr={[1, 1.75]}
          gl={{ antialias: true, alpha: false, powerPreference: "low-power" }}
          shadows={false}
          style={{ background: "#08080a" }}
        >
          <LoadedCanvas
            pattern={pattern}
            equipmentId={equipmentId}
            cycleSeconds={cycleSeconds}
            playing={playing}
            onPhaseLabel={setPhaseLabel}
            onLoadError={() => setReadiness("missing")}
            usePlaceholder={usePlaceholder}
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

      <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-2 rounded-full bg-black/50 px-2 py-1 text-[10px] backdrop-blur">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
        <span className="text-zinc-200">{phaseLabel}</span>
      </div>

      {usePlaceholder && (
        <div className="absolute left-3 top-10 z-10 flex max-w-[220px] items-start gap-1.5 rounded-lg border border-amber-700/60 bg-amber-950/70 px-2 py-1.5 text-[10px] text-amber-200 backdrop-blur">
          <span className="mt-px font-mono font-semibold uppercase tracking-wide">Demo</span>
          <span className="text-amber-100/80">
            Placeholder clip — download the &ldquo;{config.mixamoSearchTerm}&rdquo; animation from Mixamo for the real motion.{" "}
            <a
              href="/3d/README.md"
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-white"
            >
              Setup guide
            </a>
          </span>
        </div>
      )}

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
