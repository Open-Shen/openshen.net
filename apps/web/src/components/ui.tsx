import type { Project, SourceHost } from "@openshen/projects";
import type { ReactNode } from "react";
import type { Messages } from "@/i18n";
import { Icon } from "./Icon";

/** 6.6 Band: a scene, a scrim and a text column. */
export function Band({
    variant,
    top = false,
    scene = "hero",
    labelledBy,
    credit,
    children,
}: {
    variant: "hero" | "mirrored" | "short";
    /** The first band on a page: its scene is pinned while the page scrolls (4.4). */
    top?: boolean;
    scene?: "hero" | "contribute";
    labelledBy: string;
    /** Credit line for the painting, shown in the band's corner. */
    credit?: string;
    children: ReactNode;
}) {
    const classes = ["band", `band--${variant}`, top && "band--top"].filter(Boolean).join(" ");
    return (
        <section className={classes} aria-labelledby={labelledBy}>
            <div className={scene === "contribute" ? "scene scene--contribute" : "scene"} aria-hidden="true" />
            <div className="container">
                <div className="band__content">{children}</div>
            </div>
            {credit && (
                <a className="scene-credit" href="https://joannetran.artstation.com">
                    {credit}
                </a>
            )}
        </section>
    );
}

export function RecommendedBadge({ m }: { m: Messages }) {
    return (
        <span className="badge badge--success">
            <Icon name="seal-check" />
            {m.common.recommended}
        </span>
    );
}

export function PrereleaseBadge({ m }: { m: Messages }) {
    return (
        <span className="badge badge--caution">
            <Icon name="flask" />
            {m.common.prerelease}
        </span>
    );
}

export function hostIcon(host: SourceHost) {
    return host === "github" ? "github-logo" : "gitlab-logo-simple";
}

/** 6.8 Source link: the host's logo and name come from the project's `sourceHost`. */
export function SourceLink({ project, m }: { project: Project; m: Messages }) {
    return (
        <a className="source" href={project.sourceUrl}>
            <Icon name={hostIcon(project.sourceHost)} />
            {project.sourceHost === "github" ? m.common.sourceOnGitHub : m.common.sourceOnGitLab}
        </a>
    );
}

/** A placeholder bar for a value that is still loading (7.2). Hidden from assistive technology. */
export function Placeholder() {
    return <span className="placeholder" aria-hidden="true" />;
}
