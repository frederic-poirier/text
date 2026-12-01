export type PageImage = { hash: string; url: string };

export async function hashUrl(url: string): Promise<string> {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(url));
    return [...new Uint8Array(digest).slice(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// The biggest candidate of a srcset ("a.jpg 640w, b.jpg 1280w"): it is resized to the column anyway.
function largestCandidate(srcset: string): string | null {
    let best: { url: string; size: number } | null = null;
    for (const part of srcset.split(/,\s+/)) {
        const [url, descriptor = "1x"] = part.trim().split(/\s+/);
        const size = parseFloat(descriptor) || 1;
        if (url && (!best || size > best.size)) best = { url, size };
    }
    return best?.url ?? null;
}

function sourceOf(img: Element): string | null {
    const srcset = img.getAttribute("srcset") ?? img.getAttribute("data-srcset");
    const src = img.getAttribute("src");
    // Lazy loaders put a placeholder in src and the real image in data-src.
    const real = img.getAttribute("data-src") ?? (src && !src.startsWith("data:") ? src : null);
    return (srcset && largestCandidate(srcset)) ?? real;
}

// Points every image at /img/<hash> so the page no longer depends on the origin: the bytes are
// copied to R2 after the response (see db/images.ts). Returns the images to copy.
// Images and embeds load as they come near the screen; a book can hold hundreds of figures.
export function lazyLoadMedia(doc: Document) {
    for (const el of doc.querySelectorAll("img, iframe")) {
        el.setAttribute("loading", "lazy");
        if (el.tagName === "IMG") el.setAttribute("decoding", "async");
    }
}

export async function localizeImages(doc: Document, baseUrl: string): Promise<PageImage[]> {
    for (const source of doc.querySelectorAll("picture > source")) source.remove();
    const images = new Map<string, PageImage>();
    for (const img of doc.querySelectorAll("img")) {
        const raw = sourceOf(img);
        let url: string;
        try {
            url = raw ? new URL(raw, baseUrl).href : "";
        } catch {
            url = "";
        }
        if (!/^https?:/.test(url)) {
            if (!img.getAttribute("src")?.startsWith("data:")) img.remove();
            continue;
        }
        const hash = await hashUrl(url);
        images.set(hash, { hash, url });
        img.setAttribute("src", `/img/${hash}`);
        // width and height stay: they reserve the space, so the saved reading position holds.
        for (const attr of ["srcset", "sizes", "data-src", "data-srcset"]) img.removeAttribute(attr);
    }
    lazyLoadMedia(doc);
    return [...images.values()];
}
