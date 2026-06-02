import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "MuscleBuilder — 3D recovery heatmap",
  robots: { index: false, follow: false },
};

export default function EmbedArenaLayout({ children }: { children: React.ReactNode }) {
  return children;
}
