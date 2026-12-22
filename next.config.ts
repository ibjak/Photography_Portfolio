import type { NextConfig } from "next";

const imageCacheControl = "public, max-age=604800, stale-while-revalidate=86400";
const securityHeaders = [
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), geolocation=(), microphone=()",
  },
];

const nextConfig: NextConfig = {
  reactCompiler: true,
  outputFileTracingRoot: process.cwd(),
  // Link previews are generated at build time. Keep the originals out of the
  // deployed function.
  outputFileTracingExcludes: {
    "/share/*": ["./Photo Gallery/**/*"],
  },
  images: {
    localPatterns: [
      { pathname: "/photos/*", search: "" },
      { pathname: "/social-icons/*", search: "" },
    ],
    qualities: [75],
    // Web copies are at most 2560px (MAX_SIDE in scripts/webPhoto.mjs), so
    // nothing larger is useful (the default list goes up to 3840).
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 2560],
    // New exports get new content-based URLs.
    minimumCacheTTL: 2678400,
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        // Named after their content, so a changed photo gets a new address.
        source: "/photos/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=2678400, immutable" },
        ],
      },
      {
        source: "/social-icons/:path*",
        headers: [{ key: "Cache-Control", value: imageCacheControl }],
      },
    ];
  },
};

export default nextConfig;
