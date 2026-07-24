import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Drivers de banco ficam fora do bundle (PGlite usa WASM; pg usa net nativo)
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
};

export default nextConfig;
