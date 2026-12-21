import type { MetadataRoute } from "next";

/** Maakt het CRM installeerbaar op het beginscherm van een telefoon; nodig voor pushmeldingen op een iPhone. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KernCRM",
    short_name: "KernCRM",
    description: "CRM voor kozijnbedrijven",
    start_url: "/",
    scope: "/",
    display: "standalone",
    lang: "nl",
    background_color: "#f5f5f4",
    theme_color: "#24332b",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
