# Writing a text

A text is something a person sits down to read, start to finish, on a page built for reading. Write it like a good blog post or a letter to a smart colleague, not like a slide deck or a chat reply.

## The title

The title only shows in the reading history and the browser tab. The page itself shows the text as written, so the text still needs its own heading if it should have one.

Pass the title as the second argument: `pnpm send text.md "Cache the render"`. Without it, the title is the first heading of the text, or else its first line, with the `#` and other markdown marks removed. Keep it short and specific, under 80 characters.

## Lead with the point

The first paragraph says what the text is about and why it matters. If the reader stopped there, they should still walk away with the main idea. Background, caveats and history come after, for the readers who want them.

Bad:

> In this text, we'll explore some thoughts about caching, looking at several angles and considerations.

Good:

> Cache the rendered page, not the raw HTML. The render is the slow part, and the raw HTML is never shown twice.

## Write prose, not listicles

Paragraphs carry reasoning: _because_, _so_, _but_, _which means_. A bullet list strips those words out and leaves the reader to rebuild the argument. Default to paragraphs.

Lists are fine when the content really is a list: steps to follow in order, a handful of options to compare, ingredients. If every item needs a sentence of explanation, it was a paragraph all along.

Never write a text that is only headings and bullets. That is an outline, not a text.

## One idea per paragraph

Each paragraph makes one move, and its first sentence tells the reader what that move is. Keep paragraphs short: two to five sentences. A wall of text is as hard to read as a pile of bullets.

## Be concrete

Prefer an example over a principle, a number over an adjective, a name over a category. "The page took 4 seconds to load" beats "performance was suboptimal". When you explain an idea, show it on a real case right away.

## Cut the filler

Delete anything the reader would skip:

- Openers that announce instead of say: "Let's dive in", "In today's world", "It's worth noting that".
- Closers that repeat the text: "In conclusion", "Overall", a summary of what was just said.
- Hedges stacked on hedges: "it might potentially be somewhat useful".
- Inflated words: "leverage", "robust", "seamless", "delve", "crucial".

If a sentence still works with a phrase removed, remove it.

## Sound like a person

Use plain words and the active voice. Have an opinion and say it; the reader came for a point of view, not a survey. Vary sentence length. Contractions are fine. Emoji are not.

## Structure

- Start with a `#` title that says what the text is about, not a teaser.
- Use `##` headings only when the text is long enough that a reader would want to jump around. Most short texts need none.
- Use **bold** rarely, for the one phrase a skimming reader must not miss.
- Put code, commands and file names in backticks; longer code in fenced blocks with a language.
- Links go inline on the words they explain, not as "click here".

## Before you send

Read it top to bottom as the reader would. Check that the first paragraph states the point, that most of it is paragraphs rather than bullets, that every paragraph earns its place, and that nothing sounds like a template.
