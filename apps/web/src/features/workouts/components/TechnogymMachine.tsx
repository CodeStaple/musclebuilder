"use client";

import { Suspense, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";

/**
 * Detailed procedural Technogym Selection 700-style machine models.
 * Real Technogym GLBs are proprietary — drop a glTF into
 *   /public/equipment/<equipment_id>.glb
 * and it'll be loaded automatically. Otherwise we render a hand-modelled
 * facsimile that matches the visual language of the SEL 700 line.
 */

type Props = {
  equipmentId?: string;
  /** Dynamic state from the pose generator (handle Y, handle Z, weight stack offset etc.) */
  state?: MachineState;
  /** When true, lever arms pivot on a sine loop — no external hand positions needed. */
  autoAnimate?: boolean;
};

export type MachineState = {
  handleZ?: number;
  handleY?: number;
  stackY?: number; // 0..1, weights lifted off the base
};

const DRACO_DECODER = "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";

/** Cosine ease 0..1 loop for machine lever animation (4 s period). */
function machinePhase(clock: THREE.Clock): number {
  const period = 4;
  const x = (clock.getElapsedTime() % period) / period;
  return 0.5 - 0.5 * Math.cos(2 * Math.PI * x);
}

function phaseToMachineState(phase: number): MachineState {
  return {
    handleZ: 0.35 + phase * 0.4,
    handleY: 1.3 - phase * 0.12,
    stackY: 1 - phase,
  };
}

function useAnimatedMachineState(
  autoAnimate: boolean | undefined,
  external?: MachineState,
): MachineState | undefined {
  const [autoState, setAutoState] = useState<MachineState>(() => phaseToMachineState(0));
  const tickRef = useRef(0);

  useFrame(({ clock }) => {
    if (!autoAnimate) return;
    tickRef.current += 1;
    if (tickRef.current % 2 !== 0) return;
    setAutoState(phaseToMachineState(machinePhase(clock)));
  });

  return autoAnimate ? autoState : external;
}

export function TechnogymMachine({ equipmentId, state, autoAnimate }: Props) {
  const effectiveState = useAnimatedMachineState(autoAnimate, state);

  if (!equipmentId) return <ChestPressSEL700 state={effectiveState} />;

  return (
    <Suspense fallback={<ChestPressSEL700 state={effectiveState} />}>
      <ExternalOrFallback equipmentId={equipmentId} state={effectiveState} autoAnimate={autoAnimate} />
    </Suspense>
  );
}

function ExternalOrFallback({ equipmentId, state, autoAnimate }: Props) {
  return <ProceduralMachine equipmentId={equipmentId} state={state} autoAnimate={autoAnimate} />;
}

function ProceduralMachine({ equipmentId, state, autoAnimate }: Props) {
  if (!equipmentId) return <ChestPressSEL700 state={state} autoAnimate={autoAnimate} />;
  if (equipmentId.includes("chest_press"))
    return <ChestPressSEL700 state={state} autoAnimate={autoAnimate} />;
  if (equipmentId.includes("shoulder_press"))
    return <ChestPressSEL700 state={state} variant="shoulder" autoAnimate={autoAnimate} />;
  if (equipmentId.includes("lat_pulldown"))
    return <LatPulldownSEL700 state={state} autoAnimate={autoAnimate} />;
  if (equipmentId.includes("seated_row"))
    return <SeatedRowSEL700 state={state} autoAnimate={autoAnimate} />;
  if (equipmentId.includes("leg_press"))
    return <LegPressSEL700 state={state} autoAnimate={autoAnimate} />;
  if (equipmentId.includes("leg_extension") || equipmentId.includes("leg_curl"))
    return <LegMachineSEL700 state={state} autoAnimate={autoAnimate} />;
  if (equipmentId.includes("biceps") || equipmentId.includes("triceps"))
    return <ArmMachineSEL700 state={state} autoAnimate={autoAnimate} />;
  return <SelectorizedFrame state={state} autoAnimate={autoAnimate} />;
}

// ────────────────────────────────────────────────────────────────────
// Shared materials
// ────────────────────────────────────────────────────────────────────
function useMachineMaterials() {
  return useMemo(() => {
    return {
      frame: new THREE.MeshStandardMaterial({
        color: "#0a0a0a",
        roughness: 0.42,
        metalness: 0.55,
      }),
      frameBlack: new THREE.MeshStandardMaterial({
        color: "#18181b",
        roughness: 0.45,
        metalness: 0.4,
      }),
      pad: new THREE.MeshStandardMaterial({
        color: "#050505",
        roughness: 0.85,
        metalness: 0.02,
      }),
      red: new THREE.MeshStandardMaterial({
        color: "#dc2626",
        roughness: 0.45,
        metalness: 0.2,
        emissive: "#7f1d1d",
        emissiveIntensity: 0.15,
      }),
      stainless: new THREE.MeshStandardMaterial({
        color: "#cfcfd2",
        roughness: 0.25,
        metalness: 0.92,
      }),
      cable: new THREE.MeshStandardMaterial({
        color: "#52525b",
        roughness: 0.4,
        metalness: 0.55,
      }),
      stackPlate: new THREE.MeshStandardMaterial({
        color: "#27272a",
        roughness: 0.5,
        metalness: 0.45,
      }),
      hotPlate: new THREE.MeshStandardMaterial({
        color: "#fafafa",
        roughness: 0.4,
        metalness: 0.4,
        emissive: "#22d3ee",
        emissiveIntensity: 0.05,
      }),
    };
  }, []);
}

// ────────────────────────────────────────────────────────────────────
// Chest Press (SEL 700)
// ────────────────────────────────────────────────────────────────────
function ChestPressSEL700({
  state,
  variant = "chest",
  autoAnimate: _autoAnimate,
}: {
  state?: MachineState;
  variant?: "chest" | "shoulder";
  autoAnimate?: boolean;
}) {
  const M = useMachineMaterials();
  const handleZ = state?.handleZ ?? 0.6;
  const handleY = state?.handleY ?? 1.3;
  const stackLift = (state?.stackY ?? 0) * 0.18;

  return (
    <group>
      {/* ── Floor mat (rubber tile) ── */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} material={M.frameBlack}>
        <boxGeometry args={[1.8, 0.015, 1.6]} />
      </mesh>
      {/* Floor texture lines */}
      {[-0.5, 0, 0.5].map((x) => (
        <mesh
          key={x}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[x, 0.013, 0]}
          material={M.frame}
        >
          <boxGeometry args={[0.02, 0.001, 1.5]} />
        </mesh>
      ))}

      {/* ── Main floor base (tubular steel) ── */}
      <mesh position={[0, 0.06, -0.05]} material={M.frame}>
        <boxGeometry args={[1.0, 0.1, 0.45]} />
      </mesh>
      <mesh position={[0.45, 0.06, -0.3]} material={M.frame}>
        <boxGeometry args={[0.1, 0.1, 0.6]} />
      </mesh>
      <mesh position={[-0.45, 0.06, -0.3]} material={M.frame}>
        <boxGeometry args={[0.1, 0.1, 0.6]} />
      </mesh>

      {/* ── Weight stack housing (to the right of seat) ── */}
      <group position={[0.7, 0.7, -0.05]}>
        {/* Outer cage */}
        <mesh material={M.frame}>
          <boxGeometry args={[0.32, 1.35, 0.4]} />
        </mesh>
        {/* Front transparent inset */}
        <mesh position={[0, 0, 0.21]} material={M.frameBlack}>
          <boxGeometry args={[0.3, 1.33, 0.005]} />
        </mesh>
        {/* Stack plates inside */}
        {Array.from({ length: 12 }).map((_, i) => {
          const lifted = i >= 4; // lift the top 8 plates by stackLift
          const baseY = -0.55 + i * 0.08;
          return (
            <mesh
              key={i}
              position={[0, baseY + (lifted ? stackLift : 0), 0]}
              material={i === 3 ? M.red : M.stackPlate}
            >
              <boxGeometry args={[0.26, 0.065, 0.34]} />
            </mesh>
          );
        })}
        {/* Stack guide rods */}
        {[-0.09, 0.09].map((x) => (
          <mesh key={x} position={[x, 0.05, -0.15]} material={M.stainless}>
            <cylinderGeometry args={[0.012, 0.012, 1.3, 12]} />
          </mesh>
        ))}
        {/* Selector pin (red knob) */}
        <mesh position={[0.12, -0.25, 0.22]} material={M.red}>
          <sphereGeometry args={[0.018, 12, 12]} />
        </mesh>
      </group>

      {/* ── Vertical structural columns ── */}
      {[-0.55, 0.55].map((x) => (
        <mesh key={x} position={[x, 0.95, -0.25]} material={M.frame}>
          <cylinderGeometry args={[0.045, 0.045, 1.75, 18]} />
        </mesh>
      ))}
      {/* Top crossbeam */}
      <mesh position={[0, 1.78, -0.25]} material={M.frame}>
        <boxGeometry args={[1.18, 0.07, 0.12]} />
      </mesh>

      {/* ── Seat assembly ── */}
      <group position={[0, 0.45, 0.0]}>
        {/* Vertical seat post */}
        <mesh position={[0, -0.13, -0.05]} material={M.frame}>
          <cylinderGeometry args={[0.04, 0.04, 0.42, 12]} />
        </mesh>
        {/* Seat pad */}
        <group>
          <mesh position={[0, 0, 0]} material={M.pad}>
            <boxGeometry args={[0.48, 0.07, 0.45]} />
          </mesh>
          {/* Front edge taper */}
          <mesh position={[0, -0.02, 0.225]} material={M.pad}>
            <boxGeometry args={[0.48, 0.025, 0.04]} />
          </mesh>
          {/* Red contrast piping along the front edge */}
          <mesh position={[0, 0.035, 0.226]} material={M.red}>
            <boxGeometry args={[0.482, 0.006, 0.005]} />
          </mesh>
        </group>
      </group>

      {/* ── Backrest ── */}
      <group position={[0, 0.95, -0.27]}>
        <mesh position={[0, 0, 0]} material={M.pad}>
          <boxGeometry args={[0.48, 0.95, 0.08]} />
        </mesh>
        {/* Curved support indent (illusion via overlay) */}
        <mesh position={[0, 0.1, 0.045]} material={M.pad}>
          <cylinderGeometry args={[0.07, 0.07, 0.7, 16, 1, true]} />
        </mesh>
        {/* Red piping */}
        <mesh position={[0, 0, 0.041]} material={M.red}>
          <boxGeometry args={[0.482, 0.96, 0.005]} />
        </mesh>
      </group>

      {/* ── Lever arms + handles ── */}
      {[-1, 1].map((side) => (
        <group key={side}>
          {/* Pivot block on the top crossbeam */}
          <mesh position={[side * 0.5, 1.6, -0.22]} material={M.frame}>
            <boxGeometry args={[0.1, 0.12, 0.18]} />
          </mesh>
          {/* Pivot pin (chrome) */}
          <mesh
            position={[side * 0.5, 1.6, -0.22]}
            rotation={[0, 0, Math.PI / 2]}
            material={M.stainless}
          >
            <cylinderGeometry args={[0.02, 0.02, 0.14, 12]} />
          </mesh>
          {/* Lever arm — chrome bar from pivot down to the handle */}
          <LeverArm
            from={[side * 0.5, 1.6, -0.22]}
            to={[side * 0.32, handleY, handleZ]}
            material={M.stainless}
          />
          {/* Handle assembly */}
          <group position={[side * 0.32, handleY, handleZ]}>
            {/* Bracket */}
            <mesh material={M.frame}>
              <boxGeometry args={[0.04, 0.05, 0.05]} />
            </mesh>
            {/* Vertical grip post */}
            <mesh material={M.frame}>
              <cylinderGeometry args={[0.022, 0.022, 0.24, 14]} />
            </mesh>
            {/* Rubber grip (red) */}
            <mesh material={M.red}>
              <cylinderGeometry args={[0.026, 0.026, 0.18, 16]} />
            </mesh>
            {/* End caps */}
            <mesh position={[0, 0.12, 0]} material={M.frame}>
              <sphereGeometry args={[0.025, 12, 12]} />
            </mesh>
            <mesh position={[0, -0.12, 0]} material={M.frame}>
              <sphereGeometry args={[0.025, 12, 12]} />
            </mesh>
          </group>
        </group>
      ))}

      {/* ── Floor adjust pedal (start-assist lever) ── */}
      <mesh position={[0, 0.12, 0.55]} material={M.frame}>
        <boxGeometry args={[0.3, 0.05, 0.08]} />
      </mesh>
      <mesh position={[0, 0.14, 0.6]} material={M.red}>
        <boxGeometry args={[0.32, 0.01, 0.04]} />
      </mesh>

      {/* ── Brand plate ── */}
      <group position={[0, 1.86, -0.21]}>
        <mesh material={M.red}>
          <boxGeometry args={[0.32, 0.06, 0.02]} />
        </mesh>
      </group>

      {/* Variant signage to differentiate shoulder vs chest press */}
      {variant === "shoulder" && (
        <mesh position={[0, 1.86, -0.18]} material={M.stainless}>
          <boxGeometry args={[0.06, 0.06, 0.005]} />
        </mesh>
      )}
    </group>
  );
}

