import { env } from "cloudflare:workers";
import { RENDER_VERSION, type ProcessedPage } from "../process";

export type PageListRow = Omit<PageRow, "html" | "progress_offset" | "version">;
type PageRow = {
    url: string;
    html: string;
    title: string;
    description: string | null;
    read_at: string;
    progress_block: number | null;
    progress_offset: number | null;
    version: number;
};

export async function listPages(): Promise<PageListRow[]> {
    const { results } = await env.DB.prepare(
        "SELECT url, title, description, read_at, progress_block FROM Pages ORDER BY read_at DESC",
    ).all<PageListRow>();
    return results;
}

export async function getPage(url: string): Promise<PageRow | null> {
    return env.DB.prepare(
        `UPDATE Pages
       SET read_at = CURRENT_TIMESTAMP
       WHERE url = ?
       RETURNING *`,
    )
        .bind(url)
        .first<PageRow>();
}

export async function createPage(page: ProcessedPage): Promise<PageRow | null> {
    return env.DB.prepare(
        `INSERT INTO Pages (url, title, html, description, version)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT DO NOTHING
        RETURNING *`,
    )
        .bind(page.url, page.title, page.html, page.description, RENDER_VERSION)
        .first<PageRow>();
}

export async function deletePage(url: string): Promise<void> {
    await env.DB.prepare("DELETE FROM Pages WHERE url = ?").bind(url).run();
}

// Stores a fresh render of a cached page, keeping its reading position.
export async function updatePage(page: ProcessedPage): Promise<void> {
    await env.DB.prepare("UPDATE Pages SET title = ?, html = ?, description = ?, version = ? WHERE url = ?")
        .bind(page.title, page.html, page.description, RENDER_VERSION, page.url)
        .run();
}
