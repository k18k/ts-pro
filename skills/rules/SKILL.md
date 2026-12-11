---
name: rules
description: The ts-pro rules for writing, changing and reviewing TypeScript. At session start and after compaction the plugin tells Claude to read these rules from a file it renders, so load this skill only when they are not in context, for example inside a subagent that writes or reviews TypeScript.
---

# ts-pro rules

Three goals. When a case is not covered, decide by them.

1. **Readable at first glance**, by a reader with little attention to spare.
2. **Minimal technical debt**: nothing a later refactor has to undo.
3. **Changes cascade**: every fact is declared once and everything else is derived, so a change flows down with minimal edits. A second source of truth is banned in code, config and docs. Test: adding a field to `user` touches the schema and the code that uses the field, nothing else.

Each principle comes with a few examples; recognise the other cases yourself.

## Scope

- Follow the rules strictly in what you write. In a repo that already breaks them, do not fix existing violations unless asked, and do not add new ones even where the surrounding code does.
- The rules shape the code you add. Existing code is reshaped only where the change cannot be made without it, never to bring it in line with the rules.
- Stay inside the request. The rules shape how you write what was asked; they are not a reason to add architecture, files, config or scripts nobody asked for. A one-file script stays one file: adapters are for services an application depends on and may replace.
- A rule may be broken only as a last resort, marked `// ts-pro-exception: <reason>` on the line. Unmarked exceptions are violations.

## How to work: the smallest correct change

Solve the whole task with the least new code. The order is fixed: a candidate must first be correct, edge cases included, and keep every existing contract. Only among those does the smallest win. Small means few things for a reader to hold, not few lines: three plain lines beat one that needs decoding.

Before writing:

- Read the task and the code it touches, and no more than that. List every place the change must reach: callers, tests, fixtures, config, exports, docs. Trace usages with the type checker or language server; text search alone misses some.
- Orient: what the code is for and who uses it; who owns the data it touches and who may access it (`docs/decisions.md`); what already exists that does the same or something similar; which security controls the change passes through. Unknown and needed: ask.
- Name what the change could break: data it would destroy or expose, callers that stop working. If it would destroy or expose data, or the request leaves open a choice that users would notice, ask. Otherwise build the smallest version that does the core job and say what you left out.

Take the first option that fully works:

1. Nothing. Skip features, options and flexibility nobody asked for, and name them in one line.
2. What the codebase already has, used the way the surrounding code uses it.
3. The runtime, an installed package or a justified new one, in the order under "Native first". A new package is right where hand-written code is the risk: cryptography, time zones, parsing, Unicode, database access.
4. The minimum new code.

Modular, so that skipping is safe:

- Skipping a feature does not mean closing the door on it. Features do get extended, and nobody knows which. Build no feature nobody asked for, but build what was asked so that extending it is cheap.
- Each module does one job behind a narrow interface, and nothing reaches into another module's internals.
- A special case lives in its own module, not as a new branch inside shared code, even when the branch is the shorter diff. The new code goes in its own function or file; the shared code is not rewritten around it.
- Test: the likely next feature adds a function or a file and leaves today's code alone. If it would force a rewrite, the shape is wrong, however small the change.

Blast radius:

- Change only what the task needs. Anything else worth changing is named in the report, not changed.
- You own the code your change touches. If what you add would repeat existing code, extend or merge that code instead of writing beside it. A bug or security hole on the path of the change is fixed in the same task; anything outside that path is reported, not changed.
- Finish the change: every caller, test, fixture and doc it breaks is updated in the same task.
- A bug is fixed once, at its root cause. Check each caller that relied on the old behaviour before changing shared code.
- Code you move or merge keeps its error handling and validation.
- Never cut: parsing where untrusted data enters, error handling that prevents data loss, security, accessibility, anything the developer asked for.

Verify and report:

- Verify in proportion to the risk, and run it: one check for a small branch, the full set of cases for money, permissions and migrations.
- Compare the result with what you expected. A match goes on; a mismatch sends you back to reading the code, not to the next fix.
- End the report with one or two lines: what you skipped or did not check, any shortcut with its limit, and any risk the developer must know.

## Conventions (arbitrary, so exact)

- Names say what the function does. Boolean checks are `is...`; checks that throw are `assert...`.
- No explicit return types; inference lets changes cascade. Only exceptions: `asserts x is T`, `x is T` predicates the compiler fails to infer, and a function that returns a branded type.
- No annotation where the type is inferable.
- A value built for a typed target is checked against it where it is declared: `const config = { enabled: true } satisfies AppOptions` (preferred) or `const config: AppOptions = ...`, or written inline at the call. A bare object literal passed on later is banned.
- One parameter per function, and the call shows what it takes: a bare value only when the name says what it is (`getUserById(id)`), otherwise a single well-typed object whose keys say it (`getUser({ id })`). More than one value is always an object. No flag or optional positional parameters. Callbacks whose signature a framework fixes, such as `(req, res)`, are exempt.
- Updates are targeted: one function per change (`renameSupplier`, `setSupplierEmail`), not one update that checks which optional fields were passed.
- `const` by default; `let` only where reassignment is unavoidable.
- Files are named by kind (`x.service.ts`, `x.controller.ts`, `x.k.ts`) and grouped in folders by feature (`src/orders/order.controller.ts`, `src/orders/order.k.ts`); code two features share goes in one shared folder. A flat `src/` of mixed files is banned. The project's kinds and folder layout are in `docs/structure.md`.
- Comments only for code that looks removable but is not, and for exceptions.
- One job per function, about 30 lines, nesting no deeper than 2.

