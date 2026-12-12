import { afterEach, expect, test } from "bun:test";
import { deliverTicket, gameCallback } from "@/lib/account";

test("only the game's own loopback callback is accepted", () => {
    for (const ok of ["http://127.0.0.1:1/callback/", "http://127.0.0.1:54321/callback/", "http://127.0.0.1:65535/callback/"]) {
        expect(gameCallback(ok)).toBe(ok);
    }
    for (const bad of [
        null,
        "",
        "http://127.0.0.1:0/callback/",
        "http://127.0.0.1:65536/callback/",
        "http://127.0.0.1:080/callback/",
        "http://127.0.0.1/callback/",
        "https://127.0.0.1:5000/callback/",
        "http://localhost:5000/callback/",
        "http://127.0.0.1:5000/callback",
        "http://127.0.0.1:5000/callback/?x=1",
        "http://127.0.0.1:5000/callback/#x",
        "http://127.0.0.1:5000@evil.test/callback/",
        "http://127.0.0.1:5000/callback/\n",
    ]) {
        expect(gameCallback(bad)).toBeNull();
    }
});

const realFetch = globalThis.fetch;
afterEach(() => {
    globalThis.fetch = realFetch;
    Reflect.deleteProperty(globalThis, "window");
});

test("the ticket goes to the game once, and a refusal isn't reported as signed in", async () => {
    const assigned: string[] = [];
    Object.assign(globalThis, { window: { location: { assign: (url: string) => assigned.push(url) } } });
    const answer = (res: () => Promise<Response>) => {
        globalThis.fetch = Object.assign(res, { preconnect: () => {} }) as typeof fetch;
    };

    answer(async () => new Response(null, { status: 204 }));
    expect(await deliverTicket("http://127.0.0.1:5000/callback/?token=t")).toBe(true);
    answer(async () => new Response("expired", { status: 400 }));
    expect(await deliverTicket("http://127.0.0.1:5000/callback/?token=t")).toBe(false);
    expect(assigned).toEqual([]);

    answer(() => Promise.reject(new TypeError("Failed to fetch")));
    expect(await deliverTicket("http://127.0.0.1:5000/callback/?token=t")).toBe(true);
    expect(assigned).toEqual(["http://127.0.0.1:5000/callback/?token=t"]);
});