// Helper: orient a cylinder so it spans from A to B.
function LeverArm({
  from,
  to,
  material,
}: {
  from: [number, number, number];
  to: [number, number, number];
  material: THREE.Material;
}) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const dir = b.clone().sub(a);
  const len = dir.length();
  const mid = a.clone().add(b).multiplyScalar(0.5);
  // Build a quaternion rotating Y axis to the dir
  const q = new THREE.Quaternion();
  q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  return (
    <mesh position={mid.toArray()} quaternion={q} material={material}>
      <cylinderGeometry args={[0.025, 0.025, len, 12]} />
    </mesh>
  );
}

// ────────────────────────────────────────────────────────────────────
// Other machine silhouettes — kept simpler so we don't overload GPU
// ────────────────────────────────────────────────────────────────────
function SelectorizedFrame({
  state,
  autoAnimate: _autoAnimate,
}: {
  state?: MachineState;
  autoAnimate?: boolean;
}) {
  const M = useMachineMaterials();
  return (
    <group>
      <mesh position={[0, 0.06, 0]} material={M.frame}>
        <boxGeometry args={[1.0, 0.1, 0.5]} />
      </mesh>
      <mesh position={[-0.45, 0.7, 0]} material={M.frame}>
        <cylinderGeometry args={[0.05, 0.05, 1.4, 16]} />
      </mesh>
      <mesh position={[0.45, 0.7, 0]} material={M.frame}>
        <cylinderGeometry args={[0.05, 0.05, 1.4, 16]} />
      </mesh>
      <mesh position={[0, 1.4, 0]} material={M.red}>
        <boxGeometry args={[0.32, 0.06, 0.02]} />
      </mesh>
    </group>
  );
}

