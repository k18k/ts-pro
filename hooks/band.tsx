import { atom, read, update } from 'claude-code'
import type { EngineInterface, PluginOptions, Register } from 'claude-code'

import { gitLevels, isGitLevel } from '../scripts/git-gate'
import type { Controls } from '../types'

const subagentModes = ['off', 'ts-pro', 'all'] as const satisfies readonly Controls['subagents'][]

const issueSources = ['folder', 'github', 'session'] as const satisfies readonly Controls['issue_source'][]

const findNext = <Value,>({ values, current }: { values: readonly Value[]; current: Value }) =>
  values[(values.indexOf(current) + 1) % values.length] ?? current

// The band above the prompt. The settings themselves live in the plugin's userConfig, which
// the command hooks and skills read; a press writes there, and this copy only redraws the band.
const readControls = ({ options }: { options: PluginOptions }) => ({
  git_level: isGitLevel(options.git_level) ? options.git_level : gitLevels[0],
  pause_staging: options.pause_staging === true,
  write_tests: options.write_tests !== false,
  non_invasive: options.non_invasive === true,
  subagents: subagentModes.find((mode) => mode === options.subagents) ?? subagentModes[0],
  issue_source: issueSources.find((source) => source === options.issue_source) ?? issueSources[0],
  band: options.band !== false,
})

const subagentAdvice = {
  off: 'no preference.',
  'ts-pro': "the developer would rather you did not start ts-pro's own agents, such as ts-pro:reviewer; do that work inline.",
  all: 'the developer would rather you did not start any subagent; do the work inline unless they ask for one.',
} satisfies Record<Controls['subagents'], string>

const subagentLabels = {
  off: 'subagents ok',
  'ts-pro': 'no ts-pro agents',
  all: 'no subagents',
} satisfies Record<Controls['subagents'], string>

// The notes folder's path is worked out by the SessionStart hook: this module cannot import node:path.
const nonInvasiveAdvice = [
  'on. Leave no trace of ts-pro in the project; a hook blocks writes that mention it.',
  '  Write no `ts-pro-exception` comments; list each exception in your report and in `decisions.md` in the ts-pro notes folder named at session start.',
  '  Where the rules or skills name `docs/decisions.md` or `docs/structure.md`, use the files of the same name in that notes folder.',
  '  Create no issue files inside the project; an issues folder must be outside it, or the issue source `github` or `session`.',
  '  Do not mention ts-pro in code, commits, docs or comments.',
  '  When you start the ts-pro:reviewer agent, give it the notes folder along with the range.',
].join('\n')

const describeControls = ({ controls }: { controls: Controls }) =>
  [
    'ts-pro controls, as the developer has them set now. They replace any value stated earlier in this conversation.',
    `- Git level: ${controls.git_level}. Go exactly that far and no further.`,
    `- Staging: ${controls.pause_staging ? 'paused. Stage, commit and push nothing; leave the work in the working tree.' : 'not paused.'}`,
    `- Writing tests: ${controls.write_tests ? 'on.' : 'off. Write no new tests; still run the existing ones.'}`,
    `- Subagents: ${subagentAdvice[controls.subagents]}`,
    `- Issue source: ${controls.issue_source}.`,
    `- Non-invasive mode: ${controls.non_invasive ? nonInvasiveAdvice : 'off.'}`,
  ].join('\n')

// The controls reach Claude as a note appended to the conversation, not as a system prompt
// section: an organization's policy plugin (cc-plugin-sec-default) sends prompt.compose past
// a person's plugins, and a section could not follow a press mid-thread anyway. A note is sent
// only when its text differs from the last one, so a reload does not repeat it.
const lastSent = atom({ plugin: 'ts-pro', key: 'lastSent' } as const, '')

async function sendControls($: EngineInterface, controls: Controls) {
  const text = describeControls({ controls })
  if (text === (await read($, lastSent))) return
  const sent = await $.session.append({ message: { type: 'user', content: [{ type: 'text', text }] } })
  if (sent.deny !== undefined) return $.ui.toast(`ts-pro: the controls could not be sent to Claude: ${sent.deny}`)
  await update($, lastSent, () => text)
}

