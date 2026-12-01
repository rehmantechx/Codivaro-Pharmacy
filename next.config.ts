import type { NextConfig } from "next";

// 'unsafe-eval' is only needed by the Next.js development runtime. It is
// never in the production Content-Security-Policy.
const isDev = process.env.NODE_ENV === "development";
const scriptSrc = isDev ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'" : "script-src 'self' 'unsafe-inline'";

const securityHeaders = [
  { key: "Content-Security-Policy", value: `default-src 'self'; ${scriptSrc}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'` },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // camera=(self) so a future webcam 2D barcode scanner on this origin is
  // not blocked by the permissions policy. Microphone and geolocation stay off.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

// Authenticated role views and API responses are never cached.
const noStoreHeaders = [{ key: "Cache-Control", value: "no-store, no-cache, must-revalidate, proxy-revalidate" }];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/login/:path*", headers: noStoreHeaders },
      { source: "/architecture/:path*", headers: noStoreHeaders },
      { source: "/pharmacist/:path*", headers: noStoreHeaders },
      { source: "/auditor/:path*", headers: noStoreHeaders },
      { source: "/api/:path*", headers: noStoreHeaders },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
