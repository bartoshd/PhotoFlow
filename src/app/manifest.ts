import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BARTOSH Photography & Film — CRM",
    short_name: "BARTOSH",
    description:
      "Мистецтво справжніх моментів — CRM-система, календар зйомок, клієнтські портали та фінанси для BARTOSH Photography & Film",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF8F5",
    theme_color: "#171310",
    lang: "uk",
    icons: [
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