export const register: Register = (on, options) => {
  const configured = readControls({ options })
  const controls = atom({ plugin: 'ts-pro', key: 'controls' } as const, configured)
  const isMoreOpen = atom({ plugin: 'ts-pro', key: 'isMoreOpen' } as const, false)

  // Runs again after a reload, which is how a change made in /config reaches the band.
  on('session.start', async ($, e, next) => {
    await update($, controls, () => configured)
    const started = await next(e)
    await sendControls($, configured)
    return started
  })

  // A compaction summarises the note away, so it is sent again behind the summary.
  on('session.compact', async ($, e, next) => {
    const result = await next(e)
    if (e.agentId !== undefined || result.skip !== undefined) return result
    await update($, lastSent, () => '')
    await sendControls($, await read($, controls))
    return result
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const current = await read($, controls)
    const isOpen = await read($, isMoreOpen)
    if (e.props.hasSurvey || !current.band) return next(e)
    // Other plugins share this slot; theirs is drawn below, not replaced.
    const below = await next(e).catch(() => undefined)
    const { Box, Button, Text } = $.ui.resolve(e)
    const runCommand = ({ command }: { command: string }) => $.command.run({ command, args: '' })
    const setControl = async <Field extends keyof Controls>({ field, value }: { field: Field; value: Controls[Field] }) => {
      const result = await $.config.set({ key: `ts-pro.${field}`, value })
      if (result.deny !== undefined) return $.ui.toast(`ts-pro: ${result.deny}`)
      await update($, controls, (latest) => ({ ...latest, [field]: value }))
      await sendControls($, await read($, controls))
    }

    const toggleNonInvasive = async () => {
      await setControl({ field: 'non_invasive', value: !current.non_invasive })
      if (!current.non_invasive && current.issue_source === 'folder') {
        $.ui.toast('ts-pro: issue files are blocked inside the project. Set the issues folder outside it, or use github or session, in /config.')
      }
    }

    // A graphical surface draws a Button taller than a line of text, so wrapped rows need room
    // between them; on the terminal a row is one line and the same gap would be a blank one.
    const rowGap = e.surface === 'terminal' ? 0 : ('md' as const)

    return (
      <Box flexDirection="column" rowGap={rowGap}>
        {/* Two groups: where the row is too narrow for both, the work modes drop to a line of their own. */}
        <Box
          flexDirection="row"
          alignItems="center"
          flexWrap="wrap"
          justifyContent="space-between"
          columnGap="md"
          rowGap={rowGap}
          width={e.surface === 'terminal' ? e.props.bodyColumns : undefined}
        >
          <Box flexDirection="row" alignItems="center" flexWrap="wrap" columnGap="sm" rowGap={rowGap}>
            <Text dimColor>git</Text>
            {gitLevels.map((level) => (
              <Button
                key={`git-${level}`}
                label={level}
                {...(level === current.git_level
                  ? { variant: 'primary' as const }
                  : { plain: true as const, dimColor: true })}
                onPress={() => setControl({ field: 'git_level', value: level })}
              />
            ))}
            <Button
              key="pause-staging"
              label={current.pause_staging ? 'staging paused' : 'pause staging'}
              {...(current.pause_staging ? { variant: 'primary' as const } : { plain: true as const, dimColor: true })}
              onPress={() => setControl({ field: 'pause_staging', value: !current.pause_staging })}
            />
            <Button
              key="write-tests"
              label={current.write_tests ? 'tests on' : 'tests off'}
              {...(current.write_tests ? { variant: 'primary' as const } : { plain: true as const, dimColor: true })}
              onPress={() => setControl({ field: 'write_tests', value: !current.write_tests })}
            />
          </Box>
          <Box flexDirection="row" alignItems="center" flexWrap="wrap" columnGap="sm" rowGap={rowGap}>
            <Button key="find-issues" plain label="Find issues" onPress={() => runCommand({ command: 'ts-pro:find-issues' })} />
            <Button key="review" plain label="Review" onPress={() => runCommand({ command: 'ts-pro:review' })} />
            <Button key="auto" plain label="Auto" onPress={() => runCommand({ command: 'ts-pro:auto' })} />
            <Button
              key="more"
              plain
              dimColor
              label={isOpen ? 'Less' : 'More'}
              onPress={() => update($, isMoreOpen, (wasOpen) => !wasOpen)}
            />
          </Box>
        </Box>
        {isOpen && (
          <Box flexDirection="row" alignItems="center" flexWrap="wrap" columnGap="sm" rowGap={rowGap}>
            <Text dimColor>more</Text>
            <Button
              key="subagents"
              label={subagentLabels[current.subagents]}
              {...(current.subagents === 'off' ? { plain: true as const, dimColor: true } : { variant: 'primary' as const })}
              onPress={() => setControl({ field: 'subagents', value: findNext({ values: subagentModes, current: current.subagents }) })}
            />
            <Button
              key="non-invasive"
              label={current.non_invasive ? 'non-invasive' : 'invasive ok'}
              {...(current.non_invasive ? { variant: 'primary' as const } : { plain: true as const, dimColor: true })}
              onPress={() => toggleNonInvasive()}
            />
            <Button
              key="issue-source"
              plain
              dimColor
              label={`issues: ${current.issue_source}`}
              onPress={() => setControl({ field: 'issue_source', value: findNext({ values: issueSources, current: current.issue_source }) })}
            />
          </Box>
        )}
        <Text dimColor>Buttons not responding? Run /reload-plugins</Text>
        {below}
      </Box>
    )
  }).catch(($, e, next) => next(e))
}