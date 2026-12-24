import type { MetadataRoute } from "next";
import { APP_NAME, APP_TAGLINE } from "@/config";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${APP_NAME}: ${APP_TAGLINE}`, short_name: APP_NAME, start_url: "/", display: "standalone", background_color: "#ffffff", theme_color: "#00573f",
    icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }],
    share_target: { action: "/share", method: "POST", enctype: "multipart/form-data", params: { title: "title", text: "text", url: "url", files: [{ name: "image", accept: ["image/*"] }] } },
  };
}
