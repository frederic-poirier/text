import { renderMermaidSVG } from "beautiful-mermaid";

// Colors are the page's CSS variables, so a diagram follows the light and dark schemes like the text.
const THEME = {
    bg: "var(--paper)",
    fg: "var(--ink)",
    line: "var(--faint)",
    accent: "var(--accent)",
    muted: "var(--muted)",
    font: "Neue Montreal",
    transparent: true,
};

function isMermaid(code: Element): boolean {
    const pre = code.parentElement;
    return (
        /(?:^|\s)(?:language-|lang-)?mermaid(?:\s|$)/.test(code.className) ||
        code.getAttribute("data-lang") === "mermaid" ||
        /(?:^|\s)mermaid(?:\s|$)/.test(pre?.className ?? "") ||
        pre?.getAttribute("data-lang") === "mermaid"
    );
}

// Mermaid blocks become inline SVG figures. A diagram type the renderer does not support, or a
// syntax error, leaves the block as code so the source still reads.
export function renderDiagrams(doc: Document) {
    for (const code of doc.querySelectorAll("pre > code")) {
        if (!isMermaid(code)) continue;
        const source = code.textContent?.trim();
        if (!source) continue;
        let svg: string;
        try {
            svg = renderMermaidSVG(source, THEME);
        } catch {
            continue;
        }
        // The renderer pulls its fonts from Google; the page already has them.
        svg = svg.replace(/@import url\([^)]*\);?/g, "");
        const figure = doc.createElement("figure");
        figure.className = "diagram";
        figure.innerHTML = svg;
        code.parentElement!.replaceWith(figure);
    }
}
