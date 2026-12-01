import { env } from "cloudflare:workers";
import { RENDER_VERSION } from "../process";
import { dropHtml, loadHtml, placeHtml } from "./html";

// Everything a read needs. The markdown body is left out: a book's body is over a megabyte and
// is only needed to render again.
export type TextRow = {
    id: number;
    title: string | null;
    html: string | null;
    html_key: string | null;
    version: number;
    progress_block: number | null;
    progress_offset: number | null;
};

export type TextListRow = { id: number; title: string | null; read_at: string; progress_block: number | null };

const htmlKey = (id: number) => `texts/${id}/v${RENDER_VERSION}.html`;

export async function createText(body: string, title: string, render: (body: string) => string): Promise<number> {
    const row = await env.DB.prepare(
        "INSERT INTO Texts (body, title, read_at, version) VALUES (?, ?, CURRENT_TIMESTAMP, 0) RETURNING id",
    )
        .bind(body, title)
        .first<{ id: number }>();
    await saveTextHtml(row!.id, body, render(body), null);
    return row!.id;
}

export async function getText(id: number): Promise<TextRow | null> {
    return env.DB.prepare(
        `UPDATE Texts SET read_at = CURRENT_TIMESTAMP WHERE id = ?
        RETURNING id, title, html, html_key, version, progress_block, progress_offset`,
    )
        .bind(id)
        .first<TextRow>();
}

export async function getTextBody(id: number): Promise<string | null> {
    const row = await env.DB.prepare("SELECT body FROM Texts WHERE id = ?").bind(id).first<{ body: string }>();
    return row?.body ?? null;
}

// Html of the current render version, or null when the text has to be rendered again.
export async function currentTextHtml(text: TextRow): Promise<string | null> {
    return text.version >= RENDER_VERSION ? loadHtml(text) : null;
}

export async function saveTextHtml(id: number, body: string, html: string, previousKey: string | null): Promise<void> {
    const stored = await placeHtml(htmlKey(id), html, body.length);
    await env.DB.prepare("UPDATE Texts SET html = ?, html_key = ?, version = ? WHERE id = ?")
        .bind(stored.html, stored.html_key, RENDER_VERSION, id)
        .run();
    if (previousKey && previousKey !== stored.html_key) await dropHtml(previousKey);
}

export async function listTexts(): Promise<TextListRow[]> {
    const { results } = await env.DB.prepare("SELECT id, title, read_at, progress_block FROM Texts ORDER BY read_at DESC").all<TextListRow>();
    return results;
}

export async function deleteText(id: number): Promise<void> {
    const row = await env.DB.prepare("DELETE FROM Texts WHERE id = ? RETURNING html_key").bind(id).first<{ html_key: string | null }>();
    await dropHtml(row?.html_key);
}
