import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

/**
 * Production builds are a static export (`out/`) that NGINX serves; `/api/` goes to the release
 * API. The dev server stands in for NGINX: it sends `/` to English and proxies `/api/`.
 */
export default function config(phase: string): NextConfig {
    const dev = phase === PHASE_DEVELOPMENT_SERVER;
    const api = process.env.API_URL ?? "http://127.0.0.1:3001";
    return {
        output: dev ? undefined : "export",
        trailingSlash: true,
        reactStrictMode: true,
        poweredByHeader: false,
        transpilePackages: ["@openshen/projects"],
        images: { unoptimized: true },
        ...(dev
            ? {
                    async rewrites() {
                        return [{ source: "/api/:path*", destination: `${api}/api/:path*` }];
                    },
                    async redirects() {
                        return [{ source: "/", destination: "/en/", permanent: false }];
                    },
                }
            : {}),
    };
}
