"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sparkBus } from "../lib/sparkBus";

const POOL = 24;
const LIFETIME = 0.6;

interface Burst {
  active: boolean;
  age: number;
  origin: THREE.Vector3;
  velocities: THREE.Vector3[];
  color: THREE.Color;
}

function createBurst(): Burst {
  const velocities = Array.from({ length: POOL }, () => new THREE.Vector3());
  return {
    active: false,
    age: 0,
    origin: new THREE.Vector3(),
    velocities,
    color: new THREE.Color("#ffffff"),
  };
}

export function SparkBurst() {
  const pointsRef = useRef<THREE.Points>(null);
  const burstsRef = useRef<Burst[]>([createBurst(), createBurst(), createBurst()]);
  const positions = useMemo(() => new Float32Array(POOL * 3 * burstsRef.current.length), []);
  const colors = useMemo(() => new Float32Array(POOL * 3 * burstsRef.current.length), []);

  useEffect(() => {
    return sparkBus.subscribe((pos, colorHex) => {
      const burst = burstsRef.current.find((b) => !b.active);
      if (!burst) return;
      burst.active = true;
      burst.age = 0;
      burst.origin.set(pos[0], pos[1], pos[2]);
      burst.color.set(colorHex);
      for (let i = 0; i < POOL; i++) {
        const v = burst.velocities[i];
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI;
        const speed = 0.4 + Math.random() * 0.8;
        v.set(
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.abs(Math.cos(phi)) * speed + 0.2,
          Math.sin(phi) * Math.sin(theta) * speed,
        );
      }
    });
  }, []);

  useFrame((_, delta) => {
    const pts = pointsRef.current;
    if (!pts) return;
    let idx = 0;
    for (const burst of burstsRef.current) {
      if (!burst.active) {
        idx += POOL;
        continue;
      }
      burst.age += delta;
      if (burst.age > LIFETIME) {
        burst.active = false;
        idx += POOL;
        continue;
      }
      const fade = 1 - burst.age / LIFETIME;
      for (let i = 0; i < POOL; i++) {
        const v = burst.velocities[i];
        v.y -= delta * 1.2;
        const px = burst.origin.x + v.x * burst.age;
        const py = burst.origin.y + v.y * burst.age;
        const pz = burst.origin.z + v.z * burst.age;
        positions[idx * 3] = px;
        positions[idx * 3 + 1] = py;
        positions[idx * 3 + 2] = pz;
        colors[idx * 3] = burst.color.r * fade;
        colors[idx * 3 + 1] = burst.color.g * fade;
        colors[idx * 3 + 2] = burst.color.b * fade;
        idx++;
      }
    }
    const geo = pts.geometry;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  });

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return g;
  }, [positions, colors]);

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial size={0.06} vertexColors transparent opacity={0.9} depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}
