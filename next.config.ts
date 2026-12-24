import type { NextConfig } from "next";

/** @type {import('next').NextConfig} */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  agentRules: false,
  // Static export so the whole app can be hosted on GitHub Pages (no server).
  output: "export",
  basePath: "/Jam-Life",
  // GitHub Pages serves directories as /path/ -> index.html.
  trailingSlash: true,
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: "http", hostname: "localhost" },
      { protocol: "https", hostname: "localhost" },
      { protocol: "https", hostname: "**" },
    ],
  },
  env: {
    NEXT_PUBLIC_SHOW_DOWNLOAD: require("node:fs").existsSync("public/Jam-Life-Pro.zip")
      ? "true"
      : "false",
    // Force demo mode so the static build needs no backend / database.
    NEXT_PUBLIC_DEMO_MODE: "true",
  },
  // Keep Next's tracing root on this app despite the separate repository-level lockfile.
  outputFileTracingRoot: process.cwd(),
};

export default nextConfig;
