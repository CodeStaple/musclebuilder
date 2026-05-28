"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useAppStore } from "@/core/store";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { MUSCLE_3D_LAYOUT, MUSCLE_GROUPS } from "../model/muscles";
import { MuscleMesh } from "./MuscleMesh";

const SKIN_COLOR = "#3a2418";
const XRAY_COLOR = "#0a1929";
const XRAY_OPACITY = 0.22;

function useTorsoGeometry() {
  return useMemo(() => {
    // Profile (radius, y) — revolved around Y to form torso + pelvis + neck.
    const points: THREE.Vector2[] = [
      new THREE.Vector2(0.0, 0.78),
      new THREE.Vector2(0.09, 0.8),
      new THREE.Vector2(0.16, 0.84),
      new THREE.Vector2(0.2, 0.9), // hip widest
      new THREE.Vector2(0.21, 0.94),
      new THREE.Vector2(0.18, 1.0),
      new THREE.Vector2(0.15, 1.04),
      new THREE.Vector2(0.14, 1.08), // waist narrowest
      new THREE.Vector2(0.15, 1.13),
      new THREE.Vector2(0.18, 1.2), // lower ribs
      new THREE.Vector2(0.22, 1.27),
      new THREE.Vector2(0.24, 1.33), // chest widest
      new THREE.Vector2(0.23, 1.4),
      new THREE.Vector2(0.2, 1.46),
      new THREE.Vector2(0.15, 1.5), // trapezius top
      new THREE.Vector2(0.09, 1.54), // neck base
      new THREE.Vector2(0.075, 1.6),
      new THREE.Vector2(0.075, 1.66), // neck
      new THREE.Vector2(0.0, 1.68),
    ];
    const geo = new THREE.LatheGeometry(points, 48);
    geo.computeVertexNormals();
    return geo;
  }, []);
}

function useLimbGeometry(profile: Array<[number, number]>) {
  return useMemo(() => {
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geo = new THREE.LatheGeometry(pts, 24);
    geo.computeVertexNormals();
    return geo;
  }, [profile]);
}

function SkinShell({ children }: { children: React.ReactNode }) {
  const xray = useAppStore((s) => s.xrayEnabled);
  const skinOpacity = useAppStore((s) => s.skinOpacity);
  return (
    <group>
      {children}
      <meshPhysicalMaterial
        attach="material"
        color={xray ? XRAY_COLOR : SKIN_COLOR}
        roughness={0.65}
        metalness={0}
        transparent
        opacity={xray ? XRAY_OPACITY : skinOpacity}
        sheen={0.5}
        sheenColor={xray ? "#22d3ee" : "#c97c5d"}
        sheenRoughness={0.7}
        clearcoat={0.15}
        clearcoatRoughness={0.6}
        side={THREE.DoubleSide}
      />
    </group>
  );
}

function SkinMaterial() {
  const xray = useAppStore((s) => s.xrayEnabled);
  const skinOpacity = useAppStore((s) => s.skinOpacity);
  return (
    <meshPhysicalMaterial
      color={xray ? XRAY_COLOR : SKIN_COLOR}
      roughness={0.65}
      metalness={0}
      transparent
      opacity={xray ? XRAY_OPACITY : skinOpacity}
      sheen={0.6}
      sheenColor={xray ? "#22d3ee" : "#c97c5d"}
      sheenRoughness={0.7}
      clearcoat={0.15}
      clearcoatRoughness={0.6}
      side={THREE.DoubleSide}
      depthWrite={false}
    />
  );
}

