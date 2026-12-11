// UserPromptSubmit: adds notes pinned since the last message to it, and marks them read.
// Stop: notes pinned while Claude was busy wait for the next message, which may be about something else; at the end
// of each turn the chat says they are waiting, so they are not forgotten. It only says so: they still go with the
// next message, in whichever chat is written in next.
// The plugin alone puts no pin on the page: the first message in a web project without it has Claude offer to add it.
// Off with AI_DEBUG_PINS_HOOK=0.
import { appendFile, mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { newNotes } from '../notes.mjs'

const WEB = /^(vite|next|nuxt|astro|react|preact|vue|svelte|solid-js|webpack|parcel|@angular\/core)$/

// Whether to offer the set-up here: a web project with no pin, not asked about before. Asks once per project, ever.
async function offer(cwd) {
  const data = process.env.CLAUDE_PLUGIN_DATA
  // Nobody is there to answer in a script (claude -p).
  if (!data || process.env.CLAUDE_CODE_ENTRYPOINT?.startsWith('sdk')) return false
  const pkg = await readFile(join(cwd, 'package.json'), 'utf8').then(JSON.parse).catch(() => null)
  const names = Object.keys({ ...pkg?.dependencies, ...pkg?.devDependencies })
  if (!names.some((name) => WEB.test(name)) || names.includes('ai-debug-pins') || pkg.name === 'ai-debug-pins') return false
  // Notes there already: the pin is on the page some other way (a script tag).
  if (await readFile(join(cwd, '.notes', 'notes.md')).catch(() => null)) return false
  const file = join(data, 'offered.txt')
  const asked = await readFile(file, 'utf8').catch(() => '')
  if (asked.split('\n').includes(cwd)) return false
  // Not written down, not asked: better never than at every message.
  return mkdir(data, { recursive: true }).then(() => appendFile(file, cwd + '\n')).then(() => true, () => false)
}

if (process.env.AI_DEBUG_PINS_HOOK !== '0') {
  let raw = ''
  for await (const chunk of process.stdin) raw += chunk
  let input = {}
  try {
    input = JSON.parse(raw)
  } catch {}
  const cwd = input.cwd ?? process.cwd()
  const dir = join(cwd, '.notes')
  const stop = input.hook_event_name === 'Stop'
  const fresh = await newNotes(dir, !stop)
  if (fresh.length) {
    const notes = fresh.length === 1 ? '1 note' : `${fresh.length} notes`
    const quotes = fresh.map((n) => (n.match(/^> (.*)$/m)?.[1] ?? '').slice(0, 60)).filter(Boolean)
    const said = quotes.map((q) => `"${q}"`).join(', ')
    if (stop) console.log(JSON.stringify({ systemMessage: `📍 ${notes} waiting: ${said}. ${fresh.length === 1 ? 'It goes' : 'They go'} with your next message.` }))
    else
      console.log(JSON.stringify({
        // Shown to the user in the chat, so they can see the note went out with their message.
        systemMessage: `📍 ${notes} sent with this message: ${said}`,
        hookSpecificOutput: {
          hookEventName: 'UserPromptSubmit',
          additionalContext:
            `The user pinned ${notes.replace(' note', ' new note')} on their page (from ${dir}/notes.md; ` +
            'open each picture in that folder). Begin your reply with one line saying you got them, e.g. ' +
            `"Got ${notes}: …" with each note's words. Then, with the read-my-notes ` +
            "skill, review each note and do what it asks (fix or change the code), and mark it done; a note that only " +
            'asks a question gets an answer.\n\n' + fresh.join('\n\n'),
        },
      }))
  } else if (!stop && (await offer(cwd))) {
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
