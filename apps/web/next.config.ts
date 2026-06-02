import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  transpilePackages: ["@musclebuilder/shared"],
  output: "standalone",
  // Monorepo: trace files from repo root, not a parent lockfile directory.
  outputFileTracingRoot: path.join(__dirname, "../.."),
  // Lint is enforced separately in CI (`pnpm lint`) and typecheck (`tsc`); don't
  // let a stray lint error block the production/deploy build. Type errors still fail.
  eslint: { ignoreDuringBuilds: true },
  async headers() {
    return [
      {
        source: "/embed/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'self' https://musclebuilder.io https://www.musclebuilder.io http://musclebuilder.io http://www.musclebuilder.io",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
