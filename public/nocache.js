// Keeps every page out of the back/forward cache: going back refetches the page, which the server
// answers from its own cache. Each cached copy of a book held tens of MB in the tab.
// Cache-Control: no-store is not enough, Chrome caches those pages too. What works is a Web Lock:
// every page asks for the same one, and Chrome evicts a cached page as soon as a newer page waits
// on a lock it holds.
(() => {
    navigator.locks?.request("text-page", () => new Promise(() => {}));
    // Any browser that still restores a page from the cache gets a fresh copy instead.
    window.addEventListener("pageshow", (event) => {
        if (event.persisted) location.reload();
    });
})();
