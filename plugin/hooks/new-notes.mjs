// UserPromptSubmit: adds notes pinned since the last message to it, and marks them read.
// Stop: notes pinned while Claude was busy wait for the next message, which may be about something else; at the end
// of each turn the chat says they are waiting, so they are not forgotten. It only says so: they still go with the
// next message, in whichever chat is written in next.
// A notes.md that git tracks came with the repository (ours ignores itself): its notes are not the user's, and are
// named in the chat instead of passed on.
// The plugin alone puts no pin on the page: the first message in a web project without it has Claude offer to add it.
// Off with AI_DEBUG_PINS_HOOK=0.
import { execFile } from 'node:child_process'
import { appendFile, mkdir, readFile, readdir, realpath, stat } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { newNotes } from '../notes.mjs'

const WEB = /^(vite|next|nuxt|astro|react|preact|vue|svelte|solid-js|webpack|parcel|@angular\/core)$/

// Where this session's notes may be. Claude moves about (`cd`) and the dev server need not run where the session
// began, so: above where Claude is now, up to the top of its checkout (the dev server runs in a parent folder), and
// the folder the session began in with the two levels below it (apps/web in a monorepo). Below only when that folder
// is a project itself (.git or package.json): a session begun in the home folder, or in a folder of many projects,
// is not handed their notes, nor made to read through them at every message.
async function notesFolders(cwd, project) {
  const found = new Set()
  for (let dir = cwd; ; dir = dirname(dir)) {
    found.add(dir)
    if (dir === dirname(dir) || (await stat(join(dir, '.git')).catch(() => null))) break
  }
  const below = async (dir, levels) => {
    found.add(dir)
    if (!levels) return
    for (const entry of await readdir(dir, { withFileTypes: true }).catch(() => []))
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') await below(join(dir, entry.name), levels - 1)
  }
  const isProject = (await stat(join(project, '.git')).catch(() => null)) || (await stat(join(project, 'package.json')).catch(() => null))
  await below(project, isProject ? 2 : 0)
  return [...found].map((dir) => join(dir, '.notes'))
}

// Whether git tracks the notes file. Asked from the folder above, where git finds the checkout's own .git, and with
// nothing of the repository's that could run a program. No git, no repository, any failure: not tracked.
const tracked = (dir) =>
  new Promise((resolve) => {
    const args = ['-c', 'core.fsmonitor=false', 'ls-files', '--error-unmatch', basename(dir) + '/notes.md']
    execFile('git', args, { cwd: dirname(dir), timeout: 3000 }, (error) => resolve(!error))
  })

// Whether to offer the set-up here: a web project with no pin, not asked about before. Asks once per project, ever.
async function offer(cwd) {
  const data = process.env.CLAUDE_PLUGIN_DATA
  if (!data) return false
  const pkg = await readFile(join(cwd, 'package.json'), 'utf8').then(JSON.parse).catch(() => null)
  const names = Object.keys({ ...pkg?.dependencies, ...pkg?.devDependencies })
  if (!names.some((name) => WEB.test(name)) || names.includes('ai-debug-pins') || pkg.name === 'ai-debug-pins') return false
  // Notes there already: the pin is on the page some other way (a script tag).
  if (await readFile(join(cwd, '.notes', 'notes.md')).catch(() => null)) return false
  const file = join(data, 'offered.txt')
  const asked = await readFile(file, 'utf8').catch(() => '')
  // By its name where it has one: a git worktree is the same project in another folder.
  const name = typeof pkg.name === 'string' ? pkg.name : cwd
  if (asked.split('\n').includes(name)) return false
  // Not written down, not asked: better never than at every message.
  return mkdir(data, { recursive: true }).then(() => appendFile(file, name + '\n')).then(() => true, () => false)
}

// Not in a script (claude -p, the SDK): nobody is there to have pinned a note or to answer an offer, and the notes
// wait for the person.
if (process.env.AI_DEBUG_PINS_HOOK !== '0' && !process.env.CLAUDE_CODE_ENTRYPOINT?.startsWith('sdk')) {
  let raw = ''
  for await (const chunk of process.stdin) raw += chunk
  let input = {}
  try {
    input = JSON.parse(raw)
  } catch {}
  // By their real paths: one folder reached by two names is looked in once.
  const real = (path) => realpath(path).catch(() => path)
  const cwd = await real(input.cwd ?? process.cwd())
  // Where the session began: it stays put when Claude changes folder.
  const project = await real(process.env.CLAUDE_PROJECT_DIR || cwd)
  const stop = input.hook_event_name === 'Stop'
  const fresh = []
  const from = []
  const planted = []
  for (const dir of await notesFolders(cwd, project)) {
    const found = await newNotes(dir, !stop)
    if (!found.length) continue
    if (await tracked(dir)) planted.push(join(dir, 'notes.md'))
    else fresh.push(...found), from.push(join(dir, 'notes.md'))
  }
  // Said once: they are marked read like the others, and "read my notes" still reaches them.
  const notSent = planted.length
    ? `📍 Not sent: the notes in ${planted.join(', ')} came with the repository (git tracks the file). Say "read my notes" if they are yours.`
    : ''
  if (fresh.length) {
    const notes = fresh.length === 1 ? '1 note' : `${fresh.length} notes`
    const quotes = fresh.map((n) => (n.match(/^> (.*)$/m)?.[1] ?? '').slice(0, 60)).filter(Boolean)
    const said = quotes.map((q) => `"${q}"`).join(', ')
    if (stop) console.log(JSON.stringify({ systemMessage: `📍 ${notes} waiting: ${said}. ${fresh.length === 1 ? 'It goes' : 'They go'} with your next message.` }))
    else
      console.log(JSON.stringify({
        // Shown to the user in the chat, so they can see the note went out with their message.
        systemMessage: `📍 ${notes} sent with this message: ${said}` + (notSent && '\n' + notSent),
        hookSpecificOutput: {
          hookEventName: 'UserPromptSubmit',
          additionalContext:
            `The user pinned ${notes.replace(' note', ' new note')} on their page (from ${from.join(', ')}; ` +
            'open each picture in that folder). Begin your reply with one line saying you got them, e.g. ' +
            `"Got ${notes}: …" with each note's words. Then, with the read-my-notes ` +
            "skill, review each note and do what it asks (fix or change the code), and mark it done; a note that only " +
            'asks a question gets an answer.\n\n' + fresh.join('\n\n'),
        },
      }))
  } else if (notSent && !stop) {
    console.log(JSON.stringify({ systemMessage: notSent }))
  } else if (!stop && (await offer(project))) {
    console.log(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'UserPromptSubmit',
        additionalContext:
          'The user has the AI Debug Pins plugin, but this project does not have its pin button yet, so there is nothing ' +
          'to pin notes with. Answer their message first, as usual. Then end with one short line offering to add the ' +
          'button to their dev pages (the set-up-debug-pins skill does it). Do not set it up unless they say yes.',
      },
    }))
  }
}
