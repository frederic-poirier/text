import { Layout } from "../components/layout";
import { ArrowButton } from "../components/arrow-button";
import type { PageListRow } from "../db/pages";

type HomeProps = {
    pages: PageListRow[];
};

export function Home({ pages }: HomeProps) {
    return (
        <Layout>
            <form class="url-bar" action="/fetch" method="post">
                <input
                    type="url"
                    name="url"
                    placeholder="Paste a URL to read"
                    aria-label="URL"
                    required
                    autofocus
                />
                <ArrowButton label="Read" />
            </form>
            {pages.length > 0 ? (
                <ul class="page-list">
                    {pages.map((page) => (
                        <li>
                            <a href={`/f/${page.url}`}>{page.title}</a>
                        </li>
                    ))}
                </ul>
            ) : (
                <p class="page-list-empty">Pages you read will show up here.</p>
            )}
        </Layout>
    );
}
