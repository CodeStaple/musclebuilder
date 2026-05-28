"use client";

import { forwardRef, useMemo } from "react";
import * as THREE from "three";

/**
 * Anatomically-proportioned procedural humanoid built from primitive
 * geometries (capsules + spheres). Joints are nested groups; the consumer
 * supplies all joint angles via `pose` and animates them by lerping.
 */

export type ArmPose = {
  /** Flex (front-back rotation around X): 0 = down, π/2 = forward, π = overhead */
  flex: number;
  /** Abduction (out to side, around Z): 0 = by torso, π/2 = horizontal out */
  abduct: number;
  /** Internal rotation around the arm's long axis (Y) */
  rotate: number;
};

export type HipPose = {
  flex: number; // 0 = standing, π/2 = thigh horizontal forward
  abduct: number;
};

export type HumanoidPose = {
  /** Whole-body position offset */
  position?: [number, number, number];
  /** Whole-body rotation (e.g. side-facing for chest press) */
  rotation?: [number, number, number];
  /** Pelvis pitch — forward hinge */
  spineFlex: number;
  /** Subtle thoracic curve */
  thoracicFlex?: number;
  /** Neck pitch */
  neckFlex?: number;
  shoulderL: ArmPose;
  shoulderR: ArmPose;
  /** Elbow flex (positive = forearm bends toward biceps) */
  elbowL: number;
  elbowR: number;
  hipL: HipPose;
  hipR: HipPose;
  kneeL: number; // positive = knee bends back
  kneeR: number;
};

const SHARED = {
  shoulderW: 0.22,
  hipW: 0.1,
  shoulderY: 0.45,
  hipY: 0,
  upperArm: 0.3,
  forearm: 0.28,
  thigh: 0.42,
  shin: 0.42,
  upperArmR: 0.07,
  forearmR: 0.055,
  thighR: 0.105,
  shinR: 0.08,
  torsoH: 0.5,
  torsoR: 0.17,
};

function makeSkinMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: "#d49a7e",
    roughness: 0.6,
    metalness: 0.02,
    emissive: "#1a0808",
    emissiveIntensity: 0.05,
  });
}

function makeShirtMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: "#1a1a1c",
    roughness: 0.75,
    metalness: 0.02,
    emissive: "#0a0a0c",
    emissiveIntensity: 0.05,
  });
}

function makeAccentRedMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: "#dc2626",
    roughness: 0.5,
    metalness: 0.1,
    emissive: "#7f1d1d",
    emissiveIntensity: 0.2,
  });
}

function makeShortsMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: "#27272a",
    roughness: 0.8,
    metalness: 0.05,
  });
}

function makeShoeMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: "#fafafa",
    roughness: 0.6,
    metalness: 0.05,
  });
}

