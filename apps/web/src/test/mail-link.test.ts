import { expect, test } from "bun:test";
import { linkFromHash } from "@/lib/account";

test("mail links split into a token and an optional new address", () => {
    expect(linkFromHash("#tok")).toEqual({ token: "tok", email: "" });
    expect(linkFromHash("#tok:new%2Bx%40example.com")).toEqual({ token: "tok", email: "new+x@example.com" });
    expect(linkFromHash("#tok:%E0")).toEqual({ token: "tok", email: "" });
    expect(linkFromHash("")).toBeNull();
    expect(linkFromHash("#%E0:a%40b.c")).toBeNull();
});
