import type { NextConfig } from "next";

// The cloud preview proxies requests through a public hostname, which would
// otherwise fail the Server Action origin check. Only an explicitly configured
// host is trusted, plus localhost for local development.
const previewHost = process.env.PREVIEW_HOSTNAME?.trim();

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
      allowedOrigins: ["localhost:3000", ...(previewHost ? [previewHost] : [])],
    },
  },
  // The dev server is reached through the cloud preview proxy, so its host
  // must be trusted for dev asset and server-action requests.
  allowedDevOrigins: previewHost ? [previewHost] : [],
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;
