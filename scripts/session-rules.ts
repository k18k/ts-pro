import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

const rulesDirectory = join(import.meta.dirname, '..', 'skills', 'rules')

export const sessionRulesDirectory = join(homedir(), '.claude', 'ts-pro', 'rules')

// The rules have one home, skills/rules/SKILL.md. This renders that file for the session
// context: frontmatter dropped, the setting filled in, reference links made absolute.
export const renderSessionRules = async ({ writeTests }: { writeTests: string }) => {
  const skillFile = await readFile(join(rulesDirectory, 'SKILL.md'), 'utf8')
  const [, ...bodyParts] = skillFile.split('\n---\n')
  return bodyParts
    .join('\n---\n')
    .replaceAll('${user_config.write_tests}', writeTests)
    .replaceAll('(references/', `(${rulesDirectory}/references/`)
    .trim()
}

// Hook output that reaches the context is cut to a short preview, and the rules are far longer.
// So the rendered rules go to a file of their own, and the hook only tells Claude to read it.
export const writeSessionRules = async ({ writeTests, directory }: { writeTests: string; directory: string }) => {
  const rulesFile = join(directory, `write-tests-${writeTests}.md`)
  await mkdir(directory, { recursive: true })
  await writeFile(rulesFile, `${await renderSessionRules({ writeTests })}\n`)
  return rulesFile
}

export const describeSessionRules = ({ rulesFile, notesDirectory }: { rulesFile: string; notesDirectory: string }) =>
  [
    'ts-pro is on in this session. Its rules are not in this message; they are in this file:',
    '',
    `  ${rulesFile}`,
    '',
    'Before you read, analyse, review or change any code, read that whole file with the Read tool: every line, not a preview or an excerpt. Understand it fully and follow it as your rules for writing, changing and reviewing TypeScript, as a strict ts-pro programmer would. Its reference links are absolute paths; read each one when the rules say to.',
    'This message comes again after a compaction: read the file again then. The file is the ts-pro:rules skill with this project\'s settings filled in, so do not load that skill as well.',
    '',
    `ts-pro notes folder for this project, used only in non-invasive mode: ${notesDirectory}`,
  ].join('\n')