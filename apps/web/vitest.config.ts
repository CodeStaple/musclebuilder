import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  root: path.resolve(__dirname),
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    css: false,
    pool: "forks",
  },
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  css: { postcss: { plugins: [] } },
});
