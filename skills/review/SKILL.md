---
name: review
description: Review TypeScript changes against the ts-pro rules with a fresh-context reviewer. Use when the user asks to review a diff, a branch, a pull request or "my changes" in a ts-pro project.
argument-hint: "[git range, branch or pull request; default is uncommitted changes]"
---

# Review

What to review: $ARGUMENTS (when empty: staged and unstaged changes against `HEAD`).

1. The subagents setting is **${user_config.subagents}**. With `off`, run the `ts-pro:reviewer` agent and give it only the range to review, plus the ts-pro notes folder when non-invasive mode is on. It has not seen how the code was written, which is the point: do not pass it your reasoning or a summary of the change. With `ts-pro` or `all`, start no agent: review the range yourself as `${CLAUDE_PLUGIN_ROOT}/agents/reviewer.md` describes, and say first that this review is not fresh-context.
2. Relay its findings as it reports them, most serious first.
3. Fix nothing unless the developer asks.
