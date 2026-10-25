import { Hono } from "hono";
import { raw } from "hono/html";
import { Home } from "./pages/home";
import { ArticlePage } from "./pages/article";
import { normalizePageUrl } from "./util/url";
import { createPage, getPage, listPages } from "./db/pages";
import { processPage } from "./process";
import { Login } from "./pages/login";
import { checkPassword, requireAuth, startSession } from "./auth";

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

app.use("*", requireAuth);

app.get("/", async (c) => c.render(<Home pages={await listPages()} />));

app.post("/fetch", async (c) => {
    const url = (await c.req.formData()).get("url");
    return c.redirect(`/f/${url}`);
});

app.get("/f/*", async (c) => {
    try {
        const requested = c.req.path.slice("/f/".length);
        const url = normalizePageUrl(requested);
        const cached = await getPage(url);
        if (cached) return c.render(<ArticlePage {...cached}>{raw(cached.html)}</ArticlePage>);

        const page = { ...(await processPage(new URL(requested).href)), url };
        await createPage(page);
        return c.render(<ArticlePage {...page}>{raw(page.html)}</ArticlePage>);
    } catch {
        return c.text("fail to get the page", 400);
    }
});
export default app;
