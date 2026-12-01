import { Layout } from "../components/layout";

export type HomeItem = {
    kind: "f" | "t";
    key: string;
    href: string;
    title: string;
    read_at: string;
    reading: boolean;
};

// read_at is UTC, "YYYY-MM-DD HH:MM:SS".
function ago(readAt: string) {
    const days = Math.floor((Date.now() - Date.parse(`${readAt.replace(" ", "T")}Z`)) / 86_400_000);
    if (days < 1) return "today";
    if (days === 1) return "yesterday";
    if (days < 30) return `${days}d ago`;
    return readAt.slice(0, 10);
}

const CONTINUE_LIMIT = 4;

function List({ title, items }: { title?: string; items: HomeItem[] }) {
    if (items.length === 0) return null;
    return (
        <section class="page-list">
            {title && <h2>{title}</h2>}
            <ul>
                {items.map((item) => (
                    <li>
                        <a href={item.href}>
                            <span class="item-title">{item.title}</span>
                            <span class="item-meta">{ago(item.read_at)}</span>
                        </a>
                        <form action="/delete" method="post">
                            <input type="hidden" name="kind" value={item.kind} />
                            <input type="hidden" name="key" value={item.key} />
                            <button aria-label={`Remove ${item.title}`} title="Remove">
                                ×
                            </button>
                        </form>
                    </li>
                ))}
            </ul>
        </section>
    );
}

// Items are sorted by last opened. Only the few latest unfinished ones get pinned on top,
// the rest stays in the history.
export function Home({ items }: { items: HomeItem[] }) {
    const resume = items.filter((item) => item.reading).slice(0, CONTINUE_LIMIT);
    const history = items.filter((item) => !resume.includes(item));
    return (
        <Layout>
            {/* Filled by paste.js: the link in the clipboard, or a button to read it. */}
            <div class="clip" hidden>
                <a class="clip-link" hidden></a>
                <button type="button" class="clip-paste" hidden>
                    Paste a link
                </button>
            </div>
            {items.length === 0 && <p class="page-list-empty">Copy a link, then come back here to read it.</p>}
            <List title="Continue reading" items={resume} />
            <List title={resume.length ? "History" : undefined} items={history} />
            <script src="/paste.js" defer />
        </Layout>
    );
}