function Arm({ side }: { side: "L" | "R" }) {
  const x = side === "L" ? 1 : -1;
  // Upper arm with slight bicep bulge (lathe profile)
  const upperArmGeo = useLimbGeometry([
    [0, 0],
    [0.052, 0.02],
    [0.063, 0.05],
    [0.065, 0.1], // bicep
    [0.06, 0.15],
    [0.054, 0.2],
    [0.052, 0.24],
    [0, 0.26],
  ]);
  // Forearm tapered to wrist
  const forearmGeo = useLimbGeometry([
    [0, 0],
    [0.05, 0.02],
    [0.054, 0.06],
    [0.052, 0.12],
    [0.046, 0.18],
    [0.038, 0.22],
    [0.034, 0.24],
    [0, 0.25],
  ]);

  return (
    <group>
      {/* Upper arm — shoulder at top, hangs down with slight outward tilt */}
      <group position={[0.21 * x, 1.46, 0]} rotation={[0, 0, 0.12 * x * -1]}>
        <mesh position={[0, -0.13, 0]} geometry={upperArmGeo} rotation={[Math.PI, 0, 0]}>
          <SkinMaterial />
        </mesh>
      </group>
      {/* Elbow joint */}
      <mesh position={[0.255 * x, 1.18, 0]}>
        <sphereGeometry args={[0.052, 24, 24]} />
        <SkinMaterial />
      </mesh>
      {/* Forearm */}
      <group position={[0.26 * x, 1.18, 0]} rotation={[0, 0, 0.05 * x * -1]}>
        <mesh position={[0, -0.13, 0]} geometry={forearmGeo} rotation={[Math.PI, 0, 0]}>
          <SkinMaterial />
        </mesh>
      </group>
      {/* Wrist + hand */}
      <mesh position={[0.275 * x, 0.92, 0]}>
        <sphereGeometry args={[0.04, 16, 16]} />
        <SkinMaterial />
      </mesh>
      <mesh position={[0.282 * x, 0.86, 0.005]} rotation={[0, 0, 0.05 * x * -1]}>
        <boxGeometry args={[0.055, 0.11, 0.035]} />
        <SkinMaterial />
      </mesh>
    </group>
  );
}

function Leg({ side }: { side: "L" | "R" }) {
  const x = side === "L" ? 1 : -1;
  // Thigh — widest at top, tapers to knee
  const thighGeo = useLimbGeometry([
    [0, 0],
    [0.085, 0.03],
    [0.1, 0.08],
    [0.105, 0.15],
    [0.1, 0.22],
    [0.09, 0.28],
    [0.082, 0.32],
    [0, 0.34],
  ]);
  // Shin — calf bulge then tapers to ankle
  const shinGeo = useLimbGeometry([
    [0, 0],
    [0.07, 0.02],
    [0.08, 0.05],
    [0.082, 0.1], // calf
    [0.07, 0.18],
    [0.054, 0.26],
    [0.046, 0.32],
    [0, 0.34],
  ]);

  return (
    <group>
      {/* Thigh */}
      <group position={[0.1 * x, 0.85, 0]}>
        <mesh position={[0, -0.17, 0]} geometry={thighGeo} rotation={[Math.PI, 0, 0]}>
          <SkinMaterial />
        </mesh>
      </group>
      {/* Knee */}
      <mesh position={[0.1 * x, 0.5, 0.02]}>
        <sphereGeometry args={[0.07, 24, 24]} />
        <SkinMaterial />
      </mesh>
      {/* Shin */}
      <group position={[0.1 * x, 0.5, 0]}>
        <mesh position={[0, -0.17, 0]} geometry={shinGeo} rotation={[Math.PI, 0, 0]}>
          <SkinMaterial />
        </mesh>
      </group>
      {/* Ankle */}
      <mesh position={[0.1 * x, 0.12, 0]}>
        <sphereGeometry args={[0.045, 16, 16]} />
        <SkinMaterial />
      </mesh>
      {/* Foot */}
      <mesh position={[0.1 * x, 0.04, 0.06]}>
        <boxGeometry args={[0.09, 0.06, 0.2]} />
        <SkinMaterial />
      </mesh>
    </group>
  );
}

