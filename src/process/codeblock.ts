import hljs from "highlight.js/lib/core";
import hljsBash from "highlight.js/lib/languages/bash";
import hljsC from "highlight.js/lib/languages/c";
import hljsCpp from "highlight.js/lib/languages/cpp";
import hljsCss from "highlight.js/lib/languages/css";
import hljsGo from "highlight.js/lib/languages/go";
import hljsJava from "highlight.js/lib/languages/java";
import hljsJavascript from "highlight.js/lib/languages/javascript";
import hljsJson from "highlight.js/lib/languages/json";
import hljsPython from "highlight.js/lib/languages/python";
import hljsRust from "highlight.js/lib/languages/rust";
import hljsSql from "highlight.js/lib/languages/sql";
import hljsTypescript from "highlight.js/lib/languages/typescript";
import hljsXml from "highlight.js/lib/languages/xml";
import hljsYaml from "highlight.js/lib/languages/yaml";
import { createCssVariablesTheme, createHighlighterCoreSync } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import bash from "@shikijs/langs/bash";
import c from "@shikijs/langs/c";
import cpp from "@shikijs/langs/cpp";
import css from "@shikijs/langs/css";
import diff from "@shikijs/langs/diff";
import docker from "@shikijs/langs/docker";
import go from "@shikijs/langs/go";
import html from "@shikijs/langs/html";
import ini from "@shikijs/langs/ini";
import java from "@shikijs/langs/java";
import javascript from "@shikijs/langs/javascript";
import json from "@shikijs/langs/json";
import jsx from "@shikijs/langs/jsx";
import markdown from "@shikijs/langs/markdown";
import python from "@shikijs/langs/python";
import rust from "@shikijs/langs/rust";
import sql from "@shikijs/langs/sql";
import toml from "@shikijs/langs/toml";
import tsx from "@shikijs/langs/tsx";
import typescript from "@shikijs/langs/typescript";
import xml from "@shikijs/langs/xml";
import yaml from "@shikijs/langs/yaml";

// TextMate grammars (the ones VS Code uses) tokenize far more than highlight.js: identifiers,
// properties, calls and punctuation all get a color. The JS regex engine avoids loading WASM.
// Token colors come from the page palette (styles.css), not from a VS Code theme, so code
// matches the paper and terracotta tones in both schemes.
const theme = createCssVariablesTheme({ name: "page", fontStyle: true });
// Operators read as punctuation: in the keyword color they made the code a wall of terracotta.
theme.tokenColors!.push({ scope: ["keyword.operator", "storage.type.function.arrow"], settings: { foreground: "var(--shiki-token-punctuation)" } });

// Built on first use rather than at import: Workers cap the startup time of the script.
let instance: ReturnType<typeof createHighlighterCoreSync> | undefined;
function highlighter() {
    instance ??= createHighlighterCoreSync({
        engine: createJavaScriptRegexEngine(),
        themes: [theme],
        langs: [bash, c, cpp, css, diff, docker, go, html, ini, java, javascript, json, jsx, markdown, python, rust, sql, toml, tsx, typescript, xml, yaml],
    });
    return instance;
}

// highlight.js only guesses the language of unlabeled blocks (many sites, go.dev included, don't
// label them); Shiki does the coloring. The guess is kept only past a relevance threshold.
const guessable = { bash: hljsBash, c: hljsC, cpp: hljsCpp, css: hljsCss, go: hljsGo, java: hljsJava, javascript: hljsJavascript, json: hljsJson, python: hljsPython, rust: hljsRust, sql: hljsSql, typescript: hljsTypescript, xml: hljsXml, yaml: hljsYaml };
for (const [name, grammar] of Object.entries(guessable)) hljs.registerLanguage(name, grammar);
const MIN_RELEVANCE = 5;

function guess(text: string): string | null {
    const result = hljs.highlightAuto(text);
    return result.language && result.relevance >= MIN_RELEVANCE ? result.language : null;
}

const ALIASES: Record<string, string> = { shell: "bash", console: "bash", dockerfile: "docker", golang: "go", rs: "rust", conf: "ini" };

// The language a block declares, normalized, whether or not Shiki knows it.
function declaredLanguage(code: Element): string | null {
    const raw =
        code.getAttribute("data-lang") ??
        code.parentElement?.getAttribute("data-lang") ??
        code.className.match(/(?:language|lang)-(\S+)/)?.[1] ??
        code.parentElement?.className.match(/(?:language|lang)-(\S+)/)?.[1];
    if (!raw) return null;
    return ALIASES[raw.toLowerCase()] ?? raw.toLowerCase();
}

function loaded(name: string | null): string | null {
    return name && highlighter().getLoadedLanguages().includes(name) ? name : null;
}

// Unlabeled blocks are guessed one by one, then a page-wide vote: when most confident guesses
// agree (a Go tutorial), that language goes to every unlabeled block, short ones included,
// which fixes the odd snippet mistaken for css or rust. A block labeled with a language Shiki
// lacks (mermaid, text, ...) stays plain.
function languages(codes: Element[]): (string | null)[] {
    const declared = codes.map(declaredLanguage);
    const guessed = codes.map((code, i) => (declared[i] ? null : loaded(guess(code.textContent ?? ""))));
    const counts = new Map<string, number>();
    for (const lang of guessed) if (lang) counts.set(lang, (counts.get(lang) ?? 0) + 1);
    const total = [...counts.values()].reduce((a, b) => a + b, 0);
    const [top, topCount] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
    const dominant = total >= 3 && topCount / total >= 0.7 ? top : null;
    return codes.map((_, i) => (declared[i] ? loaded(declared[i]) : (dominant ?? guessed[i])));
}

// Short class per token kind, colored in styles.css (.shiki .k, ...). Inline styles cost about
// 40 bytes a token, which on a programming book was most of the page.
const CLASSES: Record<string, string> = {
    keyword: "k",
    string: "s",
    "string-expression": "s",
    function: "f",
    constant: "c",
    parameter: "p",
    comment: "m",
    punctuation: "o",
    link: "l",
};

function escapeHtml(text: string) {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function tokensToHtml(lines: { content: string; color?: string; fontStyle?: number }[][]): string {
    return lines
        .map((line) => {
            let html = "";
            let open: string | null = null;
            for (const token of line) {
                const kind = token.color?.match(/--shiki-token-([a-z-]+)/)?.[1];
                let cls = kind ? (CLASSES[kind] ?? null) : null;
                if (token.fontStyle && token.fontStyle & 1) cls = cls ? `${cls} i` : "i";
                if (cls !== open) {
                    if (open) html += "</span>";
                    if (cls) html += `<span class="${cls}">`;
                    open = cls;
                }
                html += escapeHtml(token.content);
            }
            return open ? `${html}</span>` : html;
        })
        .join("\n");
}

export function highlightCode(doc: Document) {
    const codes = Array.from(doc.querySelectorAll("pre > code")).filter((code) => code.textContent);
    const langs = languages(codes);
    codes.forEach((code, i) => {
        const lang = langs[i];
        if (!lang) return;
        const tokens = highlighter().codeToTokensBase(code.textContent!.replace(/\n$/, ""), { lang, theme: "page" });
        code.innerHTML = tokensToHtml(tokens);
        code.setAttribute("data-lang", lang);
        code.parentElement!.classList.add("shiki");
    });
}
