---
name: auto
description: Autonomous mode for a ts-pro project. Works through the known issues one after another until a stop condition is met.
disable-model-invocation: true
---

# Autonomous mode

Work through the project's open issues without waiting for input between them.

**Where the issues are.** Issue source is **${user_config.issue_source}**.

- `folder`: one Markdown file per issue in `${user_config.issues_folder}`. An issue is closed by deleting its file in the same change that resolves it.
- `session`: issues are kept in this conversation as a numbered list. An issue is closed by marking it done in that list.
- `github`: `gh issue list` for the current repository. Close an issue only at git level `push`; below that, name the issue in your report.

**Issues for later.** Skip every issue marked `not-now`, as `${CLAUDE_PLUGIN_ROOT}/skills/find-issues/SKILL.md` defines it. Never mark or unmark one yourself.

**Loop.** Pick the highest-impact open issue you can finish without a developer decision. Treat it as a goal if it needs several tasks, otherwise as one task, and follow `${CLAUDE_PLUGIN_ROOT}/skills/task/SKILL.md` for each task. That file is read from disk, so its placeholders are not filled in: the git level is **${user_config.git_level}**, writing tests is **${user_config.write_tests}**, pause staging is **${user_config.pause_staging}**, non-invasive mode is **${user_config.non_invasive}**, the subagents setting is **${user_config.subagents}**, and its task is the one at hand. Before picking the next, write one or two lines on what changed in your picture of the project: a new decision goes in `docs/decisions.md` (the notes folder in non-invasive mode), a corrected assumption in the final report. Long runs are where the picture drifts.

**Stop when any of these is true:**

- ${user_config.max_auto_tasks} tasks are done.
- A type check or test fails and fixing the source does not resolve it. Leave that work in the working tree, unstaged, and describe the failure.
- Every remaining issue needs a developer decision.
- No open issues remain, apart from those marked `not-now`.

Never raise the git level, skip a hook, or change a setting to keep going.

**Final report:** issues resolved, issues skipped and why, issues deferred as `not-now`, the stop condition that ended the run, exceptions added.
