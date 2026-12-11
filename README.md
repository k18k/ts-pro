<img src=".claude-plugin/icon.png" alt="" width="96" height="96">

# ts-pro

A Claude Code plugin for TypeScript coding, code review and vibe coding with low technical debt. It runs as close to native Node.js with TypeScript as possible.

## Install

```bash
claude plugin marketplace add k18k/ts-pro
claude plugin install ts-pro@k18k
```

ts-pro needs no other plugin: the native Node.js baseline ships with it. The hooks are TypeScript files run directly by Node.js, so Node.js 22.18 or later must be on `PATH` (26 or later is the target).

## What it does

**Rules in context, cheaply.** A `SessionStart` hook renders the rules (about 2,000 words, including a working style: correct first, then the smallest change, with a small blast radius) to `~/.claude/ts-pro/rules/` and tells Claude to read that whole file before it touches code, when a session starts and again after compaction, so they are not summarised away. The rules go through a file because hook output reaching the context is cut to a short preview. Longer material loads only when needed: the verdicts on 72 "hacky" patterns, the adapter pattern, the schema patterns and the native Node.js dos and don'ts are separate reference files.

**Schema library: your choice.** The rules' examples use [k](https://github.com/k18k/k), a small validator that reads and writes JSON Schema. k is what Claude offers, and nothing is switched for you: in a project with no schema library it offers to add k when a task needs one, and in a project that uses zod it offers once to move to k. zod is only the suggestion when you do not want k; any other library is kept. The answer goes into `docs/decisions.md` and is not asked again.

**Controls** sit in a band above the prompt: the git level, pause staging, writing tests as buttons, plus Find issues, Review and Auto. **More** opens a second row with non-invasive mode, disadvising subagents and the issue source. A press takes effect at once and Claude is told the new value in a note appended to the conversation (not a system prompt section, which an organization's policy plugin may pass by). The band needs Claude Code 2.1.287 or later; if its buttons stop responding, run `/reload-plugins`. The "Band above the prompt" setting in `/config` turns it off and on. The same settings are in `/config`:

| Setting | Values | Effect |
| --- | --- | --- |
| Git level | `changes`, `staging`, `commit`, `push` | A hook blocks git commands above the level |
| Pause staging | on, off | Blocks staging, commits and pushes while you compare changes |
| Writing tests | on, off | Whether Claude writes tests for what it changes; existing tests always run |
| Non-invasive mode | on, off | Leaves no trace of ts-pro in the project: a hook blocks writes that mention ts-pro or put issue files in the project, and decisions go to `~/.claude/ts-pro/projects/`. Needs a user-scope install, because project and local installs are recorded in the project's `.claude` folder |
| Disadvise subagents | `off`, `ts-pro`, `all` | Tells Claude to avoid ts-pro's own agents or all subagents; advice, not a block |
| Issue source, Issues folder | `folder`, `github` or `session`; the folder may be outside the project | Where issues are read and filed. An issue marked `not-now` (a GitHub label, `labels: [not-now]` in a folder issue's frontmatter, or `(not-now)` in a session list) is for later: auto mode skips it |
| Autonomous task limit | 1 to 100 | Where autonomous mode stops |

**Work modes** are commands:

| Command | Mode |
| --- | --- |
| `/ts-pro:find-issues [scope]` | Scan and file issues; fixes nothing |
| `/ts-pro:task <what>` | One small task, through tests, verification, review and git |
| `/ts-pro:goal <goal>` | A larger goal split into small tasks |
| `/ts-pro:auto` | Work through open issues until a stop condition |
| `/ts-pro:review [range]` | Fresh-context review of a diff |
| `/ts-pro:setup` | Record the project's conventions and decisions |

**Hooks:**

- `SessionStart`: writes the rules to a file and tells Claude to read it in full.
- `PreToolUse` on Bash: the git gate.
- `PreToolUse` on Bash, Edit and Write: the control gate. Blocks a change that weakens a security control to make an error go away (TLS checks off, CORS open with credentials, RLS off, `.passthrough()`, `chmod 777`, `curl -k`, `--no-verify`, an auth check removed). A line marked `ts-pro-exception: <reason>` passes; Markdown files are not checked.
- `PostToolUse` on Edit and Write: runs the project's linter (Oxc preferred, ESLint if that is what the project has) on the edited file. Does nothing when the project has no linter.

## Limits

- The git gate reads the command text. It is a guard rail, not a sandbox: `bash -c "git push"`, a git alias or `gh pr create` are not recognised.
- The control gate matches patterns, so a control written in an unfamiliar way slips through; the reviewer checks for loosened controls too. Removed auth is caught only when an Edit replaces text that had an auth check with text that has none.
- The lint hook reports findings for the whole edited file and tells Claude to fix only the lines it touched.

## Development

The rules have one home, `skills/rules/SKILL.md`; the session hook renders that file. The scripts follow the rules they enforce.

```bash
pnpm install         # @types/node and typescript, for the type check only
pnpm test            # node:test with coverage: the scripts (test/*.spec.ts)
pnpm check           # the scripts
pnpm check:band      # the band, against the types Claude Code writes (see below)
claude plugin test .  # the band (test/*.test.tsx), run by Claude Code's own test runner
claude plugin validate .
```

The band is a Claude Code mod: `hooks/band.tsx`, named under `modules` in `hooks/hooks.json`, with its state contract in `types/index.d.ts`. It needs Claude Code 2.1.287 or later. `claude --plugin-dir .` loads it from this folder and reloads it on save; that load also writes the API's types to `.claude-plugin/types/`, which `pnpm check:band` needs.