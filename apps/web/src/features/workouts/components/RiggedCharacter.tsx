"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useAnimations, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";
import {
  CHARACTER_URL,
  type ExerciseAssetConfig,
} from "@/features/workouts/lib/exerciseAssetRegistry";

const DRACO_DECODER = "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";

type CommonProps = {
  config: ExerciseAssetConfig;
  playing: boolean;
  cycleSeconds: number;
  onPhaseChange?: (normalizedPhase: number) => void;
};

type Props = CommonProps & {
  /** When true, plays `config.placeholderClipName` from the character's own clips. */
  usePlaceholder?: boolean;
};

export function RiggedCharacter(props: Props) {
  return props.usePlaceholder ? (
    <PlaceholderCharacter {...props} />
  ) : (
    <FullCharacter {...props} />
  );
}

/** Loads character + per-exercise animation GLB and plays the first clip. */
function FullCharacter({ config, playing, cycleSeconds, onPhaseChange }: CommonProps) {
  const { scene: characterScene } = useGLTF(CHARACTER_URL, DRACO_DECODER);
  const { animations } = useGLTF(config.animationUrl, DRACO_DECODER);
  return (
    <AnimatedRig
      characterScene={characterScene}
      animations={animations}
      config={config}
      playing={playing}
      cycleSeconds={cycleSeconds}
      onPhaseChange={onPhaseChange}
    />
  );
}

/** Plays a named clip out of `character/default.glb` (demo / placeholder mode). */
function PlaceholderCharacter({ config, playing, cycleSeconds, onPhaseChange }: CommonProps) {
  const { scene: characterScene, animations: characterAnimations } = useGLTF(
    CHARACTER_URL,
    DRACO_DECODER,
  );
  const clipName = config.placeholderClipName;

  const animations = useMemo(() => {
    if (!clipName) return characterAnimations.slice(0, 1);
    const match = characterAnimations.find(
      (a: THREE.AnimationClip) => a.name === clipName,
    );
    return match ? [match] : characterAnimations.slice(0, 1);
  }, [characterAnimations, clipName]);

  return (
    <AnimatedRig
      characterScene={characterScene}
      animations={animations}
      config={config}
      playing={playing}
      cycleSeconds={cycleSeconds}
      onPhaseChange={onPhaseChange}
    />
  );
}

/**
 * Shared rig: deep-clones the (skinned) character with SkeletonUtils so the
 * cloned SkinnedMesh binds to the cloned bones, then drives the supplied
 * clip via an AnimationMixer.
 */
function AnimatedRig({
  characterScene,
  animations,
  config,
  playing,
  cycleSeconds,
  onPhaseChange,
}: CommonProps & {
  characterScene: THREE.Object3D;
  animations: THREE.AnimationClip[];
}) {
  const groupRef = useRef<THREE.Group>(null);

  // SkeletonUtils.clone (NOT Object3D.clone) is required for skinned meshes:
  // a plain clone shares the original skeleton's bones so the clone never
  // deforms. This clone is rebuilt only when the source scene changes.
  const cloned = useMemo(() => cloneSkeleton(characterScene), [characterScene]);

  const { actions } = useAnimations(animations, groupRef);
  const actionRef = useRef<THREE.AnimationAction | null>(null);

  useEffect(() => {
    const name = Object.keys(actions)[0];
    if (!name) return;
    const action = actions[name];
    if (!action) return;
    action.reset().setLoop(THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = false;
    action.play();
    actionRef.current = action;
    return () => {
      action.stop();
    };
  }, [actions]);

  useEffect(() => {
    const action = actionRef.current;
    if (!action) return;
    action.paused = !playing;
  }, [playing]);

  useEffect(() => {
    const action = actionRef.current;
    const clip = action?.getClip();
    if (!action || !clip || clip.duration <= 0) return;
    action.timeScale = clip.duration / cycleSeconds;
  }, [cycleSeconds]);

  useFrame(() => {
    const action = actionRef.current;
    if (!action || !onPhaseChange) return;
    const clip = action.getClip();
    if (!clip || clip.duration <= 0) return;
    onPhaseChange((action.time % clip.duration) / clip.duration);
  });

  const scale = config.characterScale ?? 1;
  const rotation = config.characterRotation ?? [0, 0, 0];

  return (
    <group
      ref={groupRef}
      position={config.characterOffset}
      rotation={rotation}
      scale={[scale, scale, scale]}
    >
      <primitive object={cloned} />
    </group>
  );
}

/** Preload character + animation GLBs when assets are known to exist. */
export function preloadExerciseGltf(config: ExerciseAssetConfig, usePlaceholder: boolean) {
  useGLTF.preload(CHARACTER_URL, DRACO_DECODER);
  if (!usePlaceholder) {
    useGLTF.preload(config.animationUrl, DRACO_DECODER);
  }
}
