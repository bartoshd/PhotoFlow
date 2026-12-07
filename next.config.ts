import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingIncludes: {
    "/api/**": ["./public/fonts/*.ttf"],
  },
};

export default nextConfig;
