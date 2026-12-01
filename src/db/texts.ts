import { env } from "cloudflare:workers";
import { RENDER_VERSION } from "../process";

export type TextRow = {
    id: number;
    created_at: string;
    body: string;
    title: string | null;
    html: string | null;
    read_at: string;
    progress_block: number | null;
    progress_offset: number | null;
    version: number;
};

export type TextListRow = { id: number; title: string | null; read_at: string; progress_block: number | null };

// D1 caps a row at 2 MB: past this, the html is not stored and is rendered on read instead.
const MAX_STORED_HTML = 1_400_000;

export async function createText(body: string, title: string, html: string): Promise<number> {
    const stored = body.length + html.length <= MAX_STORED_HTML ? html : null;
    const row = await env.DB.prepare(
        "INSERT INTO Texts (body, title, html, read_at, version) VALUES (?, ?, ?, CURRENT_TIMESTAMP, ?) RETURNING id",
    )
        .bind(body, title, stored, RENDER_VERSION)
        .first<{ id: number }>();
    return row!.id;
}

export async function getText(id: number): Promise<TextRow | null> {
    return env.DB.prepare("UPDATE Texts SET read_at = CURRENT_TIMESTAMP WHERE id = ? RETURNING *")
        .bind(id)
        .first<TextRow>();
}

export async function updateTextHtml(id: number, body: string, html: string): Promise<void> {
    const stored = body.length + html.length <= MAX_STORED_HTML ? html : null;
    await env.DB.prepare("UPDATE Texts SET html = ?, version = ? WHERE id = ?").bind(stored, RENDER_VERSION, id).run();
}

export async function listTexts(): Promise<TextListRow[]> {
    const { results } = await env.DB.prepare("SELECT id, title, read_at, progress_block FROM Texts ORDER BY read_at DESC").all<TextListRow>();
    return results;
}

export async function deleteText(id: number): Promise<void> {
    await env.DB.prepare("DELETE FROM Texts WHERE id = ?").bind(id).run();
}
