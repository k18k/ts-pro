import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { describeSessionRules, renderSessionRules, writeSessionRules } from '../scripts/session-rules.ts'

test('renders the rules without frontmatter and with the setting filled in', async () => {
  const rules = await renderSessionRules({ writeTests: 'false' })
  assert.ok(rules.startsWith('# ts-pro rules'))
  assert.ok(!rules.includes('${user_config'))
  assert.match(rules, /Writing tests is \*\*false\*\*/)
})

test('points reference links at files that exist', async () => {
  const rules = await renderSessionRules({ writeTests: 'true' })
  assert.match(rules, /\(\/.*skills\/rules\/references\/hacky-code\.md\)/)
  assert.match(rules, /\(\/.*skills\/rules\/references\/native-node\.md\)/)
  assert.ok(!rules.includes('(references/'))
})

test('writes the rendered rules to a file and points at it in a short message', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ts-pro-rules-'))
  const rulesFile = await writeSessionRules({ writeTests: 'false', directory })
  const written = await readFile(rulesFile, 'utf8')
  assert.equal(written, `${await renderSessionRules({ writeTests: 'false' })}\n`)

  const message = describeSessionRules({ rulesFile, notesDirectory: '/notes' })
  assert.ok(message.includes(rulesFile))
  assert.ok(Buffer.byteLength(message) < 2000)
  await rm(directory, { recursive: true })
})