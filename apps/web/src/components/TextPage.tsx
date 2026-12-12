import type { ReactNode } from "react";
import { Band } from "./ui";

/** 7.3 Inner pages: a page title band, then one text column at the 40rem measure. */
export function TextPage({
    title,
    lead,
    centered = false,
    children,
}: {
    title: string;
    lead: string;
    centered?: boolean;
    children: ReactNode;
}) {
    return (
        <main id="content" tabIndex={-1} className={centered ? "centered" : undefined}>
            <Band variant="short" top labelledBy="page-h">
                <h1 id="page-h">{title}</h1>
                <p className="lead">{lead}</p>
            </Band>
            <div className="section">
                <div className="container text-page">{children}</div>
            </div>
        </main>
    );
}
