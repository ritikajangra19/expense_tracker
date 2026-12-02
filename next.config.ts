import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Local-only database used in development; load it from node_modules as is.
  serverExternalPackages: ["@electric-sql/pglite"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