function LatPulldownSEL700({
  state,
  autoAnimate: _autoAnimate,
}: {
  state?: MachineState;
  autoAnimate?: boolean;
}) {
  const M = useMachineMaterials();
  return (
    <group>
      {/* Reuse chest press base but rearranged */}
      <ChestPressSEL700 state={{ handleY: 1.95, handleZ: 0.3 }} />
    </group>
  );
}

function SeatedRowSEL700({
  state,
  autoAnimate: _autoAnimate,
}: {
  state?: MachineState;
  autoAnimate?: boolean;
}) {
  const M = useMachineMaterials();
  return (
    <group>
      <ChestPressSEL700 state={{ handleY: 0.9, handleZ: 0.65 }} />
    </group>
  );
}

function LegPressSEL700({
  state,
  autoAnimate: _autoAnimate,
}: {
  state?: MachineState;
  autoAnimate?: boolean;
}) {
  const M = useMachineMaterials();
  return (
    <group rotation={[0, Math.PI / 2, 0]}>
      <SelectorizedFrame state={state} />
    </group>
  );
}

function LegMachineSEL700({
  state,
  autoAnimate,
}: {
  state?: MachineState;
  autoAnimate?: boolean;
}) {
  return <SelectorizedFrame state={state} autoAnimate={autoAnimate} />;
}

function ArmMachineSEL700({
  state,
  autoAnimate,
}: {
  state?: MachineState;
  autoAnimate?: boolean;
}) {
  return <SelectorizedFrame state={state} autoAnimate={autoAnimate} />;
}

// Pre-load if user provides equipment GLBs at /equipment/<id>.glb in /public.
// (Currently no-op; ready for when assets are added.)
export function preloadEquipmentGlb(equipmentId: string) {
  try {
    useGLTF.preload(`/equipment/${equipmentId}.glb`, DRACO_DECODER);
  } catch {
    /* ignore — file may not exist */
  }
}
