import { createReadStream, openSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";

const BASE = process.env.TEXT_URL ?? "https://text.frederic.sh";
const SESSION_FILE = join(homedir(), ".config", "text", "session");
const GUIDE_FILE = join(import.meta.dirname, "WRITING.md");

const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { yes: { type: "boolean", short: "y" } },
});
if (positionals.length > 2) {
    console.error('usage: send [file] ["title"] [--yes]   (reads stdin when the file is missing or "-")');
    process.exit(1);
}

const [file, title] = positionals;
const body = file && file !== "-" ? await readFile(file, "utf8") : await readStdin();
if (!body.trim()) {
    console.error("nothing to send");
    process.exit(1);
}

async function readStdin(): Promise<string> {
    if (process.stdin.isTTY) console.error("Type the text to send (markdown), then press Ctrl-D on an empty line:");
    const chunks: Buffer[] = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    return Buffer.concat(chunks).toString("utf8");
}

// stdin is already consumed by the text, so prompts read the terminal directly.
// Returns null when there is no terminal, as when an agent runs the script.
async function ask(question: string): Promise<string | null> {
    let fd: number;
    try {
        fd = openSync("/dev/tty", "r");
    } catch {
        return null;
    }
    const input = createReadStream("", { fd });
    const rl = createInterface({ input, output: process.stderr });
    const answer = await rl.question(question);
    rl.close();
    input.destroy();
    return answer;
}

async function confirmGuide() {
    if (values.yes) return;
    const answer = await ask(`Does the text follow the writing guide (${GUIDE_FILE})? [y/N] `);
    if (answer === null) {
        console.error(await readFile(GUIDE_FILE, "utf8"));
        console.error(
            "Not sent. Check the text against the writing guide above, rewrite it if needed, then run again with --yes to confirm it follows the guide.",
        );
        process.exit(1);
    }
    if (!/^y(es)?$/i.test(answer.trim())) {
        console.error("Not sent.");
        process.exit(1);
    }
}

async function askPassword(): Promise<string> {
    if (process.env.TEXT_PASSWORD) return process.env.TEXT_PASSWORD;
    const password = await ask("Login required. Site password: ");
    if (password === null) throw new Error("login required: set TEXT_PASSWORD or run send once in a terminal");
    return password;
}

async function login(): Promise<string> {
    const res = await fetch(`${BASE}/login`, {
        method: "POST",
        body: new URLSearchParams({ password: await askPassword() }),
        redirect: "manual",
    });
    const cookie = res.headers.getSetCookie().find((c) => c.startsWith("session="))?.split(";")[0];
    if (!cookie) throw new Error(`login failed (${res.status})`);
    await mkdir(dirname(SESSION_FILE), { recursive: true });
    await writeFile(SESSION_FILE, cookie, { mode: 0o600 });
    return cookie;
}

function send(cookie: string) {
    return fetch(`${BASE}/texts${title ? `?title=${encodeURIComponent(title)}` : ""}`, {
        method: "POST",
        headers: { Cookie: cookie, "Content-Type": "text/plain; charset=utf-8" },
        body,
    });
}

await confirmGuide();

try {
    let cookie = await readFile(SESSION_FILE, "utf8").catch(() => login());
    let res = await send(cookie);
    if (res.status === 401) {
        await rm(SESSION_FILE, { force: true });
        cookie = await login();
        res = await send(cookie);
    }
    if (!res.ok) throw new Error(`send failed (${res.status}): ${await res.text()}`);
    const { url } = (await res.json()) as { url: string };
    console.log(new URL(url, BASE).href);
} catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
}
