import { parseHTML } from "linkedom";
import { highlightCode } from "./codeblock";
import { renderDiagrams } from "./mermaid";
import { lazyLoadMedia } from "./images";
import { Marked, type Token } from "marked";

function escapeHtml(text: string) {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function sanitizeLink(token: Token) {
    if ((token.type === "link" || token.type === "image") && !/^(https?:|mailto:|#|\/)/i.test(token.href)) {
        token.href = "";
    }
}

// Raw HTML in the markdown is shown as text, and unsafe link schemes are dropped.
const marked = new Marked({
    renderer: { html: ({ text }) => escapeHtml(text) },
    walkTokens: sanitizeLink,
});

function markdownToHtml(markdown: string): string {
    return marked.parse(markdown, { async: false });
}

// Renders a sent markdown text: markdown -> html, then the same highlighting and
// link redirection that fetched pages get.
export function renderText(markdown: string): string {
    const { document } = parseHTML(`<html><body>${markdownToHtml(markdown)}</body></html>`);
    for (const a of document.querySelectorAll("a")) {
        const href = a.getAttribute("href");
        if (href && /^https?:\/\//i.test(href)) a.setAttribute("href", `/f/${href}`);
    }
    renderDiagrams(document);
    lazyLoadMedia(document);
    highlightCode(document);
    return document.body.innerHTML;
}

// Plain text for the history: no heading marks or inline markdown, 80 characters at most.
export function cleanTitle(raw: string): string {
    const title = raw.replace(/^\s*#{1,6}\s+/, "").replace(/[*_`>[\]]/g, "").trim();
    return title.length > 80 ? `${title.slice(0, 79)}…` : title;
}

// Title given by the sender, else the first markdown heading, else the first non-empty line.
export function textTitle(markdown: string, given?: string | null): string {
    const explicit = given ? cleanTitle(given) : "";
    if (explicit) return explicit;
    const lines = markdown.split("\n").map((l) => l.trim()).filter(Boolean);
    const line = lines.find((l) => /^#{1,6}\s+\S/.test(l)) ?? lines[0] ?? "";
    return cleanTitle(line) || "Untitled";
}
