import type { CSSProperties } from "react";
import { iconPaths, type IconName } from "./icon-paths";

export type { IconName };

/** The inline sprite, once per page. Icons reference it with `<use>` (design plan, section 5). */
export function IconSprite() {
    return (
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
            <defs>
                {(Object.keys(iconPaths) as IconName[]).map((name) => (
                    <symbol key={name} id={`i-${name}`} viewBox="0 0 256 256">
                        <path d={iconPaths[name]} />
                    </symbol>
                ))}
            </defs>
        </svg>
    );
}

/** A decorative icon beside a text label. Standalone icons get their name from their link or button. */
export function Icon({
    name,
    className = "icon",
    style,
}: {
    name: IconName;
    className?: string;
    style?: CSSProperties;
}) {
    return (
        <svg className={className} style={style} aria-hidden="true" focusable="false">
            <use href={`#i-${name}`} />
        </svg>
    );
}
