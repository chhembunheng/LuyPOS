import type { NextConfig } from "next";
import { legacyCatalogPageRoutes } from "./src/features/catalog/routes";

const nextConfig: NextConfig = {
  async redirects() {
    return legacyCatalogPageRoutes;
  },
};

export default nextConfig;
