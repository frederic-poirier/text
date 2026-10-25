const TRACKING_PARAMS = [
    /^utm_/i,
    /^fbclid$/i,
    /^gclid$/i,
    /^gclsrc$/i,
    /^mc_cid$/i,
    /^mc_eid$/i,
    /^_ga$/i,
    /^ref$/i,
];
const PAGE_EXTENSION = /\.(html?|shtml|xhtml|php\d?|aspx?|jsp|cfm)$/i;
const INDEX_PAGE = /\/(index|default)\.[a-z0-9]+$/i;
export function normalizePageUrl(input: string): string {
    const url = new URL(input); // throw si invalide
    url.hash = "";
    url.username = "";
    url.password = "";
    for (const key of url.searchParams.keys()) {
        if (TRACKING_PARAMS.some((p) => (p instanceof RegExp ? p.test(key) : p === key))) {
            url.searchParams.delete(key);
        }
    }
    // optionnel : ordre stable des query params
    url.searchParams.sort();
    url.pathname = url.pathname.replace(INDEX_PAGE, "/").replace(PAGE_EXTENSION, "");
    // optionnel : trailing slash (sauf racine)
    if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
        url.pathname = url.pathname.slice(0, -1);
    }
    return url.href;
}
