"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useReducedMotion } from "@/features/avatar/hooks/useReducedMotion";
import type { Viseme } from "../lib/visemeMorphs";

const SKIN = "#cf9468";
const SKIN_DARK = "#b07a50";
const LIP = "#a65c4d";
const HAIR = "#1f1812";
const STUBBLE = "#3a2c22";
const MOUTH_CAVITY = "#3a1f1f";

export interface CoachHeadProps {
  getViseme: () => string;
  getLevel: () => number;
}

// Per-viseme mouth shaping: openness, width (smile/stretch), rounding (pucker),
// protrusion (lips pushed forward), press (lips together).
function mouthShape(v: Viseme): { open: number; wide: number; round: number; protrude: number; press: number } {
  switch (v) {
    case "sil":
      return { open: 0.0, wide: 1.0, round: 0.0, protrude: 0.0, press: 0.0 };
    case "PP":
      return { open: 0.0, wide: 1.0, round: 0.0, protrude: 0.0, press: 1.0 };
    case "FF":
      return { open: 0.16, wide: 1.05, round: 0.0, protrude: 0.0, press: 0.4 };
    case "O":
      return { open: 0.72, wide: 0.5, round: 1.0, protrude: 1.0, press: 0.0 };
    case "U":
      return { open: 0.4, wide: 0.46, round: 1.0, protrude: 1.0, press: 0.0 };
    case "E":
      return { open: 0.6, wide: 1.28, round: 0.0, protrude: 0.0, press: 0.0 };
    case "I":
      return { open: 0.4, wide: 1.34, round: 0.0, protrude: 0.0, press: 0.0 };
    case "aa":
      return { open: 1.0, wide: 1.12, round: 0.08, protrude: 0.0, press: 0.0 };
    case "CH":
    case "SS":
      return { open: 0.3, wide: 0.95, round: 0.35, protrude: 0.4, press: 0.1 };
    case "RR":
      return { open: 0.42, wide: 0.9, round: 0.5, protrude: 0.5, press: 0.0 };
    default:
      return { open: 0.45, wide: 1.0, round: 0.2, protrude: 0.1, press: 0.0 };
  }
}

const damping = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);

/**
 * A procedural human head built from primitives, animated to read as a real,
 * living face: coarticulated lip-sync (smoothly blended viseme shapes with lip
 * protrusion / press / corner-pull), natural blinks (fast close, slow open,
 * occasional double), eye saccades + gaze drift, speech-driven brow emphasis,
 * organic multi-frequency head motion with emphasis nods, and breathing.
 * Used when no rigged GLB avatar is available.
 */
