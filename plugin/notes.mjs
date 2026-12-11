// Writing and reading .notes/notes.md. Shared by the Vite plugin (writes) and the Claude Code hook (reads).
// In the plugin's folder, as that is all Claude Code copies; .mjs, as it has no package.json to say these are modules.
import { readFileSync, writeFileSync } from 'node:fs'
import { mkdir, writeFile, appendFile, readFile, rm } from 'node:fs/promises'
import { dirname, join, relative, isAbsolute } from 'node:path'

const line = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()

/** Saves one note (and its picture, if there is one). Returns the note's id. */
export async function saveNote(dir, note, png) {
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, '.gitignore'), '*\n')
  const id = (note.time instanceof Date ? note.time : new Date()).toISOString().replace(/[:.]/g, '-')
  if (png) await writeFile(join(dir, id + '.png'), png)
  // Every kind of line end: the readers below take any of them for the start of a line, and a line that began
  // with "## " would be a heading of its own.
  const quote = String(note.note ?? '').trim().split(/\r\n|[\n\r\u2028\u2029]/).map((l) => '> ' + l).join('\n')
  // A server component's file comes as a path on disk: shown from the project's root, like the others.
  const root = dirname(dir)
  const about = (t) => {
    const c = t.component
    if (c?.file && isAbsolute(c.file) && c.file.startsWith(root)) c.file = relative(root, c.file)
    return [
      t.area
        ? `area: ${line(t.area)} (the frame: left, top, width x height, in CSS pixels)`
        : `point: ${line(t.point)} (the ring, in CSS pixels)`,
      `element: \`${line(t.path)}\``,
      t.text && `text: "${line(t.text)}"`,
      c?.names?.length && `component: ${c.names.map(line).join(' ← ')}${c.file ? ` (${line(c.file)})` : ''}`,
    ].filter(Boolean)
  }
  // One note can be about several things, numbered in the picture. An older client sends one, in the note itself.
  const targets = (Array.isArray(note.targets) ? note.targets : [note]).filter((t) => t && typeof t === 'object').slice(0, 20)
  const where = targets.length === 1
    ? about(targets[0]).map((l) => '- ' + l)
    : targets.flatMap((t, i) => [`- mark ${i + 1}:`, ...about(t).map((l) => '  - ' + l)])
  const fields = [
    png
      ? `![picture](${id}.png)\n_The picture is redrawn by the page from its DOM: small differences from the screen are not bugs._`
      : `_No picture: ${line(note.noPicture) || 'none taken'}._`,
    '',
    `- page: ${line(note.url)}`,
    `- viewport: ${line(note.viewport)} @${line(note.dpr)}x`,
    ...where,
  ].filter((f) => f !== undefined && f !== false && f !== '')
  await appendFile(join(dir, 'notes.md'), `\n## ${id} · new\n\n${quote}\n\n${fields.join('\n')}\n`)
  return id
}

/** Returns the notes still marked new; `take` marks them read. */
export async function newNotes(dir, take = false) {
  const file = join(dir, 'notes.md')
  // Read and written in one go, with nothing awaited in between: the server may save a note at any moment, and one
  // saved between the two would be lost.
  let md = ''
  try {
    md = readFileSync(file, 'utf8')
  } catch {}
  const fresh = md.split(/(?=^## )/m).filter((s) => /^## .* · new$/m.test(s.split('\n')[0]))
  if (take && fresh.length) writeFileSync(file, md.replace(/^(## .*) · new$/gm, '$1 · read'))
  return fresh.map((s) => s.trim())
}

export const takeNew = (dir) => newNotes(dir, true)

/** Deletes the notes marked done, and their pictures. Returns how many went. */
export async function clearDone(dir) {
  const file = join(dir, 'notes.md')
  const md = await readFile(file, 'utf8').catch(() => '')
  const done = (s) => /^## .* · done$/m.test(s.split('\n')[0])
  const parts = md.split(/(?=^## )/m)
  const gone = parts.filter(done)
  if (!gone.length) return 0
  await writeFile(file, parts.filter((s) => !done(s)).join(''))
  // Only a picture of ours, in this folder: a heading written by hand could name any path.
  for (const s of gone) if (/^## [\dTZ-]+ /.test(s)) await rm(join(dir, s.match(/^## (\S+)/)[1] + '.png'), { force: true })
  return gone.length
}
