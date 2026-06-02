"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import {
  AccumulativeShadows,
  AdaptiveDpr,
  AdaptiveEvents,
  ContactShadows,
  Environment,
  Float,
  Lightformer,
  RandomizedLight,
} from "@react-three/drei";
import { Bloom, ChromaticAberration, EffectComposer, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import { ACESFilmicToneMapping, Vector2 } from "three";
import { AnatomyLoader } from "./AnatomyLoader";
import { CameraRig } from "./CameraRig";
import { SparkBurst } from "./SparkBurst";
import { useIsMobile, useReducedMotion } from "../hooks/useReducedMotion";
import { useAppStore } from "@/core/store";

const CHROMATIC_OFFSET = new Vector2(0.0006, 0.0006);

function StudioLighting() {
  return (
    <Environment frames={1} resolution={256} background={false}>
      {/* Three lightformers act as a virtual studio lightbox */}
      <Lightformer
        intensity={6}
        color="#ffe4cc"
        position={[2.5, 3, 2.5]}
        rotation={[0, Math.PI / 4, 0]}
        scale={[3, 4, 1]}
      />
      <Lightformer
        intensity={2.5}
        color="#9bbcff"
        position={[-3, 2, -1]}
        rotation={[0, -Math.PI / 3, 0]}
        scale={[3, 3, 1]}
      />
      <Lightformer
        intensity={3}
        color="#ff8866"
        position={[0, 1.5, -3]}
        rotation={[0, Math.PI, 0]}
        scale={[4, 2, 1]}
        form="ring"
      />
      <Lightformer
        intensity={1.2}
        color="#ffffff"
        position={[0, 4, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[5, 5, 1]}
      />
    </Environment>
  );
}

function ArenaScene({ postFx, reduced }: { postFx: boolean; reduced: boolean }) {
  return (
    <>
      <color attach="background" args={["#040407"]} />
      <fog attach="fog" args={["#040407", 4, 10]} />
      <ambientLight intensity={0.15} />
      {/* Key light — warm, from upper-right */}
      <directionalLight
        position={[3.5, 5.5, 4]}
        intensity={2.4}
        castShadow
        color="#fff0e0"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.5}
        shadow-camera-far={10}
        shadow-camera-left={-2}
        shadow-camera-right={2}
        shadow-camera-top={3}
        shadow-camera-bottom={-1}
        shadow-bias={-0.0008}
      />
      {/* Fill light — cool blue, from upper-left */}
      <directionalLight position={[-4, 3, 2]} intensity={0.6} color="#8ab4ff" />
      {/* Rim light — pushes silhouette from behind */}
      <directionalLight position={[-1, 3, -4]} intensity={1.8} color="#ff7a55" />
      {/* Subtle red under-lighting that hints at blood/heat */}
      <pointLight position={[0, 0.6, 1.8]} intensity={0.35} color="#dc2626" distance={3} />
      <StudioLighting />
      <Float speed={reduced ? 0 : 1} rotationIntensity={reduced ? 0 : 0.025} floatIntensity={reduced ? 0 : 0.06}>
        <AnatomyLoader />
      </Float>
      <SparkBurst />
      {/* Ground disc — dark polished surface */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <circleGeometry args={[2.4, 96]} />
        <meshPhysicalMaterial
          color="#08070b"
          metalness={0.5}
          roughness={0.18}
          clearcoat={0.9}
          clearcoatRoughness={0.4}
        />
      </mesh>
      {/* Soft contact shadow on top of the ground */}
      <ContactShadows position={[0, 0, 0]} opacity={0.55} scale={5} blur={2.8} far={3} resolution={1024} />
      {!reduced && (
        <AccumulativeShadows temporal frames={40} alphaTest={0.85} scale={5} position={[0, 0.001, 0]} opacity={0.4}>
          <RandomizedLight amount={6} radius={2.5} ambient={0.45} position={[3, 5, -2]} bias={0.001} />
        </AccumulativeShadows>
      )}
      <CameraRig />
      {postFx && (
        <EffectComposer multisampling={4}>
          <Bloom luminanceThreshold={0.45} luminanceSmoothing={0.9} intensity={0.45} mipmapBlur radius={0.5} />
          <ChromaticAberration
            offset={CHROMATIC_OFFSET}
            blendFunction={BlendFunction.NORMAL}
            radialModulation={false}
            modulationOffset={0}
          />
          <Vignette eskil offset={0.18} darkness={0.7} blendFunction={BlendFunction.NORMAL} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </>
  );
}

export function AnatomyArena({ showcase = false }: { showcase?: boolean }) {
  const reduced = useReducedMotion();
  const mobile = useIsMobile();
  // Showcase (e.g. the marketing embed) renders in a narrow iframe that would
  // otherwise be detected as "mobile" and drop the bloom that makes the heat
  // colors glow. Keep post-FX on there regardless of width.
  const postFx = !reduced && (showcase || !mobile);
  const setSelectedMuscle = useAppStore((s) => s.setSelectedMuscle);
  // Pause this heavy Canvas while the immersive voice coach owns the screen so
  // we never run two post-FX WebGL contexts at once (rough on mobile GPUs).
  const coachVoiceActive = useAppStore((s) => s.coachVoiceActive);

  return (
    <div className="absolute inset-0 h-full w-full bg-[radial-gradient(ellipse_at_50%_30%,#1a0a0a_0%,#040407_60%,#000000_100%)]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(239,68,68,0.06)_0%,transparent_55%)]" />
      <Canvas
        shadows
        frameloop={coachVoiceActive ? "never" : "always"}
        camera={{ position: [0, 1.15, 2.8], fov: 38 }}
        onPointerMissed={() => setSelectedMuscle(null)}
        className="!absolute !inset-0 !h-full !w-full"
        gl={{
          antialias: !mobile,
          alpha: false,
          toneMapping: ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
        }}
        dpr={mobile ? [1, 1.5] : [1, 2]}
      >
        <AdaptiveDpr pixelated />
        <AdaptiveEvents />
        <Suspense fallback={null}>
          <ArenaScene postFx={postFx} reduced={reduced} />
        </Suspense>
      </Canvas>
    </div>
  );
}
