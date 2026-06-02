"use client";

import { useMemo } from "react";
import * as THREE from "three";

interface DroneHeadProps {
  /** World-space head center; falls back to roughly the top of a 1.75m figure */
  center?: [number, number, number];
  /** Approximate radius of the head region */
  radius?: number;
  /** Kept for API compatibility. */
  visorGlow?: boolean;
}

// Helmet silhouette (x = radius, y = height), bottom -> top, revolved around Y.
// Rounded crown (NO peak) + a slim neck (NO wide flared base) so it reads as a
// helmet rather than a tapered ovoid.
const HELMET: [number, number][] = [
  [0.0, -1.18],
  [0.3, -1.16], // neck (slim)
  [0.32, -0.92],
  [0.4, -0.72], // jaw base
  [0.52, -0.48], // jaw -> cheek
  [0.66, -0.18], // cheeks
  [0.74, 0.08], // brow (widest)
  [0.72, 0.34], // sides
  [0.63, 0.6], // upper
  [0.49, 0.82], // dome
  [0.3, 0.96],
  [0.0, 1.04], // rounded top
];

const HELMET_BLACK = "#0c0c0e";
const MASK_GREY = "#42464c";
const TRIM = "#181a1e";
const LENS = "#050507";
const SLAT = "#2c2f34";

/**
 * Dark armored villain helmet (original homage). A mostly-matte black shell with
 * a large gunmetal faceplate dominating the front, slanted black eye lenses and
 * a respirator grille — so the front reads as a menacing mask, not a smooth ovoid.
 */
export function DroneHead({ center = [0, 1.62, 0], radius = 0.115 }: DroneHeadProps) {
  const r = Math.min(radius * 1.08, 0.18);
  const points = useMemo(() => HELMET.map(([x, y]) => new THREE.Vector2(x * r, y * r)), [r]);

  return (
    <group position={center} renderOrder={10}>
      {/* Helmet shell — mostly matte so it doesn't look like glossy plastic */}
      <mesh castShadow>
        <latheGeometry args={[points, 64]} />
        <meshPhysicalMaterial
          color={HELMET_BLACK}
          roughness={0.6}
          metalness={0.3}
          clearcoat={0.15}
          clearcoatRoughness={0.4}
        />
      </mesh>

      {/* Gunmetal faceplate — large, dominating the front */}
      <mesh position={[0, -0.04 * r, 0.48 * r]} rotation={[0.08, 0, 0]} scale={[0.64 * r, 0.98 * r, 0.32 * r]}>
        <sphereGeometry args={[1, 40, 40]} />
        <meshStandardMaterial color={MASK_GREY} roughness={0.55} metalness={0.45} />
      </mesh>

      {/* Brow band across the top of the faceplate */}
      <mesh position={[0, 0.36 * r, 0.62 * r]} rotation={[0.16, 0, 0]} scale={[0.68 * r, 0.12 * r, 0.14 * r]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={TRIM} roughness={0.45} metalness={0.5} />
      </mesh>

      {/* Central nose ridge */}
      <mesh position={[0, -0.04 * r, 0.7 * r]} scale={[0.08 * r, 0.58 * r, 0.08 * r]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={TRIM} roughness={0.5} metalness={0.5} />
      </mesh>

      {/* Slanted eye lenses — glossy near-black, angled down-inward */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0.25 * r * s, 0.13 * r, 0.67 * r]} rotation={[0, 0, s * 0.5]} scale={[0.29 * r, 0.14 * r, 0.07 * r]}>
          <sphereGeometry args={[1, 28, 28]} />
          <meshPhysicalMaterial color={LENS} roughness={0.1} metalness={0.4} clearcoat={1} clearcoatRoughness={0.06} />
        </mesh>
      ))}

      {/* Respirator mouthpiece + horizontal grille slats */}
      <mesh position={[0, -0.5 * r, 0.6 * r]} rotation={[0.06, 0, 0]} scale={[0.28 * r, 0.32 * r, 0.16 * r]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={TRIM} roughness={0.5} metalness={0.5} />
      </mesh>
      {[-0.42, -0.5, -0.58].map((y) => (
        <mesh key={y} position={[0, y * r, 0.72 * r]} scale={[0.22 * r, 0.018 * r, 0.03 * r]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={SLAT} roughness={0.4} metalness={0.5} />
        </mesh>
      ))}

      {/* Cheek vents flanking the respirator */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0.22 * r * s, -0.52 * r, 0.54 * r]} rotation={[0, s * 0.18, 0]} scale={[0.05 * r, 0.2 * r, 0.1 * r]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={TRIM} roughness={0.5} metalness={0.5} />
        </mesh>
      ))}
    </group>
  );
}
