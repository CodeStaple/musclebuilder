"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Html, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { ANATOMY_URL } from "@/features/avatar/lib/anatomyAsset";
import { matchMuscleId, classifyMeshName } from "@/features/avatar/lib/muscleMeshMap";
import type { MuscleId } from "@/features/avatar/model/muscles";

const DRACO_DECODER = "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";

type ActivationLevel = "primary" | "secondary" | "freshness";

type Activations = {
  primary: Record<string, number>;
  secondary: Record<string, number>;
  freshness?: Record<string, number>;
};

type Props = {
  activations: Activations;
  rotationSpeed?: number;
  zoom?: number;
};

function MuscleHighlight({ activations }: { activations: Activations }) {
  const { scene } = useGLTF(ANATOMY_URL, DRACO_DECODER);
  const root = useRef<THREE.Group>(null);
  const matsRef = useRef<
    { mat: THREE.MeshStandardMaterial; level: ActivationLevel; targetIntensity: number }[]
  >([]);

  // Clone once per scene (don't recompute on every activations change — instead
  // we update materials in place below). This is the main memory-leak fix that
  // was triggering the WebGL context loss.
  const cloned = useMemo(() => {
    const clone = scene.clone(true);

    clone.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
      const path: string[] = [];
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (cur.name) path.unshift(cur.name);
        cur = cur.parent;
      }
      const fullName = path.join("/");
      const layer = classifyMeshName(fullName);
      const muscleId = matchMuscleId(fullName) as MuscleId | null;

      if (layer === "skin") {
        obj.visible = false;
        return;
      }

      if (layer === "skeleton") {
        obj.material = new THREE.MeshStandardMaterial({
          color: "#1f1f25",
          roughness: 0.6,
          metalness: 0.15,
          emissive: "#101015",
          emissiveIntensity: 0.05,
        });
        obj.castShadow = false;
        return;
      }

      // Single material per mesh that we'll mutate when activations change.
      const mat = new THREE.MeshStandardMaterial({
        color: "#2a0808",
        emissive: "#1a0606",
        emissiveIntensity: 0.1,
        roughness: 0.55,
        metalness: 0.05,
      });
      obj.material = mat;
      obj.castShadow = false;
      obj.userData.muscleId = muscleId;
      obj.userData.mat = mat;
    });

    return clone;
    // Only re-clone if the scene itself changes (HMR / asset swap).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

  // Update materials in place when activations change. No new allocations,
  // no scene re-clone, no GPU-program recompiles beyond the first frame.
  useEffect(() => {
    const mats: typeof matsRef.current = [];
    cloned.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mat = obj.userData.mat as THREE.MeshStandardMaterial | undefined;
      const muscleId = obj.userData.muscleId as MuscleId | null;
      if (!mat) return;
      const primaryWeight = (muscleId && activations.primary[muscleId]) || 0;
      const secondaryWeight = (muscleId && activations.secondary[muscleId]) || 0;
      const freshness = (muscleId && activations.freshness?.[muscleId]) ?? null;

      let level: ActivationLevel;
      let targetIntensity: number;
      if (primaryWeight > 0.05) {
        mat.color.set("#7a1010").lerp(new THREE.Color("#ff2a2a"), primaryWeight);
        mat.emissive.set("#ff3838");
        targetIntensity = 0.6 + primaryWeight * 0.7;
        level = "primary";
      } else if (secondaryWeight > 0.05) {
        mat.color.set("#5a3010").lerp(new THREE.Color("#ff7a1f"), secondaryWeight);
        mat.emissive.set("#ff8c2a");
        targetIntensity = 0.4 + secondaryWeight * 0.5;
        level = "secondary";
      } else if (freshness !== null) {
        const fresh = THREE.MathUtils.clamp(freshness, 0, 1);
        mat.color.setHSL(0.02 + fresh * 0.32, 0.45, 0.16 + fresh * 0.18);
        mat.emissive.copy(mat.color);
        targetIntensity = 0.15;
        level = "freshness";
      } else {
        mat.color.set("#2a0808");
        mat.emissive.set("#1a0606");
        targetIntensity = 0.1;
        level = "freshness";
      }
      mat.emissiveIntensity = targetIntensity;
      mats.push({ mat, level, targetIntensity });
    });
    matsRef.current = mats;
  }, [activations, cloned]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    for (const entry of matsRef.current) {
      if (entry.level === "primary") {
        entry.mat.emissiveIntensity =
          entry.targetIntensity * (0.7 + 0.35 * Math.sin(t * 2 * Math.PI * 1.0));
      } else if (entry.level === "secondary") {
        entry.mat.emissiveIntensity =
          entry.targetIntensity * (0.75 + 0.25 * Math.sin(t * 2 * Math.PI * 0.6 + 1.0));
      }
    }
  });

  // Dispose materials + geometries on unmount.
  useEffect(() => {
    const root = cloned;
    return () => {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const m = obj.material;
          if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
          else m?.dispose();
        }
      });
    };
  }, [cloned]);

  return (
    <group ref={root}>
      <primitive object={cloned} />
    </group>
  );
}

