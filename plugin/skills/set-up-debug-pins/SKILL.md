---
name: set-up-debug-pins
description: Add the AI Debug Pins button (the npm package ai-debug-pins) to this project's dev pages. Use when the user says "set up ai-debug-pins", "add the pin button", or accepts the offer to set it up.
---

# Set up AI Debug Pins

This plugin brings pinned notes to Claude. The pin button itself comes from the npm package `ai-debug-pins`, added to each
project, for development only.

1. Read `package.json` and the dev server's config. If the project already has `ai-debug-pins`, say so and go to step 4.
   In a monorepo, work in the app's own folder, and ask which app if it is not clear.
2. Install it as a dev dependency with the project's own package manager (its lockfile says which):
   `npm install --save-dev ai-debug-pins`, `pnpm add -D`, `yarn add -D` or `bun add -d`.
3. Add it to the dev server:
   - **Vite** (React, Vue, Svelte, SvelteKit, React Router...): in `vite.config`, `import debugPins from 'ai-debug-pins'`
     and add `debugPins()` to `plugins` (add the key if there is none). Keep what is there. It runs only on the dev
     server, and saves the notes itself: no other server is needed.
   - **Astro, Nuxt**: the same, under `vite: { plugins: [debugPins()] }` in their own config.
   - **Anything else** (Next.js, Angular, webpack, Rails, plain HTML...): add this to the page's layout, so that it is
     there in development only:
     `<script type="module" src="http://localhost:7777/client.js"></script>`
     In Next.js, in `app/layout.tsx`, inside `<body>`:
     `{process.env.NODE_ENV === 'development' && <script type="module" src="http://localhost:7777/client.js" />}`
     A page with no build step goes live as it is, so there the page checks where it is itself:
     `<script type="module">if (['localhost', '127.0.0.1'].includes(location.hostname)) import('http://localhost:7777/client.js')</script>`
     The page has to come from a local server (`http://localhost:...`): one opened as a file gets no button.
     These also need the notes server running in the project folder, beside the dev server:
     `npx --no-install ai-debug-pins`, or where there is no `package.json` (skip step 2), `npx -y ai-debug-pins@0.7.7`.
     Leave starting it to the user, and say so in step 4.
   The script tag must never reach production. Notes are saved in `.notes/`, which ignores itself in git: leave
   `.gitignore` alone. Change nothing else, and do not commit.
4. Tell the user, in a few short lines:
   - Restart the dev server (and, with the script tag only, run the notes server: give the command).
   - On any page in development, click the pin at the bottom right (or press Alt+Shift+P), click the thing they mean, type
     what they want, press Enter.
   - Then write the next message as usual: the notes go with it by themselves. "Read my notes" picks up any not yet done.
