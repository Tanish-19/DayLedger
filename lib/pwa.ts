import type { MetadataRoute } from "next";

export function manifest(scope: "/admin" | "/view"): MetadataRoute.Manifest {
  return {
    id: scope,
    name: scope === "/view" ? "DayLedger Family Viewer" : "DayLedger",
    short_name: scope === "/view" ? "DayLedger Family" : "DayLedger",
    description: "Personal spending, budgets and balances.",
    start_url: scope,
    scope,
    display: "standalone",
    background_color: "#F8FAFC",
    theme_color: "#0F172A",
    lang: "en-IN",
    icons: [
      { src: "/icon-192.png", type: "image/png", sizes: "192x192", purpose: "any" },
      { src: "/icon-512.png", type: "image/png", sizes: "512x512", purpose: "any" },
      { src: "/icon-maskable.png", type: "image/png", sizes: "512x512", purpose: "maskable" },
    ],
  };
}
