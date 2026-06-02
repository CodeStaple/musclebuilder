"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useAnimations, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { COACH_AVATAR_URL } from "../lib/coachAvatarAsset";
import { ALL_VISEMES, oculusMorphName, VISEME_TO_ARKIT, type Viseme } from "../lib/visemeMorphs";
import { useReducedMotion } from "@/features/avatar/hooks/useReducedMotion";

const BLINK_NAMES = ["eyeBlinkLeft", "eyeBlinkRight"];

type MorphMesh = { mesh: THREE.Mesh; dict: Record<string, number> };

export interface CoachAvatarProps {
  /** Returns the currently active viseme id from the TTS cue clock. */
  getViseme: () => string;
  /** Returns live RMS amplitude (0..1), used to modulate mouth openness. */
  getLevel: () => number;
}

export function CoachAvatar({ getViseme, getLevel }: CoachAvatarProps) {
  const reduced = useReducedMotion();
  const groupRef = useRef<THREE.Group>(null);
  const swayRef = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF(COACH_AVATAR_URL);
  const { actions, names } = useAnimations(animations, groupRef);

  // Normalize an arbitrary avatar (full- or half-body) into a head-and-shoulders
  // bust. We scale by WIDTH (shoulder span is consistent regardless of how much
  // body the model includes) and shift so the head top sits near the top of
  // frame, so the framing stays stable across different avatars.
  const { offset, scale } = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const s = 0.95 / (size.x || 0.45);
    const topY = 0.42;
    const pos: [number, number, number] = [-center.x * s, topY - box.max.y * s, -center.z * s];
    return { offset: pos, scale: s };
  }, [scene]);

  // Collect every mesh that carries morph targets (face mesh, teeth, etc.).
  const morphMeshes = useMemo<MorphMesh[]>(() => {
    const out: MorphMesh[] = [];
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
        out.push({ mesh, dict: mesh.morphTargetDictionary });
      }
    });
    return out;
  }, [scene]);

  // Detect whether the rig exposes Oculus visemes; otherwise drive ARKit shapes.
  const hasOculus = useMemo(
    () => morphMeshes.some((m) => Object.keys(m.dict).some((k) => k.startsWith("viseme_"))),
    [morphMeshes],
  );

  // The set of morph names we actively manage, so we can relax the rest to 0.
  const managedNames = useMemo(() => {
    const names = new Set<string>(BLINK_NAMES);
    if (hasOculus) {
      ALL_VISEMES.forEach((v) => names.add(oculusMorphName(v)));
    } else {
      Object.values(VISEME_TO_ARKIT).forEach((combo) => Object.keys(combo).forEach((n) => names.add(n)));
    }
    return names;
  }, [hasOculus]);

  // Reset every morph to neutral on load so no baked expression (e.g. a
  // closed-eye scan pose) persists; our animation then drives blink + visemes.
  useEffect(() => {
    for (const { mesh } of morphMeshes) {
      const infl = mesh.morphTargetInfluences;
      if (infl) for (let i = 0; i < infl.length; i++) infl[i] = 0;
    }
  }, [morphMeshes]);

  const blinkRef = useRef({ next: 1.5, value: 0, closing: false });

  useEffect(() => {
    // Play an idle clip if the rig ships one (RPM/Mixamo naming varies).
    const idle = names.find((n) => /idle/i.test(n)) ?? names[0];
    if (idle && actions[idle]) {
      actions[idle].reset().fadeIn?.(0.3);
      actions[idle].play();
    }
    return () => {
      if (idle && actions[idle]) actions[idle].stop();
    };
  }, [actions, names]);

  useFrame((_s, dt) => {
    const viseme = getViseme() as Viseme;
    const level = getLevel();
    const speaking = viseme !== "sil";
    const intensity = speaking ? Math.min(1, 0.55 + level * 0.7) : 0;

    // Desired influence per managed morph this frame.
    const target: Record<string, number> = {};
    if (speaking) {
      if (hasOculus) {
        target[oculusMorphName(viseme)] = intensity;
      } else {
        const combo = VISEME_TO_ARKIT[viseme] ?? {};
        for (const [name, w] of Object.entries(combo)) target[name] = w * intensity;
      }
    }

    // Blink scheduling.
    const blink = blinkRef.current;
    if (!reduced) {
      blink.next -= dt;
      if (blink.next <= 0 && !blink.closing) blink.closing = true;
      if (blink.closing) {
        blink.value += dt * 14;
        if (blink.value >= 1) {
          blink.value = 1;
          blink.closing = false;
        }
      } else if (blink.value > 0) {
        blink.value = Math.max(0, blink.value - dt * 14);
        if (blink.value === 0) blink.next = 2 + Math.random() * 3;
      }
    }
    target.eyeBlinkLeft = blink.value;
    target.eyeBlinkRight = blink.value;

    // Apply with damping toward target; relax unmanaged-active morphs to 0.
    const damp = 1 - Math.exp(-dt * 18);
    for (const { mesh, dict } of morphMeshes) {
      const influences = mesh.morphTargetInfluences!;
      for (const name of managedNames) {
        const idx = dict[name];
        if (idx === undefined) continue;
        const desired = target[name] ?? 0;
        influences[idx] += (desired - influences[idx]) * damp;
      }
    }

    // Subtle idle on an inner group (so it never disturbs the normalization
    // transform on the outer group): breathing + gentle sway, livelier while
    // speaking.
    const g = swayRef.current;
    if (g && !reduced) {
      const t = _s.clock.getElapsedTime();
      g.position.y = Math.sin(t * 1.2) * 0.01;
      g.rotation.y = Math.sin(t * 0.5) * (speaking ? 0.05 : 0.025);
      g.rotation.x = Math.sin(t * 0.7) * 0.012;
    }
  });

  return (
    <group ref={groupRef} position={offset} scale={scale}>
      <group ref={swayRef}>
        <primitive object={scene} />
      </group>
    </group>
  );
}
