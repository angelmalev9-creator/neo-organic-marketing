import type { MetadataRoute } from "next";

/** Saved to a phone's home screen the platform opens like an app, straight on the plan. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NEO Social Pro",
    short_name: "NEO Social",
    description: "AI прави постовете и видеата за целия месец и ги публикува сам.",
    lang: "bg",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