export function CoachHead({ getViseme, getLevel }: CoachHeadProps) {
  const reduced = useReducedMotion();
  const rootRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const jawRef = useRef<THREE.Group>(null);
  const mouthRef = useRef<THREE.Group>(null);
  const cavityRef = useRef<THREE.Mesh>(null);
  const upperLipRef = useRef<THREE.Mesh>(null);
  const cornerLRef = useRef<THREE.Mesh>(null);
  const cornerRRef = useRef<THREE.Mesh>(null);
  const eyeLRef = useRef<THREE.Group>(null);
  const eyeRRef = useRef<THREE.Group>(null);
  const gazeLRef = useRef<THREE.Group>(null);
  const gazeRRef = useRef<THREE.Group>(null);
  const browLRef = useRef<THREE.Group>(null);
  const browRRef = useRef<THREE.Group>(null);

  // Smoothed animation state (persist across frames).
  const m = useRef({
    open: 0,
    wide: 1,
    round: 0,
    protrude: 0,
    press: 0,
    blinkVal: 0,
    blinkClosing: false,
    blinkNext: 1.5,
    gazeX: 0,
    gazeY: 0,
    gazeTX: 0,
    gazeTY: 0,
    gazeNext: 1,
    levelAvg: 0,
    emphasis: 0,
  });

  useFrame((s, dt) => {
    const d = Math.min(dt, 0.05);
    const level = getLevel();
    const viseme = getViseme() as Viseme;
    const shape = mouthShape(viseme);
    const speaking = viseme !== "sil";
    const st = m.current;
    const t = s.clock.getElapsedTime();

    // --- Speech emphasis (amplitude above its short running average) ---
    st.levelAvg += (level - st.levelAvg) * damping(d, 2.2);
    const rawEmph = Math.max(0, Math.min(1, (level - st.levelAvg) * 3.0));
    st.emphasis += (rawEmph - st.emphasis) * damping(d, 12);
    const emph = st.emphasis;

    // --- Coarticulated mouth: blend toward viseme targets at human-ish rates ---
    const targetOpen = Math.min(1, level * 1.35) * (0.32 + shape.open * 0.68) * (1 - shape.press * 0.85);
    st.open += (targetOpen - st.open) * damping(d, 19);
    st.wide += (shape.wide - st.wide) * damping(d, 16);
    st.round += (shape.round - st.round) * damping(d, 16);
    st.protrude += (shape.protrude - st.protrude) * damping(d, 15);
    st.press += (shape.press - st.press) * damping(d, 20);
    const open = st.open;

    if (jawRef.current) {
      jawRef.current.position.y = -open * 0.12;
      jawRef.current.rotation.x = open * 0.17;
    }
    if (mouthRef.current) {
      const widthScale = st.wide * (1 - st.round * 0.4);
      mouthRef.current.scale.set(widthScale, 1 + open * 0.15, 1);
      mouthRef.current.position.z = 0.45 + st.protrude * 0.035;
    }
    if (upperLipRef.current) {
      // Lips press together / thin out for P/B/M and F/V.
      upperLipRef.current.position.y = 0.04 - st.press * 0.015;
      upperLipRef.current.scale.y = 0.045 * (1 + st.press * 0.5);
    }
    if (cavityRef.current) {
      cavityRef.current.scale.y = 0.12 + open * 1.15;
      (cavityRef.current.material as THREE.Material).opacity = Math.min(1, 0.35 + open * 1.2);
    }
    // Mouth corners pull outward + up for wide/smiley shapes, in for pucker.
    const cornerOut = (st.wide - 1) * 0.05 - st.round * 0.03;
    const cornerUp = (st.wide - 1) * 0.045;
    if (cornerLRef.current) {
      cornerLRef.current.position.x = -0.2 - cornerOut;
      cornerLRef.current.position.y = cornerUp;
    }
    if (cornerRRef.current) {
      cornerRRef.current.position.x = 0.2 + cornerOut;
      cornerRRef.current.position.y = cornerUp;
    }

    // --- Blink: fast close, slower open, occasional double-blink ---
    if (!reduced) {
      st.blinkNext -= d;
      if (st.blinkNext <= 0 && !st.blinkClosing && st.blinkVal === 0) st.blinkClosing = true;
      if (st.blinkClosing) {
        st.blinkVal += d * 20;
        if (st.blinkVal >= 1) {
          st.blinkVal = 1;
          st.blinkClosing = false;
        }
      } else if (st.blinkVal > 0) {
        st.blinkVal = Math.max(0, st.blinkVal - d * 9);
        if (st.blinkVal === 0) st.blinkNext = Math.random() < 0.18 ? 0.16 : 1.6 + Math.random() * 3.4;
      }
    }
    const eyeOpen = 1 - st.blinkVal * 0.93;
    if (eyeLRef.current) eyeLRef.current.scale.y = eyeOpen;
    if (eyeRRef.current) eyeRRef.current.scale.y = eyeOpen;

    // --- Eye saccades + gaze drift (mostly toward camera) ---
    if (!reduced) {
      st.gazeNext -= d;
      if (st.gazeNext <= 0) {
        const lookAway = Math.random() < 0.5;
        st.gazeTX = lookAway ? (Math.random() - 0.5) * 0.03 : 0;
        st.gazeTY = lookAway ? (Math.random() - 0.5) * 0.02 : 0;
        st.gazeNext = 0.7 + Math.random() * 2.0;
      }
    }
    st.gazeX += (st.gazeTX - st.gazeX) * damping(d, 14);
    st.gazeY += (st.gazeTY - st.gazeY) * damping(d, 14);
    if (gazeLRef.current) gazeLRef.current.position.set(st.gazeX, st.gazeY, 0.06);
    if (gazeRRef.current) gazeRRef.current.position.set(st.gazeX, st.gazeY, 0.06);

    // --- Brows: idle drift + raise on speech emphasis ---
    const browBase = 0.17;
    const browIdle = Math.sin(t * 0.6) * 0.003;
    const browY = browBase + browIdle + emph * 0.05;
    if (browLRef.current) {
      browLRef.current.position.y = browY;
      browLRef.current.rotation.z = 0.08 + emph * 0.05;
    }
    if (browRRef.current) {
      browRRef.current.position.y = browY;
      browRRef.current.rotation.z = -0.08 - emph * 0.05;
    }

    // --- Organic head motion (layered sines) + emphasis nod + breathing ---
    if (headRef.current && !reduced) {
      const amp = speaking ? 1 : 0.55;
      headRef.current.rotation.y = (Math.sin(t * 0.31) * 0.05 + Math.sin(t * 0.73 + 1.3) * 0.022) * amp;
      headRef.current.rotation.x =
        (Math.sin(t * 0.27 + 0.5) * 0.028 + Math.sin(t * 0.61) * 0.013) * amp - emph * 0.045;
      headRef.current.rotation.z = Math.sin(t * 0.4) * 0.01 * amp;
    }
    if (rootRef.current && !reduced) {
      rootRef.current.position.y = Math.sin(t * 0.9) * 0.006; // breathing
    }
  });

  return (
    <group ref={rootRef}>
      {/* Thick, muscular neck (stays put; head turns on top of it) */}
      <mesh position={[0, -0.58, -0.02]}>
        <cylinderGeometry args={[0.22, 0.27, 0.42, 32]} />
        <meshPhysicalMaterial color={SKIN_DARK} roughness={0.6} sheen={0.4} sheenColor="#c0726a" clearcoat={0.1} clearcoatRoughness={0.45} />
      </mesh>

      <group ref={headRef}>
        {/* Cranium — flattened front-to-back so features sit proud, not embedded */}
        <mesh scale={[0.95, 1.04, 0.86]}>
          <sphereGeometry args={[0.5, 96, 96]} />
          <meshPhysicalMaterial color={SKIN} roughness={0.5} sheen={0.5} sheenColor="#d08a72" clearcoat={0.18} clearcoatRoughness={0.42} />
        </mesh>

        {/* Cheekbones */}
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[0.27 * sx, -0.06, 0.34]} scale={[0.16, 0.13, 0.14]}>
            <sphereGeometry args={[1, 32, 32]} />
            <meshPhysicalMaterial color={SKIN} roughness={0.5} sheen={0.5} sheenColor="#d08a72" />
          </mesh>
        ))}

        {/* Strong, square jaw — moves with the mouth */}
        <group ref={jawRef}>
          <mesh position={[0, -0.33, 0.04]} scale={[0.88, 0.66, 0.82]}>
            <sphereGeometry args={[0.5, 64, 64]} />
            <meshPhysicalMaterial color={SKIN} roughness={0.5} sheen={0.5} sheenColor="#d08a72" clearcoat={0.15} clearcoatRoughness={0.45} />
          </mesh>
          {/* Chin */}
          <mesh position={[0, -0.46, 0.34]} scale={[0.16, 0.14, 0.14]}>
            <sphereGeometry args={[1, 32, 32]} />
            <meshPhysicalMaterial color={SKIN} roughness={0.5} sheen={0.5} sheenColor="#d08a72" />
          </mesh>
          {/* Stubble shadow over the lower jaw */}
          <mesh position={[0, -0.34, 0.16]} scale={[0.84, 0.5, 0.8]}>
            <sphereGeometry args={[0.5, 32, 32]} />
            <meshStandardMaterial color={STUBBLE} roughness={0.95} transparent opacity={0.22} depthWrite={false} />
          </mesh>
          {/* Lower lip */}
          <mesh position={[0, -0.255, 0.46]} scale={[0.11, 0.05, 0.07]}>
            <sphereGeometry args={[1, 32, 24]} />
            <meshPhysicalMaterial color={LIP} roughness={0.4} sheen={0.4} sheenColor="#c06a5a" />
          </mesh>
        </group>

        {/* Short, masculine hairline (close crop + slight peak) */}
        <mesh position={[0, 0.08, -0.04]} scale={[1.0, 1.0, 1.0]}>
          <sphereGeometry args={[0.5, 64, 64, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
          <meshStandardMaterial color={HAIR} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
        {/* Sideburns */}
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[0.38 * sx, 0.05, 0.18]} scale={[0.06, 0.16, 0.1]}>
            <sphereGeometry args={[1, 16, 16]} />
            <meshStandardMaterial color={HAIR} roughness={0.9} />
          </mesh>
        ))}

        {/* Heavy brow ridge (masculine) */}
        <mesh position={[0, 0.12, 0.4]} scale={[0.42, 0.07, 0.12]}>
          <sphereGeometry args={[0.5, 32, 24]} />
          <meshPhysicalMaterial color={SKIN} roughness={0.5} sheen={0.5} sheenColor="#d08a72" />
        </mesh>

        {/* Brows */}
        <group ref={browLRef} position={[-0.18, 0.155, 0.46]} rotation={[0, 0, 0.06]}>
          <mesh scale={[0.16, 0.035, 0.05]}>
            <sphereGeometry args={[1, 24, 16]} />
            <meshStandardMaterial color={HAIR} roughness={0.85} />
          </mesh>
        </group>
        <group ref={browRRef} position={[0.18, 0.155, 0.46]} rotation={[0, 0, -0.06]}>
          <mesh scale={[0.16, 0.035, 0.05]}>
            <sphereGeometry args={[1, 24, 16]} />
            <meshStandardMaterial color={HAIR} roughness={0.85} />
          </mesh>
        </group>

        {/* Eyes: sclera (squints to blink) + gaze group (iris/pupil, saccades).
            Seated in shallow sockets and pushed forward so they read clearly. */}
        {([-1, 1] as const).map((sx) => (
          <group key={sx} ref={sx === -1 ? eyeLRef : eyeRRef} position={[0.18 * sx, 0.055, 0.41]}>
            <mesh>
              <sphereGeometry args={[0.082, 48, 48]} />
              <meshStandardMaterial color="#f3efe8" roughness={0.18} />
            </mesh>
            <group ref={sx === -1 ? gazeLRef : gazeRRef} position={[0, 0, 0.06]}>
              <mesh>
                <sphereGeometry args={[0.042, 32, 32]} />
                <meshStandardMaterial color="#5a4326" roughness={0.2} />
              </mesh>
              <mesh position={[0, 0, 0.03]}>
                <sphereGeometry args={[0.02, 24, 24]} />
                <meshStandardMaterial color="#080604" />
              </mesh>
              {/* Catch-light for a wet, alive eye */}
              <mesh position={[0.016, 0.016, 0.042]}>
                <sphereGeometry args={[0.008, 12, 12]} />
                <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.8} toneMapped={false} />
              </mesh>
            </group>
            {/* Upper lid crease */}
            <mesh position={[0, 0.07, 0.03]} scale={[0.1, 0.03, 0.06]}>
              <sphereGeometry args={[1, 16, 12]} />
              <meshPhysicalMaterial color={SKIN} roughness={0.5} sheen={0.5} sheenColor="#d08a72" />
            </mesh>
          </group>
        ))}

        {/* Nose: bridge + tip + nostrils, clearly protruding */}
        <group position={[0, 0.0, 0.42]}>
          <mesh position={[0, 0.05, 0.04]} scale={[0.06, 0.18, 0.1]}>
            <sphereGeometry args={[0.5, 24, 24]} />
            <meshPhysicalMaterial color={SKIN} roughness={0.5} sheen={0.5} sheenColor="#d08a72" />
          </mesh>
          <mesh position={[0, -0.1, 0.12]} scale={[0.09, 0.07, 0.1]}>
            <sphereGeometry args={[0.5, 24, 24]} />
            <meshPhysicalMaterial color={SKIN} roughness={0.5} sheen={0.5} sheenColor="#d08a72" />
          </mesh>
          {[-1, 1].map((sx) => (
            <mesh key={sx} position={[0.035 * sx, -0.12, 0.08]} scale={[0.022, 0.02, 0.03]}>
              <sphereGeometry args={[1, 12, 12]} />
              <meshStandardMaterial color="#5a3a2a" roughness={0.8} />
            </mesh>
          ))}
        </group>

        {/* Mouth: cavity + upper lip + corners (shaped each frame) */}
        <group ref={mouthRef} position={[0, -0.2, 0.44]}>
          <mesh ref={cavityRef} position={[0, -0.02, -0.02]} scale={[0.13, 0.4, 0.08]}>
            <sphereGeometry args={[1, 32, 20]} />
            <meshStandardMaterial color={MOUTH_CAVITY} roughness={0.6} transparent opacity={0.5} />
          </mesh>
          {/* Teeth hint */}
          <mesh position={[0, 0.02, 0.0]} scale={[0.11, 0.02, 0.03]}>
            <sphereGeometry args={[1, 24, 12]} />
            <meshStandardMaterial color="#efe9df" roughness={0.4} />
          </mesh>
          <mesh ref={upperLipRef} position={[0, 0.045, 0.02]} scale={[0.12, 0.045, 0.06]}>
            <sphereGeometry args={[1, 32, 20]} />
            <meshPhysicalMaterial color={LIP} roughness={0.4} sheen={0.4} sheenColor="#c06a5a" />
          </mesh>
          <mesh ref={cornerLRef} position={[-0.11, 0, 0.0]} scale={[0.03, 0.03, 0.04]}>
            <sphereGeometry args={[1, 16, 16]} />
            <meshStandardMaterial color={LIP} roughness={0.45} />
          </mesh>
          <mesh ref={cornerRRef} position={[0.11, 0, 0.0]} scale={[0.03, 0.03, 0.04]}>
            <sphereGeometry args={[1, 16, 16]} />
            <meshStandardMaterial color={LIP} roughness={0.45} />
          </mesh>
        </group>

        {/* Ears */}
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[0.47 * sx, -0.02, 0.0]} scale={[0.07, 0.13, 0.09]}>
            <sphereGeometry args={[1, 32, 32]} />
            <meshPhysicalMaterial color={SKIN} roughness={0.55} sheen={0.45} sheenColor="#d08a72" />
          </mesh>
        ))}
      </group>
    </group>
  );
}
