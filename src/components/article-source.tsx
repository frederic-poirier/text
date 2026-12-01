function displayUrl(url: string) {
    return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}

// About 230 words a minute, counted on the rendered html with the tags stripped.
export function readingMinutes(html: string) {
    const words = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 230));
}

export function ArticleSource(props: { title: string; url: string; minutes: number }) {
    return (
        <header class="article-header">
            <p class="article-source">
                <a href={props.url}>{displayUrl(props.url)}</a>
                <span aria-hidden="true">·</span>
                <span>{props.minutes} min</span>
            </p>
            <h1>{props.title}</h1>
        </header>
    );
}
