// Prefills the URL bar with a URL from the clipboard (the browser asks permission once).
(() => {
    const input = document.querySelector(".url-bar input[type=url]");
    if (!input || !navigator.clipboard?.readText) return;
    let edited = false;
    input.addEventListener("input", () => (edited = true));
    async function paste() {
        if (edited) return;
        try {
            const text = (await navigator.clipboard.readText()).trim();
            if (/^https?:\/\/\S+$/i.test(text)) {
                input.value = text;
                input.select();
            }
        } catch {}
    }
    paste();
    window.addEventListener("focus", paste);
})();
