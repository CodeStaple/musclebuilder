"use client";

import { Canvas } from "@react-three/fiber";
import { OrbitControls, Environment } from "@react-three/drei";

function HumanoidPlaceholder() {
  return (
    <group position={[0, -0.2, 0]}>
      {/* Head */}
      <mesh position={[0, 1.65, 0]}>
        <sphereGeometry args={[0.14, 24, 24]} />
        <meshStandardMaterial color="#71717a" metalness={0.2} roughness={0.6} />
      </mesh>
      {/* Torso */}
      <mesh position={[0, 1.25, 0]}>
        <capsuleGeometry args={[0.22, 0.55, 8, 16]} />
        <meshStandardMaterial color="#52525b" metalness={0.3} roughness={0.5} />
      </mesh>
      {/* Arms */}
      <mesh position={[-0.38, 1.2, 0]} rotation={[0, 0, 0.3]}>
        <capsuleGeometry args={[0.07, 0.45, 6, 12]} />
        <meshStandardMaterial color="#64748b" />
      </mesh>
      <mesh position={[0.38, 1.2, 0]} rotation={[0, 0, -0.3]}>
        <capsuleGeometry args={[0.07, 0.45, 6, 12]} />
        <meshStandardMaterial color="#64748b" />
      </mesh>
      {/* Legs */}
      <mesh position={[-0.12, 0.55, 0]}>
        <capsuleGeometry args={[0.1, 0.65, 6, 12]} />
        <meshStandardMaterial color="#64748b" />
      </mesh>
      <mesh position={[0.12, 0.55, 0]}>
        <capsuleGeometry args={[0.1, 0.65, 6, 12]} />
        <meshStandardMaterial color="#64748b" />
      </mesh>
    </group>
  );
}

export function WorkoutScene() {
  return (
    <div className="absolute inset-0 h-full w-full bg-gradient-to-b from-zinc-950 to-zinc-900">
      <p className="absolute left-4 top-2 z-10 text-xs text-zinc-500">Workout mode — animation clips (idle wired)</p>
      <Canvas camera={{ position: [0, 1.2, 2.8], fov: 42 }} className="!absolute !inset-0 !h-full !w-full">
        <ambientLight intensity={0.35} />
        <directionalLight position={[4, 6, 4]} intensity={1.2} />
        <directionalLight position={[-3, 2, -2]} intensity={0.4} color="#60a5fa" />
        <Environment preset="city" />
        <HumanoidPlaceholder />
        <OrbitControls enablePan={false} minDistance={1.8} maxDistance={5} target={[0, 1, 0]} />
      </Canvas>
    </div>
  );
}
