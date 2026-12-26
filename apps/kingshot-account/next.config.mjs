import { withSecurityHeaders } from "@data-projects/shared/next-headers";

/** @type {import("next").NextConfig} */
const nextConfig = withSecurityHeaders({
  reactCompiler: true,
  experimental: {
    agentUpgrade: "security",
  },
  transpilePackages: ["@data-projects/shared"],
});

export default nextConfig;
