"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface DroneHeadProps {
  /** World-space head center; falls back to roughly the top of a 1.75m figure */
  center?: [number, number, number];
  /** Approximate radius of the head region */
  radius?: number;
  /** Cyan visor accent on/off (off when in x-ray to keep palette consistent) */
  visorGlow?: boolean;
}

/**
 * Smooth opaque ellipsoid that masks the anatomical face with a friendly drone helmet.
 * Slightly oversized so it fully occludes the underlying muscles / skull.
 */
export function DroneHead({ center = [0, 1.62, 0], radius = 0.115, visorGlow = true }: DroneHeadProps) {
  const visorRef = useRef<THREE.MeshPhysicalMaterial>(null);

  useFrame(({ clock }) => {
    if (!visorRef.current || !visorGlow) return;
    const t = clock.getElapsedTime();
    visorRef.current.emissiveIntensity = 0.65 + Math.sin(t * 1.6) * 0.12;
  });

  const r = Math.min(radius * 1.04, 0.16);

  return (
    <group position={center} renderOrder={10}>
      <mesh castShadow scale={[r, r * 1.15, r * 1.02]}>
        <sphereGeometry args={[1, 48, 48]} />
        <meshPhysicalMaterial
          color="#15090b"
          roughness={0.34}
          metalness={0.5}
          clearcoat={0.85}
          clearcoatRoughness={0.18}
        />
      </mesh>

      <mesh position={[0, r * 0.18, 0]} scale={[r * 1.002, r * 0.2, r * 1.002]}>
        <sphereGeometry args={[1, 48, 24]} />
        <meshPhysicalMaterial
          ref={visorRef}
          color="#02060a"
          emissive={visorGlow ? "#22d3ee" : "#0a1f2a"}
          emissiveIntensity={visorGlow ? 0.7 : 0.15}
          roughness={0.08}
          metalness={0.95}
          clearcoat={1}
          clearcoatRoughness={0.05}
        />
      </mesh>

      <mesh position={[0, -r * 0.4, r * 0.55]} scale={[r * 0.18, r * 0.14, r * 0.05]}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshStandardMaterial color="#0c0608" roughness={0.6} metalness={0.4} />
      </mesh>
    </group>
  );
}
