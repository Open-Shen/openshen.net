import { describe, expect, test } from "bun:test";
import { projects, type ReleasesResponse } from "@openshen/projects";
import { downloadUrl, projectView } from "@/lib/release-view";

const data: ReleasesResponse = {
    fetchedAt: "2026-12-06T00:00:00Z",
    partial: true,
    recent: [],
    projects: {
        installer: {
            state: "ok",
            release: {
                version: "1.0.0",
                tag: "v1.0.0",
                publishedAt: "2026-12-02T00:00:00Z",
                prerelease: false,
                url: "https://github.com/openshen/installer/releases/tag/v1.0.0",
                files: {
                    "openshen-installer-windows-x64.exe": {
                        name: "openshen-installer-windows-x64.exe",
                        size: 1,
                        sha256: null,
                        url: "https://example.test/direct.exe",
                    },
                },
            },
        },
        server: { state: "error" },
        client: { state: "none" },
        launcher: { state: "none" },
    },
};

describe("projectView", () => {
    test("follows the loading, failed and loaded states", () => {
        expect(projectView(projects.installer, { state: "loading" }).kind).toBe("loading");
        expect(projectView(projects.installer, { state: "failed" }).kind).toBe("failed");
        expect(projectView(projects.installer, { state: "loaded", data }).kind).toBe("ok");
        expect(projectView(projects.server, { state: "loaded", data }).kind).toBe("failed");
        expect(projectView({ ...projects.server, status: "unreleased" }, { state: "loaded", data }).kind).toBe("unreleased");
    });

    test("download links use the release's file, else GitHub's latest address", () => {
        const view = projectView(projects.installer, { state: "loaded", data });
        const [win, linux] = projects.installer.files;
        expect(downloadUrl(projects.installer, win!, view)).toBe("https://example.test/direct.exe");
        expect(downloadUrl(projects.installer, linux!, view)).toBe(
            "https://github.com/openshen/installer/releases/latest/download/openshen-installer-linux-x64.AppImage",
        );
        // A project on pre-releases: GitHub's latest address would skip it, so the release list.
        const launcher = { ...projects.launcher, status: "prerelease" as const };
        expect(downloadUrl(launcher, launcher.files[0]!, { kind: "loading" })).toBe(
            "https://github.com/ys4e/ys-compass/releases",
        );
    });
});
