"use client";

import { Component, Suspense, useEffect, useState, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import { Bloom, EffectComposer, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { ACESFilmicToneMapping } from "three";
import { CoachAvatar } from "./CoachAvatar";
import { CoachAvatarFallback } from "./CoachAvatarFallback";
import { checkCoachAssetAvailable } from "../lib/coachAvatarAsset";
import { useIsMobile, useReducedMotion } from "@/features/avatar/hooks/useReducedMotion";

interface AvatarDriver {
  getViseme: () => string;
  getLevel: () => number;
}

class AvatarErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err: Error) {
    console.warn("[CoachScene]", err.message);
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function CoachStudioLights() {
  return (
    <Environment frames={1} resolution={256} background={false}>
      <Lightformer intensity={5} color="#ffe4cc" position={[2, 2, 2]} rotation={[0, Math.PI / 4, 0]} scale={[3, 4, 1]} />
      <Lightformer intensity={2.5} color="#9bbcff" position={[-2.5, 1.5, -1]} rotation={[0, -Math.PI / 3, 0]} scale={[3, 3, 1]} />
      <Lightformer intensity={3} color="#ff8866" position={[0, 1, -2.5]} rotation={[0, Math.PI, 0]} scale={[4, 2, 1]} form="ring" />
    </Environment>
  );
}

function CoachFigure({ driver }: { driver: AvatarDriver }) {
  const [mode, setMode] = useState<"checking" | "real" | "fallback">("checking");

  useEffect(() => {
    let cancelled = false;
    checkCoachAssetAvailable().then((ok) => {
      if (!cancelled) setMode(ok ? "real" : "fallback");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (mode === "checking") return null;
  const fallback = <CoachAvatarFallback getLevel={driver.getLevel} getViseme={driver.getViseme} />;
  if (mode === "fallback") return fallback;

  return (
    <AvatarErrorBoundary fallback={fallback}>
      <Suspense fallback={null}>
        <CoachAvatar getViseme={driver.getViseme} getLevel={driver.getLevel} />
      </Suspense>
    </AvatarErrorBoundary>
  );
}

function Scene({ driver, postFx }: { driver: AvatarDriver; postFx: boolean }) {
  return (
    <>
      <color attach="background" args={["#050407"]} />
      <fog attach="fog" args={["#050407", 3, 8]} />
      <ambientLight intensity={0.2} />
      <directionalLight position={[3, 4, 4]} intensity={2.2} color="#fff0e0" castShadow />
      <directionalLight position={[-3, 2, 1]} intensity={0.6} color="#8ab4ff" />
      <directionalLight position={[-1, 2, -3]} intensity={1.6} color="#ff7a55" />
      <pointLight position={[0, 0.4, 1.6]} intensity={0.4} color="#dc2626" distance={3} />
      <CoachStudioLights />
      <CoachFigure driver={driver} />
      <ContactShadows position={[0, -1.2, 0]} opacity={0.3} scale={4} blur={3} far={2.5} resolution={512} />
      {postFx && (
        <EffectComposer multisampling={4}>
          <Bloom luminanceThreshold={0.5} luminanceSmoothing={0.9} intensity={0.5} mipmapBlur radius={0.5} />
          <Vignette eskil offset={0.2} darkness={0.75} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </>
  );
}

export function CoachScene({ getViseme, getLevel }: AvatarDriver) {
  const reduced = useReducedMotion();
  const mobile = useIsMobile();
  const postFx = !reduced && !mobile;

  return (
    <div className="absolute inset-0 h-full w-full bg-[radial-gradient(ellipse_at_50%_35%,#1a0a0a_0%,#050407_60%,#000000_100%)]">
      <Canvas
        shadows
        camera={{ position: [0, -0.2, 3.1], fov: 32 }}
        className="!absolute !inset-0 !h-full !w-full"
        gl={{ antialias: !mobile, alpha: false, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1.0 }}
        dpr={mobile ? [1, 1.5] : [1, 2]}
      >
        <Suspense fallback={null}>
          <Scene driver={{ getViseme, getLevel }} postFx={postFx} />
        </Suspense>
      </Canvas>
    </div>
  );
}
