import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Desaka Bali — Tour & Rental",
    short_name: "Desaka Bali",
    description: "Aplikasi manajemen booking, invoice, dan agreement Desaka Bali.",
    start_url: "/admin",
    display: "standalone",
    background_color: "#FAF9F6",
    theme_color: "#EA580C",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/images/logodesaka.png?v=2",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/images/logodesaka.png?v=2",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
