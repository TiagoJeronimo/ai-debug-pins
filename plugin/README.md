# AI Debug Pins

Click a spot on your dev page, type a line, press Enter. Claude gets a picture of the page with a ring where you
clicked, your words, and where they point in the code. No more screenshot, paste, explain.

![Click the pin, click the thing you mean, type a note: Claude gets the picture with a ring and your words](https://raw.githubusercontent.com/TiagoJeronimo/ai-debug-pins/main/docs/demo.gif)

It has two parts: this plugin, which brings your notes to Claude Code, and the pin button on your page, a small npm
package you add to your project, for development only.

## Set up the button

The first time you write to Claude Code in a web project without it, Claude offers to add the button: say yes. Or ask for
it at any time:

> Set up ai-debug-pins

By hand, with Vite (React, Vue, SvelteKit, Astro, Nuxt...): `npm install --save-dev ai-debug-pins`, then

```js
// vite.config.js
import debugPins from 'ai-debug-pins'

export default { plugins: [debugPins()] }
```

Anything else (Next.js, Rails, plain HTML...) takes a one-line script tag:
[how](https://github.com/TiagoJeronimo/ai-debug-pins#set-it-up-by-hand). Needs Node 20.6 or newer.

## Use

Click the pin at the bottom right of your page (or Alt+Shift+P), click what you mean, type, press Enter. Drag for an
area, hold Shift for several things. Then write to Claude Code as usual:

- **"Fix these"**, or anything else: new notes go along with your next message by themselves.
- **"Read my notes"**: every note not yet done.
- **"Clear my notes"**: deletes the done ones and their pictures.

## What it runs, and what it reads

- **When you send a message**, a hook looks for `.notes/notes.md` in your project: where Claude is and the folders
  above it, and the folder the session began in with, if it is a project (it has a `.git` or a `package.json`), the two levels
  below it. New notes are added to the message,
  with a line asking Claude to act on them, and marked read. You see "📍 2 notes sent with this message". It asks git
  whether it tracks the file: one that came with a repository is not passed on, and the chat says so.
- **Once per web project without the button**, the hook reads `package.json` and asks Claude to offer the set-up. It
  keeps a list of the folders it has asked about, in the plugin's own data folder, so as not to ask again.
- **When Claude finishes a turn**, the same hook says if notes are waiting.
- **Three skills**: `set-up-debug-pins`, which adds the npm package to your project and its dev server's config;
  `read-my-notes`; and `clear-my-notes`, which runs a script that deletes done notes from `.notes/`.

The hook and the script change nothing else. They make no network requests and collect nothing: the
notes and pictures are files in your project, which git ignores, until you delete them. As with anything in your
conversation, notes that go to Claude are handled by your Claude account's own terms.

To stop the hook, set `AI_DEBUG_PINS_HOOK=0`; "read my notes" still works.

## If something is off

- **No pin on the page:** restart the dev server. It shows only in development.
- **Pinned, but Claude says nothing of it:** start a new Claude Code session in the project (hooks load when a session
  starts), or say "read my notes".
- **Anything else:** [open an issue](https://github.com/TiagoJeronimo/ai-debug-pins/issues).

MIT licence. Source, tests and the full story: [github.com/TiagoJeronimo/ai-debug-pins](https://github.com/TiagoJeronimo/ai-debug-pins).
