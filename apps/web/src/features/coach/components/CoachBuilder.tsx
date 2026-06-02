"use client";

import { CoachHead } from "./CoachHead";

const SKIN = "#cf9468";
const SKIN_DARK = "#b07a50";

function SkinMat({ dark = false }: { dark?: boolean }) {
  return (
    <meshPhysicalMaterial
      color={dark ? SKIN_DARK : SKIN}
      roughness={0.5}
      sheen={0.5}
      sheenColor="#d08a72"
      clearcoat={0.12}
      clearcoatRoughness={0.45}
    />
  );
}

export interface CoachBuilderProps {
  getViseme: () => string;
  getLevel: () => number;
}

/**
 * A muscular, shirtless bodybuilder bust: heavy traps, capped delts, thick
 * pecs and arms, with the animated head on top. Used as the procedural coach
 * when no rigged GLB avatar is supplied.
 */
export function CoachBuilder({ getViseme, getLevel }: CoachBuilderProps) {
  return (
    <group>
      {/* ---- Muscular torso (below the head) ---- */}
      <group>
        {/* Traps sloping up into the neck */}
        <mesh position={[0, -0.66, -0.04]} scale={[0.62, 0.26, 0.34]}>
          <sphereGeometry args={[1, 48, 48]} />
          <SkinMat dark />
        </mesh>

        {/* Capped deltoids */}
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[0.52 * sx, -0.86, 0.0]} scale={[0.3, 0.28, 0.3]}>
            <sphereGeometry args={[1, 48, 48]} />
            <SkinMat />
          </mesh>
        ))}

        {/* Pectorals */}
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[0.2 * sx, -1.0, 0.16]} scale={[0.27, 0.21, 0.22]}>
            <sphereGeometry args={[1, 48, 48]} />
            <SkinMat />
          </mesh>
        ))}

        {/* Torso trunk — V-taper (wide chest to narrower waist) */}
        <mesh position={[0, -1.4, -0.02]} scale={[1, 1, 0.62]}>
          <cylinderGeometry args={[0.48, 0.34, 0.95, 48]} />
          <SkinMat />
        </mesh>

        {/* Ab bumps */}
        {[-1, 1].map((sx) =>
          [0, 1, 2].map((row) => (
            <mesh key={`${sx}-${row}`} position={[0.1 * sx, -1.2 - row * 0.16, 0.24]} scale={[0.085, 0.07, 0.07]}>
              <sphereGeometry args={[1, 24, 24]} />
              <SkinMat />
            </mesh>
          )),
        )}

        {/* Thick upper arms */}
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[0.66 * sx, -1.2, 0.0]} rotation={[0, 0, sx * 0.16]} scale={[1, 1, 1]}>
            <capsuleGeometry args={[0.16, 0.5, 16, 24]} />
            <SkinMat />
          </mesh>
        ))}
      </group>

      {/* ---- Animated head on top ---- */}
      <CoachHead getViseme={getViseme} getLevel={getLevel} />
    </group>
  );
}
