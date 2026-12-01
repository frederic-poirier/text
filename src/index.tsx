import { Hono } from "hono";
import { env } from "cloudflare:workers";
import { raw } from "hono/html";
import { Home, type HomeItem } from "./pages/home";
import { ArticlePage } from "./pages/article";
import { normalizePageUrl } from "./util/url";
import { createPage, deletePage, getPage, listPages, pageHtml, updatePage } from "./db/pages";
import { processPage, RENDER_VERSION } from "./process";
import { Login } from "./pages/login";
import { checkPassword, requireAuth, startSession } from "./auth";
import { createText, currentTextHtml, deleteText, getText, getTextBody, listTexts, saveTextHtml } from "./db/texts";
import { renderText, textTitle } from "./process/text";
import { Layout } from "./components/layout";
import { parseProgress, saveProgress } from "./db/progress";
import { imageUrl, registerImages, storeImage, storeImages } from "./db/images";
import type { ProcessedPage } from "./process";
import type { Context } from "hono";

const app = new Hono();

app.get("/login", (c) => c.render(<Login />));

app.post("/login", async (c) => {
    const password = (await c.req.formData()).get("password");
    if (typeof password !== "string" || !checkPassword(password)) {
        c.status(401);
        return c.render(<Login failed />);
    }
    await startSession(c);
    return c.redirect("/");
});

// Pages are never cached by the browser, back/forward cache included: going back refetches the
// page, which the server answers from its own cache. Each cached copy of a book held tens of MB.
app.use("*", async (c, next) => {
    await next();
    if (c.res.headers.get("Content-Type")?.startsWith("text/html")) c.res.headers.set("Cache-Control", "no-store");
});

app.use("*", requireAuth);

// Font files only reach a logged-in reader; the browser keeps them for a year.
app.get("/fonts/*", async (c) => {
    const asset = await env.ASSETS.fetch(c.req.raw);
    if (!asset.ok) return asset;
    const response = new Response(asset.body, asset);
    response.headers.set("Cache-Control", "private, max-age=31536000, immutable");
    return response;
});

// Image bytes are copied to R2 after the response is sent, so a new page opens as fast as before.
async function keepImages(c: Context, page: ProcessedPage) {
    await registerImages(page.images);
    c.executionCtx.waitUntil(storeImages(page.images));
}

// Stored copy when there is one; until then the origin, while the copy is retried.
app.get("/img/:hash{[0-9a-f]+}", async (c) => {
    const hash = c.req.param("hash");
    const object = await env.IMAGE_STORE.get(hash);
    if (object) {
        return new Response(object.body, {
            headers: {
                "Content-Type": object.httpMetadata?.contentType ?? "application/octet-stream",
                "Cache-Control": "private, max-age=31536000, immutable",
                ETag: object.httpEtag,
            },
        });
    }
    const url = await imageUrl(hash);
    if (!url) return c.notFound();
    c.executionCtx.waitUntil(storeImage({ hash, url }).catch(() => {}));
    return c.redirect(url, 302);
});

app.get("/", async (c) => {
    const [pages, texts] = await Promise.all([listPages(), listTexts()]);
    const items: HomeItem[] = [
        ...pages.map((p) => ({
            kind: "f" as const,
            key: p.url,
            href: `/f/${p.url}`,
            title: p.title,
            read_at: p.read_at,
            reading: p.progress_block !== null,
        })),
        ...texts.map((t) => ({
            kind: "t" as const,
            key: String(t.id),
            href: `/t/${t.id}`,
            title: t.title || `Text ${t.id}`,
            read_at: t.read_at,
            reading: t.progress_block !== null,
        })),
    ].sort((a, b) => b.read_at.localeCompare(a.read_at));
    return c.render(<Home items={items} />);
});

app.post("/delete", async (c) => {
    const form = await c.req.formData();
    const key = form.get("key");
    if (typeof key === "string") {
        if (form.get("kind") === "t") await deleteText(Number(key));
        else if (form.get("kind") === "f") await deletePage(key);
    }
    return c.redirect("/");
});

app.post("/texts", async (c) => {
    const body = await c.req.text();
    if (!body.trim()) return c.text("empty body", 400);
    const id = await createText(body, textTitle(body, c.req.query("title")), renderText);
    return c.json({ id, url: `/t/${id}` });
});

app.get("/t/:id", async (c) => {
    const text = await getText(Number(c.req.param("id")));
    if (!text) return c.notFound();
    let html = await currentTextHtml(text);
    if (!html) {
        const body = (await getTextBody(text.id)) ?? "";
        html = renderText(body);
        await saveTextHtml(text.id, body, html, text.html_key);
    }
    return c.render(
        <Layout
            title={text.title || `Text ${text.id}`}
            progress={{ kind: "t", key: String(text.id), block: text.progress_block, offset: text.progress_offset }}
        >
            {raw(html)}
        </Layout>,
    );
});

// Body is text/plain JSON because sendBeacon can't set a JSON content type.
app.post("/progress", async (c) => {
    let body: { kind?: unknown; key?: unknown; progress?: unknown };
    try {
        body = JSON.parse(await c.req.text());
    } catch {
        return c.text("bad body", 400);
    }
    const progress = parseProgress(body.progress);
    if ((body.kind !== "f" && body.kind !== "t") || typeof body.key !== "string" || progress === undefined) {
        return c.text("bad body", 400);
    }
    return (await saveProgress(body.kind, body.key, progress)) ? c.body(null, 204) : c.notFound();
});

app.get("/f/*", async (c) => {
    try {
        const requested = c.req.path.slice("/f/".length);
        const url = normalizePageUrl(requested);
        const cached = await getPage(url);
        const cachedHtml = cached && (await pageHtml(cached));
        if (cached && cachedHtml && cached.version >= RENDER_VERSION) {
            return c.render(<ArticlePage {...cached} html={cachedHtml}>{raw(cachedHtml)}</ArticlePage>);
        }
        if (cached) {
            // Rendered by an older processing: fetch again, or keep the old render if the page is gone.
            try {
                const fresh = { ...(await processPage(new URL(requested).href)), url };
                await updatePage(fresh, cached.html_key);
                await keepImages(c, fresh);
                return c.render(<ArticlePage {...cached} {...fresh}>{raw(fresh.html)}</ArticlePage>);
            } catch (error) {
                if (!cachedHtml) throw error;
                return c.render(<ArticlePage {...cached} html={cachedHtml}>{raw(cachedHtml)}</ArticlePage>);
            }
        }

        const page = { ...(await processPage(new URL(requested).href)), url };
        await createPage(page);
        await keepImages(c, page);
        return c.render(<ArticlePage {...page}>{raw(page.html)}</ArticlePage>);
    } catch (error) {
        console.error("page failed", c.req.path, error);
        return c.text("fail to get the page", 400);
    }
});
export default app;
