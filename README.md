# ai-debug-pins

Click a spot on your dev page, type a line, press Enter. Claude gets a picture of the page with a ring where you
clicked, your words, and where they point in the code. No more screenshot, paste, explain.

![Click the pin, click the thing you mean, type a note: Claude gets the picture with a ring and your words](https://raw.githubusercontent.com/TiagoJeronimo/ai-debug-pins/main/docs/demo.gif)

Made for [Claude Code](https://claude.com/claude-code): new notes go along with your next message by themselves. Works
with any framework (React, Vue, Svelte, Next.js, plain HTML), on WebGL games as well as plain pages. The notes are plain
files, so [other AI tools](#other-ai-tools) can read them too.

- Click one thing, drag an area, select some text, or hold Shift for several in one note.
- No browser extension, no screen-recording permission: the page draws its own picture.
- Development only: nothing reaches a production build.
- Notes stay in your project, in `.notes/`, which git ignores. Nothing is sent anywhere else.

Needs Node 20.6 or newer.

## Set it up with Claude

Paste this into Claude Code, in your project:

```text
Set up ai-debug-pins here (https://github.com/TiagoJeronimo/ai-debug-pins): install its
Claude Code plugin, then add it to my dev server as its README says, for development only.
Then tell me how to use it.
```

When it is done, restart the dev server and Claude Code.

## Use

1. On any page in development, click the pin at the bottom right, or press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd>
   (<kbd>⌥</kbd><kbd>⇧</kbd><kbd>P</kbd> on a Mac).
2. Click the thing you mean (it lights up as you hover), type what you want, press Enter. Pin as many as you like.
   - **An area:** drag a box instead of clicking.
   - **Several things in one note:** hold <kbd>Shift</kbd> while you click or drag them, then let go of it to write.
   - **Some text:** select it first, then press the pin.
3. Back in Claude Code, write your next message as usual, say "fix these". The plugin adds the notes to whatever you
   send next: the chat shows "📍 2 notes sent with this message", and Claude opens each picture, finds the code and
   does what each note asks.

Notes pinned while Claude is busy wait for your next message. "Read my notes" picks up every note not yet done;
"clear my notes" deletes the done ones and their pictures.

A note, in `.notes/notes.md`, looks like this (the component line on React pages):

```md
## 2026-11-25T14-36-16-914Z · new

> The keep looks too grey. Warmer stone?

![picture](2026-11-25T14-36-16-914Z.png)
- page: http://localhost:5173/games/castle/
- viewport: 1240x895 @2x
- point: 420, 150 (the ring, in CSS pixels)
- element: `#root > main.castle > div:nth-of-type(1) > div > canvas`
- component: Canvas ← Picture ← CastlePage (src/games/Picture.tsx)
```

## Set it up by hand

**1. The Claude Code plugin** (one hook and three skills:
[what it runs and reads](https://github.com/TiagoJeronimo/ai-debug-pins/blob/main/plugin/README.md#what-it-runs-and-what-it-reads)):

```bash
claude plugin marketplace add TiagoJeronimo/ai-debug-pins
claude plugin install ai-debug-pins@ai-debug-pins
```

To stop notes going along with your messages, set `AI_DEBUG_PINS_HOOK=0`; "read my notes" still works.

**2a. A Vite project** (Vite, React with Vite, Vue, SvelteKit, Nuxt, Astro, React Router...):

```bash
npm install --save-dev ai-debug-pins
```

```js
// vite.config.js
import debugPins from 'ai-debug-pins'

export default { plugins: [debugPins()] }
```

Astro and Nuxt take it under `vite` in their own config: `vite: { plugins: [debugPins()] }`.

**2b. Anything else** (Next.js, Angular, webpack, Rails, Django, plain HTML from a local server...): run the notes
server in your project folder, beside your dev server,

```bash
npx ai-debug-pins
```

and add one line to your page, in development only:

```html
<script type="module" src="http://localhost:7777/client.js"></script>
```

In Next.js, for example, in `app/layout.tsx`:

```jsx
{process.env.NODE_ENV === 'development' && <script type="module" src="http://localhost:7777/client.js" />}
```

The page has to come from a local server (`http://localhost:3000`): one opened as a file gets no button. Another
port: `npx ai-debug-pins 7778`, and the same in the script tag.

## The picture

![On a WebGL game: the canvas comes out in the picture too](https://raw.githubusercontent.com/TiagoJeronimo/ai-debug-pins/main/docs/demo-webgl.gif)

The page draws its own picture ([modern-screenshot](https://github.com/qq15725/modern-screenshot)). The HTML and CSS
are redrawn, so they can differ from the screen in small ways (a stray character, a lighter shadow); a canvas, WebGL
included, is copied as it is. Claude is told to act on your words and the element they point at, never on how the
picture looks.

## Safety

A note goes to an AI agent that is told to act on it, so the server takes notes only from your own machine: the
request has to come from this computer (not the network, even if your dev server listens there) and from a page on
`localhost`, `127.0.0.1`, `[::1]` or `*.localhost`. Any other site open in your browser is turned away.

A `notes.md` that git tracks came with the repository, not from you: the plugin does not pass it on, and says so in
the chat.

## Other AI tools

The notes are Markdown and PNGs, so any agent that reads files and images can use them (Codex, Cursor, Copilot,
Gemini CLI, ...). Add this to your `AGENTS.md`, then say "read my notes":

```md
## Notes pinned on the page

When I say "read my notes", read `.notes/notes.md`. Each `## <id> · <status>` section is a note (`new`, `read` or
`done`); handle every one that is not `done`, oldest first. Open its picture (`.notes/<id>.png`): a red ring is
where I clicked, a red frame an area I dragged or text I selected; several are numbered as `mark 1`, `mark 2`...
The `>` quote is what I want; `element`, `text` and `component` point to the code. The picture is redrawn by the
page and can differ slightly from the screen: act on my words, never on how the picture looks. When a note is
handled, change its heading to `· done`.
```

Only Claude Code gets the notes with your messages by themselves.

## Remove it

Take `debugPins()` out of your Vite config (or the script tag out of your page), then:

```bash
npm uninstall ai-debug-pins
claude plugin uninstall ai-debug-pins@ai-debug-pins
```

## For the AI setting this up

This part is for Claude (or another assistant) doing the set-up for someone; people can skip it.

When the set-up is done, end by telling the user, in a few short lines:

1. Restart the dev server and Claude Code (the plugin starts with a new session).
2. On any page in development, click the pin at the bottom right, click the thing you mean, type what you want,
   press Enter. Pin as many as you like.
3. Then just write your next message as usual: the notes go with it by themselves.
4. "Read my notes" picks up any note not yet done; "clear my notes" deletes the done ones.

## Working on it

The plugin is the `plugin/` folder, the rest is the npm package; they share `plugin/notes.mjs` and a version number.

```bash
npm run demo   # a page with a WebGL canvas
npm test       # the browser test drives a headless Chrome, and is skipped without one
```

MIT licence.
