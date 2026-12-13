import type { MetadataRoute } from "next";
import en from "@/i18n/messages/en";
import { brandColor } from "@/lib/metadata";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
    return {
        name: en.meta.siteName,
        short_name: en.meta.siteName,
        description: en.meta.homeDescription,
        start_url: "/",
        display: "browser",
        theme_color: brandColor,
        background_color: brandColor,
        icons: [
            { src: "/resources/brand/icon-192.png", sizes: "192x192", type: "image/png" },
            { src: "/resources/brand/icon-512.png", sizes: "512x512", type: "image/png" },
        ],
    };
}
