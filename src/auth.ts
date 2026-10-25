import { env } from "cloudflare:workers";
import type { Context, MiddlewareHandler } from "hono";
import { getCookie, setCookie } from "hono/cookie";

const COOKIE = "session";
const encoder = new TextEncoder();

async function sessionToken(): Promise<string> {
    const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(env.PASSWORD),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
    );
    const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(COOKIE));
    return [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
    const left = encoder.encode(a);
    const right = encoder.encode(b);
    return left.byteLength === right.byteLength && crypto.subtle.timingSafeEqual(left, right);
}

export function checkPassword(input: string): boolean {
    return Boolean(env.PASSWORD) && safeEqual(input, env.PASSWORD);
}

export async function startSession(c: Context) {
    setCookie(c, COOKIE, await sessionToken(), {
        httpOnly: true,
        secure: true,
        sameSite: "Lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 400,
    });
}

export const requireAuth: MiddlewareHandler = async (c, next) => {
    const token = getCookie(c, COOKIE);
    if (env.PASSWORD && token && safeEqual(token, await sessionToken())) return next();
    return c.req.method === "GET" ? c.redirect("/login") : c.text("unauthorized", 401);
};
