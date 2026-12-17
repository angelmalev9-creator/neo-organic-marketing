import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The poster fonts are read from disk when a post visual is drawn on the server.
  outputFileTracingIncludes: {
    "/**/*": ["./src/assets/fonts/**/*"],
    // Reels are put together with ffmpeg on the server.
    "/api/**/*": ["./src/assets/fonts/**/*", "./node_modules/ffmpeg-static/ffmpeg"],
    // Logos served as WebP are turned into PNG with the same ffmpeg (find or upload a logo).
    "/dashboard/business": ["./src/assets/fonts/**/*", "./node_modules/ffmpeg-static/ffmpeg"],
  },
  serverExternalPackages: ["ffmpeg-static"],
  // The landing's sample visuals and Reel covers, served at the size the page shows them.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "tkrbqlpy6dasvct2.public.blob.vercel-storage.com", pathname: "/samples/**" },
      { protocol: "https", hostname: "tkrbqlpy6dasvct2.public.blob.vercel-storage.com", pathname: "/reel/samples/**" },
    ],
  },
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
