import type { NextConfig } from "next";

const tunnelHost = process.env.TUNNEL_HOST;

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "127.0.0.1",
    ...(tunnelHost ? [tunnelHost] : []),
  ],
};

export default nextConfig;
