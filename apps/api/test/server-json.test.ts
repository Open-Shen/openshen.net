import { describe, expect, test } from "bun:test";
import { createApp } from "../src/app";
import { serverJsonLoader } from "../src/server-json";

const URL_ = "https://sdk.test/server.json";
const serve = (body: string, status = 200) => async () => new Response(body, { status });

describe("server.json", () => {
    test("passes the demo server's body through, adding the community links", async () => {
        const body = '{"sdkServer":"https://sdk.test","dispatchServer":"https://dispatch.test","dispatchKey":"k"}';
        const app = createApp({
            getReleases: async () => {
                throw new Error("unused");
            },
            getStream: async () => [],
            version: "test",
            getServerJson: () => serverJsonLoader(URL_, 1000, serve(body)).get(),
        });
        const res = await app.handle(new Request("http://site.test/api/server-json"));
        expect(res.status).toBe(200);
        expect(res.headers.get("content-type")).toBe("application/json");
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(await res.json()).toEqual({ ...JSON.parse(body), socials: { discord: "https://discord.gg/sJ7VatCYvZ" } });
    });

    test("keeps the demo server's own socials untouched", async () => {
        const body = '{"sdkServer":"https://sdk.test","socials":{"youtube":"https://youtube.com/@x"}}';
        expect(await serverJsonLoader(URL_, 1000, serve(body)).get()).toBe(body);
    });

    test("refuses an upstream error, non-JSON, a non-object or anything past 64 KiB", async () => {
        const big = JSON.stringify({ pad: "x".repeat(64 * 1024) });
        for (const [body, status] of [["{}", 503], ["<html>", 200], ["[1]", 200], [big, 200]] as const) {
            await expect(serverJsonLoader(URL_, 1000, serve(body, status)).get()).rejects.toThrow();
        }
    });

    test("answers 502 when it has nothing to serve", async () => {
        const app = createApp({
            getReleases: async () => {
                throw new Error("unused");
            },
            getStream: async () => [],
            version: "test",
            getServerJson: () => serverJsonLoader(URL_, 1000, serve("down", 503)).get(),
        });
        const res = await app.handle(new Request("http://site.test/api/server-json"));
        expect(res.status).toBe(502);
    });
});