function Head() {
  const xray = useAppStore((s) => s.xrayEnabled);
  return (
    <group position={[0, 1.78, 0]}>
      {/* Skull — slightly elongated sphere */}
      <mesh scale={[0.96, 1.1, 1]}>
        <sphereGeometry args={[0.115, 40, 40]} />
        <SkinMaterial />
      </mesh>
      {/* Jaw */}
      <mesh position={[0, -0.085, 0.01]} scale={[0.85, 0.55, 0.9]}>
        <sphereGeometry args={[0.095, 24, 24]} />
        <SkinMaterial />
      </mesh>
      {/* Hair cap */}
      {!xray && (
        <mesh position={[0, 0.04, -0.005]} scale={[1.02, 0.85, 1]}>
          <sphereGeometry args={[0.118, 32, 32, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color="#0e0a08" roughness={0.85} metalness={0.05} />
        </mesh>
      )}
    </group>
  );
}

function BodyBase() {
  const xray = useAppStore((s) => s.xrayEnabled);
  const showSkin = useAppStore((s) => s.showSkin);
  const showSkeleton = useAppStore((s) => s.showSkeleton);
  const torsoRef = useRef<THREE.Group>(null);
  const reduced = useReducedMotion();
  const torsoGeo = useTorsoGeometry();

  useFrame(({ clock }) => {
    if (reduced || !torsoRef.current) return;
    const t = clock.getElapsedTime();
    const breath = 1 + Math.sin(t * 1.3) * 0.012;
    torsoRef.current.scale.set(1, breath, breath * 0.96);
  });

  return (
    <group>
      {showSkin && (
        <>
          <Head />
          <group ref={torsoRef} scale={[1, 1, 0.62]}>
            <mesh geometry={torsoGeo} castShadow receiveShadow>
              <SkinMaterial />
            </mesh>
          </group>
          <Arm side="L" />
          <Arm side="R" />
          <Leg side="L" />
          <Leg side="R" />
        </>
      )}
      {(showSkeleton || xray) && (
        <group>
          {/* Spine */}
          <mesh position={[0, 1.18, -0.04]}>
            <cylinderGeometry args={[0.012, 0.012, 0.8, 8]} />
            <meshBasicMaterial color="#67e8f9" transparent opacity={0.7} />
          </mesh>
          {/* Ribcage */}
          {[1.36, 1.3, 1.24, 1.18, 1.12].map((y, i) => (
            <mesh key={i} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.55]}>
              <torusGeometry args={[0.2 - i * 0.005, 0.005, 6, 32]} />
              <meshBasicMaterial color="#67e8f9" transparent opacity={0.5} />
            </mesh>
          ))}
          {/* Pelvis */}
          <mesh position={[0, 0.88, 0]} scale={[1, 0.5, 0.55]}>
            <torusGeometry args={[0.18, 0.012, 8, 24]} />
            <meshBasicMaterial color="#67e8f9" transparent opacity={0.6} />
          </mesh>
          {/* Skull wireframe */}
          <mesh position={[0, 1.78, 0]} scale={[0.96, 1.1, 1]}>
            <sphereGeometry args={[0.12, 16, 16]} />
            <meshBasicMaterial color="#67e8f9" wireframe transparent opacity={0.18} />
          </mesh>
        </group>
      )}
    </group>
  );
}

export function AnatomyHumanoid() {
  const showMuscle = useAppStore((s) => s.showMuscle);

  return (
    <group>
      <BodyBase />
      {showMuscle &&
        MUSCLE_GROUPS.map((id) => {
          const layout = MUSCLE_3D_LAYOUT[id];
          if (layout.mirror) {
            return (
              <group key={id}>
                <MuscleMesh muscleId={id} layout={layout} side="L" />
                <MuscleMesh muscleId={id} layout={layout} side="R" />
              </group>
            );
          }
          return <MuscleMesh key={id} muscleId={id} layout={layout} side="C" />;
        })}
    </group>
  );
}

// keep SkinShell exported for potential external use
export { SkinShell };
