// Reading a copied link: copy it, open the home page, follow the suggestion. Pasting anywhere on
// the page also opens it. Where the browser only reads the clipboard on a click (Safari, Firefox,
// mobile), a "Paste a link" button does the same.
(() => {
    const clip = document.querySelector(".clip");
    if (!clip) return;
    const link = clip.querySelector(".clip-link");
    const button = clip.querySelector(".clip-paste");

    const asUrl = (text) => {
        const trimmed = (text ?? "").trim();
        return /^https?:\/\/\S+$/i.test(trimmed) ? trimmed : null;
    };
    const open = (url) => (location.href = `/f/${url}`);
    const display = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

    function show(url) {
        link.href = `/f/${url}`;
        link.textContent = "";
        link.append("Read ", Object.assign(document.createElement("span"), { textContent: display(url) }), " →");
        link.hidden = false;
        button.hidden = true;
        clip.hidden = false;
    }

    function offerButton() {
        if (!link.hidden) return;
        button.hidden = false;
        clip.hidden = false;
    }

    async function suggest() {
        if (!navigator.clipboard?.readText) return offerButton();
        try {
            const url = asUrl(await navigator.clipboard.readText());
            if (url) show(url);
            else if (link.hidden) clip.hidden = true;
        } catch {
            offerButton();
        }
    }

    button.addEventListener("click", async () => {
        try {
            const url = asUrl(await navigator.clipboard.readText());
            if (url) open(url);
            else button.textContent = "No link in the clipboard";
        } catch {
            button.textContent = "Clipboard not available, paste with ⌘V";
        }
    });

    document.addEventListener("paste", (event) => {
        const url = asUrl(event.clipboardData?.getData("text"));
        if (url) {
            event.preventDefault();
            open(url);
        }
    });

    suggest();
    window.addEventListener("focus", suggest);
})();
