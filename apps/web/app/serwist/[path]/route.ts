import { spawnSync } from "node:child_process";
import { createSerwistRoute } from "@serwist/turbopack";

const revision = spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" }).stdout?.trim() ?? crypto.randomUUID();

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute({
  swSrc: "app/sw.ts",
  useNativeEsbuild: true,
  globIgnores: [
    "**/node_modules/**/*",
    "public/sw*",
    "public/swe-worker*",
    "public/~offline",
    "**/*.map",
    "**/_clientMiddlewareManifest.js",
    "**/_buildManifest.js",
    "**/_ssgManifest.js",
    "**/middleware-build-manifest.js",
  ],
});
