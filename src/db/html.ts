import { env } from "cloudflare:workers";

// D1 caps a row at 2 MB. Html past the budget goes to R2 and the row keeps only its key, so a
// book is rendered once per render version instead of on every read.
const ROW_BUDGET = 1_400_000;

export type StoredHtml = { html: string | null; html_key: string | null };

// `others` is the size of what else the row holds (the markdown of a text).
export async function placeHtml(key: string, html: string, others = 0): Promise<StoredHtml> {
    if (html.length + others <= ROW_BUDGET) return { html, html_key: null };
    await env.HTML_STORE.put(key, html, { httpMetadata: { contentType: "text/html; charset=utf-8" } });
    return { html: null, html_key: key };
}

export async function loadHtml(row: StoredHtml): Promise<string | null> {
    if (row.html_key) return (await env.HTML_STORE.get(row.html_key))?.text() ?? null;
    return row.html || null;
}

export async function dropHtml(key: string | null | undefined): Promise<void> {
    if (key) await env.HTML_STORE.delete(key);
}
