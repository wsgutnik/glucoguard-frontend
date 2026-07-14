import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  turbopack: {
    root: "..",
  },
  async rewrites() {
    return [
      {
        source: "/api/glucacon/:path*",
        destination: `${process.env.NEXT_PUBLIC_API_URL || "http://companion:3002"}/api/glucacon/:path*`,
      },
    ];
  },
};

export default nextConfig;