function Scene({
  activations,
  rotationSpeed,
}: {
  activations: Activations;
  rotationSpeed: number;
}) {
  const stage = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (stage.current && rotationSpeed > 0) {
      stage.current.rotation.y += delta * rotationSpeed;
    }
  });

  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[3, 4, 5]} intensity={1.0} color="#fff5e8" />
      <pointLight position={[-3, 2, -2]} intensity={0.55} color="#e02e2e" />
      <pointLight position={[3, 1, -3]} intensity={0.4} color="#ff8a3c" />

      <Float speed={0.5} floatIntensity={0.15} rotationIntensity={0}>
        <group ref={stage} position={[0, -0.95, 0]}>
          <Suspense
            fallback={
              <Html center>
                <div className="text-xs text-zinc-500">Loading anatomy…</div>
              </Html>
            }
          >
            <MuscleHighlight activations={activations} />
          </Suspense>
        </group>
      </Float>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.05, 0]}>
        <circleGeometry args={[1.3, 48]} />
        <meshBasicMaterial color="#0f0f12" transparent opacity={0.85} />
      </mesh>
    </>
  );
}

export function EquipmentAnatomyHero({
  activations,
  rotationSpeed = 0.18,
  zoom = 1,
}: Props) {
  const [contextLost, setContextLost] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Listen for context loss directly on the canvas element so we can show a
  // graceful fallback instead of the blown-out white blob.
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const canvas = wrapper.querySelector("canvas");
    if (!canvas) return;
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    return () => {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
    };
  }, []);

  return (
    <div ref={wrapperRef} className="relative h-full w-full">
      {!contextLost && (
        <Canvas
          camera={{ position: [0, 0.3, 2.2 / zoom], fov: 35 }}
          dpr={[1, 1.5]}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: "low-power",
            preserveDrawingBuffer: false,
            failIfMajorPerformanceCaveat: false,
          }}
          shadows={false}
          frameloop="always"
          style={{ background: "transparent" }}
        >
          <Scene activations={activations} rotationSpeed={rotationSpeed} />
          <OrbitControls
            enablePan={false}
            enableZoom={false}
            minPolarAngle={Math.PI / 2.6}
            maxPolarAngle={Math.PI / 1.6}
            rotateSpeed={0.5}
            dampingFactor={0.08}
            target={[0, 0.35, 0]}
          />
        </Canvas>
      )}

      {contextLost && (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center">
          <p className="text-sm text-zinc-300">3D view paused</p>
          <p className="text-xs text-zinc-500">
            Browser limited GPU resources. Refresh to restore.
          </p>
          <button
            type="button"
            onClick={() => setContextLost(false)}
            className="mt-2 rounded-lg bg-red-600 px-3 py-1.5 text-xs text-white hover:bg-red-500"
          >
            Retry
          </button>
        </div>
      )}

      {!contextLost && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at center, transparent 50%, rgba(8,8,10,0.65) 100%)",
          }}
        />
      )}
    </div>
  );
}

useGLTF.preload(ANATOMY_URL, DRACO_DECODER);
