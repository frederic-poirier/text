import { env } from "cloudflare:workers";
import { RENDER_VERSION, type ProcessedPage } from "../process";
import { hashUrl } from "../process/images";
import { dropHtml, loadHtml, placeHtml } from "./html";

export type PageListRow = Pick<PageRow, "url" | "title" | "description" | "read_at" | "progress_block">;
export type PageRow = {
    url: string;
    html: string;
    html_key: string | null;
    title: string;
    description: string | null;
    read_at: string;
    progress_block: number | null;
    progress_offset: number | null;
    version: number;
};

async function htmlKey(url: string) {
    return `pages/${await hashUrl(url)}/v${RENDER_VERSION}.html`;
}

export async function listPages(): Promise<PageListRow[]> {
    const { results } = await env.DB.prepare(
        "SELECT url, title, description, read_at, progress_block FROM Pages ORDER BY read_at DESC",
    ).all<PageListRow>();
    return results;
}

export async function getPage(url: string): Promise<PageRow | null> {
    return env.DB.prepare("UPDATE Pages SET read_at = CURRENT_TIMESTAMP WHERE url = ? RETURNING *")
        .bind(url)
        .first<PageRow>();
}

// The stored html, from the row or from R2 for a page too big for D1.
export async function pageHtml(page: PageRow): Promise<string | null> {
    return loadHtml(page);
}

export async function createPage(page: ProcessedPage): Promise<void> {
    const stored = await placeHtml(await htmlKey(page.url), page.html);
    await env.DB.prepare(
        `INSERT INTO Pages (url, title, html, html_key, description, version)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT DO NOTHING`,
    )
        .bind(page.url, page.title, stored.html ?? "", stored.html_key, page.description, RENDER_VERSION)
        .run();
}

// Stores a fresh render of a cached page, keeping its reading position.
export async function updatePage(page: ProcessedPage, previousKey: string | null): Promise<void> {
    const stored = await placeHtml(await htmlKey(page.url), page.html);
    await env.DB.prepare("UPDATE Pages SET title = ?, html = ?, html_key = ?, description = ?, version = ? WHERE url = ?")
        .bind(page.title, stored.html ?? "", stored.html_key, page.description, RENDER_VERSION, page.url)
        .run();
    if (previousKey && previousKey !== stored.html_key) await dropHtml(previousKey);
}

export async function deletePage(url: string): Promise<void> {
    const row = await env.DB.prepare("DELETE FROM Pages WHERE url = ? RETURNING html_key").bind(url).first<{ html_key: string | null }>();
    await dropHtml(row?.html_key);
}
