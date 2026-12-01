import { parseHTML } from "linkedom";
import { redirectLink } from "./link";
import { highlightCode } from "./codeblock";
import { renderDiagrams } from "./mermaid";
import { localizeImages, type PageImage } from "./images";
import { Defuddle } from "defuddle/node";

// Bump when the processing changes: stored pages and texts below it get rendered again.
export const RENDER_VERSION = 5;

// Some sites (Wikipedia, ...) refuse requests without a User-Agent.
export const USER_AGENT = "Mozilla/5.0 (compatible; TextReader/1.0)";

export type ProcessedPage = {
    url: string;
    title: string;
    html: string;
    description: string | null;
    images: PageImage[];
};

export async function processPage(url: string): Promise<ProcessedPage> {
    const response = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "text/html,*/*;q=0.8" } });
    if (!response.ok) throw new Error("failed to fetch the page");

    const html = await response.text();
    const { document } = parseHTML(html);
    const result = await Defuddle(document, url);
    const { document: cleaned } = parseHTML(`<html><body>${result.content}</body></html>`);

    redirectLink(url, cleaned);
    const images = await localizeImages(cleaned, url);
    renderDiagrams(cleaned);
    highlightCode(cleaned);

    return {
        url,
        title: result.title,
        description: result.description,
        html: cleaned.body.innerHTML,
        images,
    };
}