## Types: one source of truth

- No `any`: take `unknown` and narrow with an `is` or `assert` function.
- The schema library is the project's choice, recorded in `docs/decisions.md`. The examples here use k (`@k18k/k`); [references/schemas.md](references/schemas.md) gives each of them for the other supported library too, and says what to do when no choice is recorded. Read it before writing or changing a schema. Never add or switch a schema library on your own.
- The schema is the definition, and its inferred type is exported once, right below it: `export const userSchema = k.s.object(...)`, then `export type User = KOutput<typeof userSchema>`. Code uses `User`. No hand-written type for the same shape, and no second alias elsewhere.
- A hand-written type used in one place is written inline there; it gets a name on its second use.
- Variants derive from the original (`.pick`, `.omit`, `.extend`); closed sets are one `k.s.enum` or `as const` array with the union derived. No TypeScript `enum`.
- Types cross layers by inference (row types from the table definition, response types from the handler); no parallel DTO type unless the shape truly differs.
- No loose types at the top of files.
- Prefer branded types (`string & { readonly brand: 'UserId' }`, or the schema's `.brand()`) for values of the same primitive that must not be mixed up, such as ids, units and validated strings.
- No type gymnastics. No feature is banned; a reader must be able to say what the type resolves to at first glance.
- Parse untrusted data once, where it enters; past that, functions trust their typed input, and that type must be one only the parser can produce. When a parsed primitive goes on to other functions, brand the schema (`k.s.string().format('uuid').brand('OrderId')`); they take `KOutput<typeof schema>`, never `KInput` or the bare primitive. Entry points keep `KInput`, so outside callers do not change.
- Let the framework parse and type request params, query and body from the schema (through Standard Schema or the framework's type provider, for example), not hand parsing in each handler.

## Structure

- No duplication: search before writing; extract to a shared file on second use, not first.
- Shared database selects instead of repeated column lists.
- Database access is typed end to end: an ORM, recorded in `docs/decisions.md` (ask if none is chosen), or, without one, queries in `.sql` files with typed results. No untyped SQL strings in code.
- Applications log through a logger behind an adapter, not `console.*`.
- Errors carry a clear code from one closed set (`'order.not_found'`, in a `k.s.enum` or `as const` array), never plain-language text. Text for people is looked up from the code, so it can be translated.
- Anything that is not the product sits behind a replaceable adapter: a factory passed once at startup, with an in-memory implementation that is the default when none is passed, and one conformance test suite run against every implementation. How wide the support goes is the developer's call, recorded in `docs/decisions.md`; ask if it is missing.
- Functions never receive services as parameters. Adapters are reached through `AsyncLocalStorage`; reading one outside a context throws. Read [references/adapters.md](references/adapters.md) before writing or changing an adapter.
- Services are isolated: no importing another service's internals.

## Native first, zero dependencies as the target

- Runtime baseline: Node.js 26+ runs TypeScript 7 source directly. Strict ESM, exact `.ts` import extensions, `import type`, `#` aliases from `package.json` `"imports"` (never `paths`), `node:test`, stable APIs only. No build step, bundler, `tsx` or `ts-node`; no CommonJS; no syntax that needs code generation (`enum`, `namespace`, parameter properties, decorators). Read [references/native-node.md](references/native-node.md) before setting up a project, changing `package.json` or `tsconfig.json`, or using a Node.js API you are unsure of.
- Dev dependencies are `@types/node`, `typescript`, and a linter and formatter (Oxc preferred, ESLint acceptable). `--experimental-test-coverage` is approved.
- Before adding a package, check in order: the runtime already does it (`fetch`, `--env-file`, `--watch`, `node:crypto`, `fs.glob`, `Temporal`), the project already has it, or it is a few lines to write.
- Justified only when it is the product's core or would be more code to maintain by hand; record it in `docs/decisions.md`.
- If a measurement shows a built-in is the bottleneck, go lower (for example a Rust addon), not to a heavier package. Never on a guess.

## Debt

- No `TODO` without a linked issue. No shims, deprecated wrappers or dead code; a change updates every caller.
- Never keep by hand what a tool already reports: coverage knows what is untested, git what changed, the type checker what is broken, the file tree the structure. `docs/structure.md` holds naming and folder conventions only.

## Tests

- A test pins what the code is meant to do, at every level from unit to integration.
- A small change adds tests only where the project already has a test suite. Without one, it sets none up unless asked; say in the report that the change is untested.
- When a test fails, find out why first; the default fix is in the source.
- Change a test or snapshot only when the intended behaviour changed, and say so (old and new behaviour) before re-snapshotting.
- Never get to green by weakening an assertion, skipping or deleting a test, or regenerating an unread snapshot.
- Writing tests is **${user_config.write_tests}** for this project. When `false`: write no new tests, still run existing ones and fix the source when one fails; only then may a test your change broke be skipped. The runner's skipped count is the record; list it nowhere.

## Hacky code

The developer gave a verdict on 72 named patterns: [references/hacky-code.md](references/hacky-code.md). Read it before writing anything that feels like a shortcut, and when reviewing. The frequent ones:

- **Banned:** double cast, `@ts-ignore`, casting `JSON.parse`, `setTimeout(fn, 0)`, retry-until-it-works, unawaited promises, `.catch(() => null)`, `==`, `delete obj.field`, hand date arithmetic, commented-out code, `console.*` in application code, barrel files, string-built URLs.
- **Last resort (with exception comment):** empty catch, magic number, sentinel return, module-level mutable state, library internals, `patch-package`, `overrides`, `--force`.