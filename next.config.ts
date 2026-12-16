import type { NextConfig } from "next";

import { developmentTunnel } from "./src/lib/tunnel";

const tunnel = developmentTunnel(process.env.NODE_ENV, process.env.NGROK_URL);

const nextConfig: NextConfig = {
  ...(tunnel ? {
    allowedDevOrigins: [new URL(tunnel).hostname],
    env: { NEXT_PUBLIC_WEBHOOK_ORIGIN: tunnel },
  } : {}),
  devIndicators: false,
};

export default nextConfig;
