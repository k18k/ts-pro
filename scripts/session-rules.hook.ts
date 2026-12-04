import { readPluginOptions } from './plugin-options.ts'
import { findNotesDirectory } from './trace-gate.ts'
import { describeSessionRules, sessionRulesDirectory, writeSessionRules } from './session-rules.ts'

// SessionStart hook. It also fires after compaction, so the rules are restored when the
// earlier conversation is summarised away. Stdout of this hook is added to Claude's context.
const { writeTests, projectDirectory } = readPluginOptions()
const rulesFile = await writeSessionRules({ writeTests, directory: sessionRulesDirectory })

process.stdout.write(
  `${describeSessionRules({ rulesFile, notesDirectory: findNotesDirectory({ projectDirectory }) })}\n`,
)