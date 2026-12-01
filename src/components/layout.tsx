import type { PropsWithChildren } from "hono/jsx";

export type LayoutProgress = { kind: "f" | "t"; key: string; block: number | null; offset: number | null };

export function Layout(props: { title?: string; progress?: LayoutProgress } & PropsWithChildren) {
    const progress = props.progress;
    return (
        <html>
            <head>
                <title>{props.title ?? "Text"}</title>
                <meta charset="utf-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                <meta name="theme-color" content="#fcfaf6" media="(prefers-color-scheme: light)" />
                <meta name="theme-color" content="#181614" media="(prefers-color-scheme: dark)" />
                <link rel="preload" href="/fonts/source-serif-4-latin-opsz-normal.woff2" as="font" type="font/woff2" crossorigin="" />
                <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
                <link rel="stylesheet" href="/styles.css" />
            </head>
            <body>
                <main
                    data-kind={progress?.kind}
                    data-key={progress?.key}
                    data-block={progress?.block ?? undefined}
                    data-offset={progress?.block != null ? (progress.offset ?? 0) : undefined}
                >
                    {props.children}
                </main>
                <script src="/nocache.js" defer />
                {progress && <script src="/progress.js" defer />}
            </body>
        </html>
    );
}
