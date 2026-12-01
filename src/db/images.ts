import { env } from "cloudflare:workers";
import type { PageImage } from "../process/images";
import { USER_AGENT } from "../process";

const MAX_BYTES = 20_000_000;
// About twice the reading column, for sharp images on dense screens.
const MAX_WIDTH = 1600;
const CONCURRENCY = 4;

export async function registerImages(images: PageImage[]): Promise<void> {
    if (images.length === 0) return;
    const insert = env.DB.prepare("INSERT OR IGNORE INTO Images (hash, url) VALUES (?, ?)");
    await env.DB.batch(images.map((image) => insert.bind(image.hash, image.url)));
}

export async function imageUrl(hash: string): Promise<string | null> {
    const row = await env.DB.prepare("SELECT url FROM Images WHERE hash = ?").bind(hash).first<{ url: string }>();
    return row?.url ?? null;
}

function stream(bytes: ArrayBuffer): ReadableStream<Uint8Array> {
    return new Response(bytes).body!;
}

// Raster images are scaled down to the column and stored as WebP; SVG, GIF (often animated) and
// anything the Images binding refuses are stored as they came.
async function shrink(bytes: ArrayBuffer, type: string): Promise<{ body: ArrayBuffer; type: string }> {
    if (type.includes("svg") || type.includes("gif")) return { body: bytes, type };
    try {
        const result = await env.IMAGES.input(stream(bytes))
            .transform({ width: MAX_WIDTH, fit: "scale-down" })
            .output({ format: "image/webp", quality: 82 });
        const body = await result.response().arrayBuffer();
        return body.byteLength < bytes.byteLength ? { body, type: result.contentType() } : { body: bytes, type };
    } catch {
        return { body: bytes, type };
    }
}

// Copies one image to R2 unless it is already there. Failures are left for the next read of
// /img/<hash>, which redirects to the origin meanwhile and tries again.
export async function storeImage({ hash, url }: PageImage): Promise<void> {
    if (await env.IMAGE_STORE.head(hash)) return;
    const response = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "image/avif,image/webp,image/*;q=0.8" } });
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || !type.startsWith("image/")) return;
    if (Number(response.headers.get("content-length") ?? 0) > MAX_BYTES) return;
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength > MAX_BYTES) return;
    const stored = await shrink(bytes, type);
    await env.IMAGE_STORE.put(hash, stored.body, { httpMetadata: { contentType: stored.type } });
}

export async function storeImages(images: PageImage[]): Promise<void> {
    const queue = [...images];
    const worker = async () => {
        for (let image = queue.shift(); image; image = queue.shift()) {
            await storeImage(image).catch((error) => console.error("image store failed", image.url, error));
        }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
}
