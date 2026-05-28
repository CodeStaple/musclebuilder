import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  transpilePackages: ["@musclebuilder/shared"],
  output: "standalone",
  // Monorepo: trace files from repo root, not a parent lockfile directory.
  outputFileTracingRoot: path.join(__dirname, "../.."),
};

export default nextConfig;