const Humanoid3D = forwardRef<THREE.Group, { pose: HumanoidPose; muscleHighlight?: number }>(
  function Humanoid3D({ pose, muscleHighlight = 0 }, ref) {
    const skinMat = useMemo(() => makeSkinMaterial(), []);
    const shirtMat = useMemo(() => makeShirtMaterial(), []);
    const accentMat = useMemo(() => makeAccentRedMaterial(), []);
    const shortsMat = useMemo(() => makeShortsMaterial(), []);
    const shoeMat = useMemo(() => makeShoeMaterial(), []);

    // Pulse on the shirt to suggest active musculature
    shirtMat.emissiveIntensity = 0.05 + muscleHighlight * 0.18;

    const A = SHARED;

    return (
      <group ref={ref} position={pose.position ?? [0, 0, 0]} rotation={pose.rotation ?? [0, 0, 0]}>
        {/* Pelvis pivot at y=0.9 (default standing). Spine bends about this pivot. */}
        <group position={[0, 0.9, 0]}>
          <group rotation={[pose.spineFlex, 0, 0]}>
            {/* Pelvis / waistband */}
            <mesh position={[0, 0.02, 0]} material={shortsMat}>
              <cylinderGeometry args={[0.17, 0.14, 0.1, 20]} />
            </mesh>
            {/* Red waistband stripe */}
            <mesh position={[0, 0.07, 0]} material={accentMat}>
              <cylinderGeometry args={[0.171, 0.171, 0.012, 20]} />
            </mesh>

            {/* Torso (tank-top) */}
            <group rotation={[pose.thoracicFlex ?? 0, 0, 0]}>
              <mesh position={[0, A.torsoH / 2 + 0.05, 0]} material={shirtMat}>
                <capsuleGeometry args={[A.torsoR, A.torsoH * 0.95, 12, 24]} />
              </mesh>
              {/* Pec definition — two slightly raised pads on the chest plate */}
              <mesh position={[-0.07, A.torsoH / 2 + 0.14, A.torsoR - 0.015]} material={shirtMat}>
                <sphereGeometry args={[0.075, 16, 16]} />
              </mesh>
              <mesh position={[0.07, A.torsoH / 2 + 0.14, A.torsoR - 0.015]} material={shirtMat}>
                <sphereGeometry args={[0.075, 16, 16]} />
              </mesh>
              {/* Tank-top arm holes (red trim ring at each shoulder) */}
              <mesh
                position={[-A.shoulderW + 0.02, A.torsoH, 0]}
                rotation={[0, 0, Math.PI / 2.5]}
                material={accentMat}
              >
                <torusGeometry args={[0.075, 0.008, 8, 24]} />
              </mesh>
              <mesh
                position={[A.shoulderW - 0.02, A.torsoH, 0]}
                rotation={[0, 0, -Math.PI / 2.5]}
                material={accentMat}
              >
                <torusGeometry args={[0.075, 0.008, 8, 24]} />
              </mesh>

              {/* Skin neck */}
              <mesh position={[0, A.torsoH + 0.12, 0]} material={skinMat}>
                <cylinderGeometry args={[0.052, 0.062, 0.075, 16]} />
              </mesh>

              {/* Head */}
              <group position={[0, A.torsoH + 0.28, 0]} rotation={[pose.neckFlex ?? 0, 0, 0]}>
                {/* Skull */}
                <mesh material={skinMat}>
                  <sphereGeometry args={[0.13, 32, 32]} />
                </mesh>
                {/* Hair cap */}
                <mesh position={[0, 0.045, -0.01]} material={shirtMat}>
                  <sphereGeometry args={[0.131, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
                </mesh>
                {/* Eye placeholder shadows */}
                <mesh position={[-0.04, 0.0, 0.115]} material={accentMat}>
                  <sphereGeometry args={[0.012, 8, 8]} />
                </mesh>
                <mesh position={[0.04, 0.0, 0.115]} material={accentMat}>
                  <sphereGeometry args={[0.012, 8, 8]} />
                </mesh>
              </group>

              {/* Shoulders / arms */}
              <Arm
                side="L"
                pose={pose.shoulderL}
                elbow={pose.elbowL}
                origin={[-A.shoulderW, A.torsoH - 0.02, 0]}
                skinMat={skinMat}
                shirtMat={shirtMat}
                accentMat={accentMat}
              />
              <Arm
                side="R"
                pose={pose.shoulderR}
                elbow={pose.elbowR}
                origin={[A.shoulderW, A.torsoH - 0.02, 0]}
                skinMat={skinMat}
                shirtMat={shirtMat}
                accentMat={accentMat}
              />
            </group>
          </group>
        </group>

        {/* Hips / legs — outside the spine pivot so legs stay planted */}
        <Leg
          side="L"
          pose={pose.hipL}
          knee={pose.kneeL}
          origin={[-A.hipW, 0.86, 0]}
          skinMat={skinMat}
          shortsMat={shortsMat}
          shoeMat={shoeMat}
          accentMat={accentMat}
        />
        <Leg
          side="R"
          pose={pose.hipR}
          knee={pose.kneeR}
          origin={[A.hipW, 0.86, 0]}
          skinMat={skinMat}
          shortsMat={shortsMat}
          shoeMat={shoeMat}
          accentMat={accentMat}
        />
      </group>
    );
  },
);

function Arm({
  side,
  pose,
  elbow,
  origin,
  skinMat,
  shirtMat,
  accentMat,
}: {
  side: "L" | "R";
  pose: ArmPose;
  elbow: number;
  origin: [number, number, number];
  skinMat: THREE.Material;
  shirtMat: THREE.Material;
  accentMat: THREE.Material;
}) {
  const A = SHARED;
  const mirror = side === "L" ? -1 : 1;

  return (
    <group position={origin}>
      {/* Deltoid (shoulder ball — covered by tank-top top) */}
      <mesh material={shirtMat}>
        <sphereGeometry args={[0.09, 16, 16]} />
      </mesh>
      {/* Shoulder rotation: flex (X), then abduct (Z), then internal rotate (Y) */}
      <group rotation={[pose.flex, 0, mirror * pose.abduct]}>
        <group rotation={[0, mirror * pose.rotate, 0]}>
          {/* Upper arm — slight bicep peak */}
          <mesh position={[0, -A.upperArm / 2, 0]} material={skinMat}>
            <capsuleGeometry args={[A.upperArmR, A.upperArm * 0.85, 12, 20]} />
          </mesh>
          {/* Bicep bump */}
          <mesh position={[0, -A.upperArm * 0.35, 0.045]} material={skinMat}>
            <sphereGeometry args={[0.06, 12, 12]} />
          </mesh>
          {/* Elbow pivot at end of upper arm */}
          <group position={[0, -A.upperArm, 0]} rotation={[-elbow, 0, 0]}>
            {/* Elbow joint */}
            <mesh material={skinMat}>
              <sphereGeometry args={[0.055, 12, 12]} />
            </mesh>
            <mesh position={[0, -A.forearm / 2, 0]} material={skinMat}>
              <capsuleGeometry args={[A.forearmR, A.forearm * 0.9, 12, 20]} />
            </mesh>
            {/* Wrist + hand (fist closed for gripping) */}
            <mesh position={[0, -A.forearm - 0.02, 0]} material={skinMat}>
              <sphereGeometry args={[0.05, 16, 16]} />
            </mesh>
            <mesh position={[0, -A.forearm - 0.075, 0]} material={skinMat}>
              <boxGeometry args={[0.075, 0.09, 0.07]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

function Leg({
  side,
  pose,
  knee,
  origin,
  skinMat,
  shortsMat,
  shoeMat,
  accentMat,
}: {
  side: "L" | "R";
  pose: HipPose;
  knee: number;
  origin: [number, number, number];
  skinMat: THREE.Material;
  shortsMat: THREE.Material;
  shoeMat: THREE.Material;
  accentMat: THREE.Material;
}) {
  const A = SHARED;
  const mirror = side === "L" ? -1 : 1;

  return (
    <group position={origin}>
      <group rotation={[pose.flex, 0, mirror * pose.abduct]}>
        {/* Shorts top — thigh covered */}
        <mesh position={[0, -A.thigh * 0.2, 0]} material={shortsMat}>
          <capsuleGeometry args={[A.thighR + 0.005, A.thigh * 0.45, 12, 16]} />
        </mesh>
        {/* Bare thigh below shorts */}
        <mesh position={[0, -A.thigh * 0.7, 0]} material={skinMat}>
          <capsuleGeometry args={[A.thighR * 0.92, A.thigh * 0.55, 12, 16]} />
        </mesh>
        {/* Knee */}
        <group position={[0, -A.thigh, 0]} rotation={[-knee, 0, 0]}>
          <mesh material={skinMat}>
            <sphereGeometry args={[0.075, 16, 16]} />
          </mesh>
          {/* Shin */}
          <mesh position={[0, -A.shin / 2, 0]} material={skinMat}>
            <capsuleGeometry args={[A.shinR, A.shin * 0.9, 12, 16]} />
          </mesh>
          {/* Shoe */}
          <group position={[0, -A.shin - 0.04, 0.06]}>
            <mesh material={shoeMat}>
              <boxGeometry args={[0.14, 0.07, 0.25]} />
            </mesh>
            {/* Sole stripe (red) */}
            <mesh position={[0, -0.038, 0]} material={accentMat}>
              <boxGeometry args={[0.142, 0.015, 0.252]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

export { Humanoid3D };

// ────────────────────────────────────────────────────────────────────────────
// Pose helpers
// ────────────────────────────────────────────────────────────────────────────

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const deg = (d: number) => (d * Math.PI) / 180;

/** Default arms-at-sides standing pose. */
export function neutralPose(): HumanoidPose {
  return {
    spineFlex: 0,
    shoulderL: { flex: 0, abduct: deg(8), rotate: 0 },
    shoulderR: { flex: 0, abduct: deg(8), rotate: 0 },
    elbowL: 0,
    elbowR: 0,
    hipL: { flex: 0, abduct: 0 },
    hipR: { flex: 0, abduct: 0 },
    kneeL: 0,
    kneeR: 0,
  };
}
