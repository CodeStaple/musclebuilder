"use client";

import { Component, Suspense, useEffect, useState, type ReactNode } from "react";
import { useProgress } from "@react-three/drei";
import { toast } from "sonner";
import { useAppStore } from "@/core/store";
import { ANATOMY_URL, checkAnatomyAssetAvailable } from "../lib/anatomyAsset";
import { AnatomyHumanoid } from "./AnatomyHumanoid";
import { RealAnatomyFigure } from "./RealAnatomyFigure";

let warnedFallback = false;

function warnFallbackOnce() {
  if (warnedFallback) return;
  warnedFallback = true;
  toast.info("Procedural mode — run make anatomy.fetch for realistic anatomy", { duration: 5000 });
}

function AnatomyLoadProgress() {
  const { active } = useProgress();
  const setAnatomySceneLoading = useAppStore((s) => s.setAnatomySceneLoading);

  useEffect(() => {
    setAnatomySceneLoading(active);
  }, [active, setAnatomySceneLoading]);

  return null;
}

class AnatomyErrorBoundary extends Component<
  { children: ReactNode; onError: () => void; fallback: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(err: Error) {
    console.warn("[AnatomyLoader]", err.message);
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function RealFigureGate({ onFallback }: { onFallback: () => void }) {
  return (
    <AnatomyErrorBoundary onError={onFallback} fallback={<AnatomyHumanoid />}>
      <Suspense fallback={null}>
        <RealAnatomyFigure />
      </Suspense>
    </AnatomyErrorBoundary>
  );
}

export function AnatomyLoader() {
  const [mode, setMode] = useState<"checking" | "real" | "fallback">("checking");
  const setAnatomySceneLoading = useAppStore((s) => s.setAnatomySceneLoading);

  useEffect(() => {
    let cancelled = false;
    setAnatomySceneLoading(true);
    checkAnatomyAssetAvailable().then((ok) => {
      if (cancelled) return;
      if (ok) setMode("real");
      else {
        warnFallbackOnce();
        setMode("fallback");
        setAnatomySceneLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [setAnatomySceneLoading]);

  useEffect(() => {
    if (mode === "checking") setAnatomySceneLoading(true);
    if (mode === "fallback") setAnatomySceneLoading(false);
  }, [mode, setAnatomySceneLoading]);

  if (mode === "checking") return null;

  return (
    <>
      <AnatomyLoadProgress />
      {mode === "real" ? (
        <RealFigureGate
          onFallback={() => {
            warnFallbackOnce();
            setMode("fallback");
            setAnatomySceneLoading(false);
          }}
        />
      ) : (
        <AnatomyHumanoid />
      )}
    </>
  );
}

/** Preload anatomy GLB on dashboard mount */
export function preloadAnatomyAsset() {
  if (typeof window === "undefined") return;
  void checkAnatomyAssetAvailable().then((ok) => {
    if (ok) {
      import("@react-three/drei").then(({ useGLTF }) =>
        useGLTF.preload(ANATOMY_URL, "https://www.gstatic.com/draco/versioned/decoders/1.5.7/"),
      );
    }
  });
}
