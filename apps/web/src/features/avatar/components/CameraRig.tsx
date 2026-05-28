"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { damp3 } from "maath/easing";
import { useAppStore } from "@/core/store";
import { useCameraFocus } from "../hooks/useCameraFocus";
import { useReducedMotion } from "../hooks/useReducedMotion";

const FOCUS_DONE_EPS = 0.04;

export function CameraRig() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const { target, camera: camPos, maxDistance } = useCameraFocus();
  const autoRotate = useAppStore((s) => s.autoRotate);
  const selectedMuscle = useAppStore((s) => s.selectedMuscle);
  const reduced = useReducedMotion();

  const focusAnimating = useRef(true);
  const userDragging = useRef(false);
  const goalCamera = useRef(new THREE.Vector3(...camPos));
  const goalTarget = useRef(new THREE.Vector3(...target));
  const initialized = useRef(false);

  useEffect(() => {
    goalCamera.current.set(...camPos);
    goalTarget.current.set(...target);
    focusAnimating.current = true;
  }, [selectedMuscle, camPos, target]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    const onStart = () => {
      userDragging.current = true;
      focusAnimating.current = false;
    };
    const onEnd = () => {
      userDragging.current = false;
    };

    controls.addEventListener("start", onStart);
    controls.addEventListener("end", onEnd);
    return () => {
      controls.removeEventListener("start", onStart);
      controls.removeEventListener("end", onEnd);
    };
  }, []);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (!initialized.current) {
      camera.position.copy(goalCamera.current);
      controls.target.copy(goalTarget.current);
      controls.update();
      initialized.current = true;
      focusAnimating.current = false;
      return;
    }

    if (reduced) {
      if (focusAnimating.current) {
        camera.position.copy(goalCamera.current);
        controls.target.copy(goalTarget.current);
        focusAnimating.current = false;
      }
      controls.update();
      return;
    }

    if (focusAnimating.current && !userDragging.current) {
      damp3(camera.position, goalCamera.current, 0.35, delta);
      damp3(controls.target, goalTarget.current, 0.35, delta);

      const posDone = camera.position.distanceTo(goalCamera.current) < FOCUS_DONE_EPS;
      const targetDone = controls.target.distanceTo(goalTarget.current) < FOCUS_DONE_EPS;
      if (posDone && targetDone) focusAnimating.current = false;
    }

    controls.update();
  });

  const shouldAutoRotate = !selectedMuscle && autoRotate && !reduced;

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      minDistance={1.2}
      maxDistance={maxDistance}
      maxPolarAngle={Math.PI * 0.85}
      minPolarAngle={Math.PI * 0.15}
      autoRotate={shouldAutoRotate}
      autoRotateSpeed={0.6}
    />
  );
}
