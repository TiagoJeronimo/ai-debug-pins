// The Claude Code hook, run as Claude Code runs it: JSON in, JSON out.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { saveNote } from '../plugin/notes.mjs'

const HOOK = new URL('../plugin/hooks/new-notes.mjs', import.meta.url).pathname
const data = mkdtempSync(join(tmpdir(), 'pins-data-'))
const project = (pkg) => {
  const cwd = mkdtempSync(join(tmpdir(), 'pins-'))
  if (pkg) writeFileSync(join(cwd, 'package.json'), JSON.stringify(pkg))
  return cwd
}
const run = (cwd, event = 'UserPromptSubmit', env = {}) => {
  const { stdout, stderr } = spawnSync(process.execPath, [HOOK], {
    input: JSON.stringify({ cwd, hook_event_name: event }),
    env: { ...process.env, CLAUDE_PLUGIN_DATA: data, CLAUDE_CODE_ENTRYPOINT: 'cli', AI_DEBUG_PINS_HOOK: '', ...env },
  })
  assert.equal(String(stderr), '')
  return stdout.length ? JSON.parse(stdout) : null
}
const offers = (out) => /offering to add/.test(out?.hookSpecificOutput?.additionalContext ?? '')

test('the set-up is offered once, and only in a web project without the pin', () => {
  const web = project({ devDependencies: { vite: '8' } })
  assert.equal(run(web, 'Stop'), null)
  assert.equal(run(web, undefined, { CLAUDE_CODE_ENTRYPOINT: 'sdk-cli' }), null, 'not in a script')
  assert.ok(offers(run(web)))
  assert.equal(run(web), null, 'not twice')
  assert.equal(run(project({ devDependencies: { vite: '8', 'ai-debug-pins': '1' } })), null)
  assert.equal(run(project({ dependencies: { express: '5' } })), null)
  assert.equal(run(project()), null)
})

test('notes: waiting at the end of a turn, sent with the next message, then quiet', async () => {
  const cwd = project({ dependencies: { next: '16' } })
  await saveNote(join(cwd, '.notes'), { note: 'Make it blue', point: '1, 2', path: '#a' })
  assert.match(run(cwd, 'Stop').systemMessage, /1 note waiting: "Make it blue"/)
  const sent = run(cwd)
  assert.match(sent.hookSpecificOutput.additionalContext, /> Make it blue/)
  assert.ok(!offers(sent))
  assert.equal(run(cwd), null, 'notes there: the pin is on the page, nothing to offer')
})
