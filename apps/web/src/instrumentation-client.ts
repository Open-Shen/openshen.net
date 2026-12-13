// The game's embedded Chromium 100 predates `AbortSignal.timeout` (103) and popovers (114).
AbortSignal.timeout ??= (ms: number) => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(new DOMException("The operation timed out.", "TimeoutError")), ms);
    return controller.signal;
};
if (!("popover" in HTMLElement.prototype)) void import("@oddbird/popover-polyfill");
