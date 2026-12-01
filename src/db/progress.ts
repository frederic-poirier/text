import { env } from "cloudflare:workers";

export type Progress = { block: number; offset: number } | null;

// Reading position: index of the top-level block at the top of the screen, and the fraction of
// that block already scrolled past. Null clears it (back at the top, or finished).
export async function saveProgress(kind: "f" | "t", key: string, progress: Progress): Promise<boolean> {
    const table = kind === "t" ? "Texts" : "Pages";
    const column = kind === "t" ? "id" : "url";
    const result = await env.DB.prepare(
        `UPDATE ${table} SET progress_block = ?, progress_offset = ? WHERE ${column} = ?`,
    )
        .bind(progress?.block ?? null, progress?.offset ?? null, kind === "t" ? Number(key) : key)
        .run();
    return result.meta.changes > 0;
}

export function parseProgress(value: unknown): Progress | undefined {
    if (value === null) return null;
    if (typeof value !== "object") return undefined;
    const { block, offset } = value as Record<string, unknown>;
    if (!Number.isInteger(block) || (block as number) < 0) return undefined;
    if (typeof offset !== "number" || !(offset >= 0 && offset <= 1)) return undefined;
    return { block: block as number, offset };
}
