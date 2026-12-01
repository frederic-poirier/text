// Saves the reading position (top-level block + fraction of it) and restores it on load.
(() => {
    const main = document.querySelector("main[data-kind]");
    if (!main) return;
    const { kind, key } = main.dataset;
    // The position is restored below; the browser's own restoration would fight it (after an
    // emptied page reloads, it remembers a scroll of 0).
    history.scrollRestoration = "manual";
    const blocks = () => Array.from(main.children);
    const saved = main.dataset.block === undefined ? null : { block: +main.dataset.block, offset: +main.dataset.offset };
    let lastSent = JSON.stringify(saved);

    function restore() {
        const el = saved && blocks()[saved.block];
        if (!el) return;
        const rect = el.getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + rect.top + rect.height * saved.offset, behavior: "instant" });
    }

    // Null when at the top or at the end: a finished text reopens from the start.
    function current() {
        const atTop = window.scrollY < 50;
        const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 50;
        if (atTop || atEnd) return null;
        const list = blocks();
        const block = list.findIndex((el) => el.getBoundingClientRect().bottom > 0);
        if (block === -1) return null;
        const rect = list[block].getBoundingClientRect();
        const offset = rect.top >= 0 || rect.height === 0 ? 0 : Math.min(1, -rect.top / rect.height);
        return { block, offset: Math.round(offset * 1000) / 1000 };
    }

    function save(final) {
        // An emptied page (see pagehide below) has no position left to report.
        if ("emptied" in main.dataset) return;
        const progress = current();
        const json = JSON.stringify(progress);
        if (json === lastSent) return;
        lastSent = json;
        const payload = JSON.stringify({ kind, key, progress });
        if (final && navigator.sendBeacon) navigator.sendBeacon("/progress", new Blob([payload], { type: "text/plain" }));
        else fetch("/progress", { method: "POST", body: payload, keepalive: true });
    }

    restore();
    // Fonts load after the first layout and shift the blocks: restore again unless the reader moved.
    let moved = false;
    for (const event of ["wheel", "touchstart", "keydown", "mousedown"]) {
        window.addEventListener(event, () => (moved = true), { once: true, passive: true });
    }
    document.fonts?.ready.then(() => moved || restore());

    let timer;
    window.addEventListener("scroll", () => {
        clearTimeout(timer);
        timer = setTimeout(() => save(false), 500);
    });
    document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && save(true));
    window.addEventListener("pagehide", () => save(true));

    // The back/forward cache keeps a whole copy of every page left behind: for a book, tens of MB
    // per visit, piling up in the tab. A heavy page empties itself as it goes into that cache,
    // after saving the position, and reloads from the server if it is brought back.
    const HEAVY_NODES = 5000;
    window.addEventListener("pagehide", (event) => {
        if (event.persisted && main.getElementsByTagName("*").length > HEAVY_NODES) {
            main.replaceChildren();
            main.dataset.emptied = "";
        }
    });
    window.addEventListener("pageshow", (event) => {
        if (event.persisted && "emptied" in main.dataset) location.reload();
    });
})();
