---
name: setup
description: Prepare a project for ts-pro. Records the project's naming conventions and decisions and compares its setup with the native Node.js baseline.
disable-model-invocation: true
---

# Set up ts-pro in this project

Non-invasive mode is **${user_config.non_invasive}**. When `true`, `docs/structure.md` and `docs/decisions.md` below mean the files of the same name in the ts-pro notes folder named at session start, and nothing in the project may mention ts-pro.

1. **Conventions.** Work out how files are named by kind and how folders group them by feature from the existing code, and write both to `docs/structure.md` as a short list (`[name].service.ts`: business logic; `src/<feature>/`: one feature's files; and so on). Conventions only: never list the files themselves, because the file tree already does. In an empty project, propose a set and ask.
2. **Decisions.** Create `docs/decisions.md` if it is missing. Ask the developer the questions the rules leave to them and record each answer in one line with its reason:
   - What is the product itself, and what around it should be replaceable?
   - For each replaceable part (storage, mail, queue), how wide should support go?
   - Which existing dependencies are deliberate?
   - Which schema library? Read `${CLAUDE_PLUGIN_ROOT}/skills/rules/references/schemas.md` and ask the question it gives for this project. k is what you offer; zod is only the suggestion for a developer who does not want k.
3. **Baseline.** Read `${CLAUDE_PLUGIN_ROOT}/skills/rules/references/native-node.md` and compare `package.json` and `tsconfig.json` with its baseline files. Report each difference. Change nothing unless asked: an existing project's setup is not yours to rewrite.
4. **Linter and formatter.** If the project has neither, recommend Oxc for both and offer to add it; check the current Oxc documentation for the package names and configuration instead of relying on memory. If the project already uses ESLint, leave it.
5. **Issue source.** Issue source is **${user_config.issue_source}**. For `folder`, create `${user_config.issues_folder}` if it is missing. For `github`, check that `gh` is installed and authenticated. For `session`, create nothing.
6. **Controls.** Tell the developer the settings live in `/config`, and most of them in the band above the prompt too: Git level (now **${user_config.git_level}**), Pause staging (now **${user_config.pause_staging}**), Writing tests (now **${user_config.write_tests}**), Non-invasive mode (now **${user_config.non_invasive}**), Disadvise subagents (now **${user_config.subagents}**), Issue source and Issues folder (now **${user_config.issue_source}**, `${user_config.issues_folder}`), the autonomous task limit (now **${user_config.max_auto_tasks}**) and the band itself. Say `true` and `false` as on and off.
7. **Non-invasive mode.** When it is on, check whether the project's `.claude/settings.json` or `.claude/settings.local.json` names ts-pro. If one does, tell the developer that this is a trace the mode cannot remove and that a user-scope install avoids it.
