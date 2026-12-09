import type { NextConfig } from "next";

const commonHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["unpdf"],
  // Knowledge uploads (PDF up to 5 MB) go through a server action.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  async headers() {
    return [
      // The app itself must never be framed (clickjacking)…
      {
        source: "/((?!embed/).*)",
        headers: [
          ...commonHeaders,
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
          },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      // …except the chat widget, which customers embed on their own websites. It holds no
      // owner data and has no state-changing actions besides sending a chat message.
      {
        source: "/embed/:path*",
        headers: [
          ...commonHeaders,
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors *; base-uri 'self'; form-action 'self'",
          },
        ],
      },
      // The loader script is fetched from customers' websites.
      {
        source: "/widget.js",
        headers: [
          { key: "Cache-Control", value: "public, max-age=300" },
          { key: "Access-Control-Allow-Origin", value: "*" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
