import type { PropsWithChildren } from "hono/jsx";
import { ArticleSource, readingMinutes } from "../components/article-source";
import { Layout } from "../components/layout";

type ArticlePageProps = PropsWithChildren<{
    url: string;
    title: string;
    html: string;
    description: string | null;
    progress_block?: number | null;
    progress_offset?: number | null;
}>;

export function ArticlePage({ url, title, html, progress_block, progress_offset, children }: ArticlePageProps) {
    return (
        <Layout
            title={title}
            progress={{ kind: "f", key: url, block: progress_block ?? null, offset: progress_offset ?? null }}
        >
            <ArticleSource url={url} title={title} minutes={readingMinutes(html)} />
            {children}
        </Layout>
    );
}
