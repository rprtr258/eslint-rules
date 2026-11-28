# @rprtr258/eslint-rules

Personal ESLint rules. Each rule lives in its own file and is separately importable; the package is consumed straight from GitHub, nothing is published to npm.

## Install

```sh
bun add github:rprtr258/eslint-rules
```

## Usage

The package default-exports an ESLint plugin. Register it under the `@rprtr258` key — the key provides the `@rprtr258/` prefix on rule names:

```ts
import personal from "@rprtr258/eslint-rules";

export default [{
  plugins: {"@rprtr258": personal},
  rules: {"@rprtr258/comment-hygiene": "error"},
}];
```

Everything at once:

```ts
import personal from "@rprtr258/eslint-rules";

export default [{
  plugins: {"@rprtr258": personal},
  rules: {
    "@rprtr258/comment-hygiene": "error",
    "@rprtr258/no-boolean-literal-compare": "error",
    "@rprtr258/no-restating-comments": "error",
    "@rprtr258/no-unused-class-members": "error",
    "@rprtr258/no-import-cycles": "error",
  },
}];
```

Individual rules are also importable by subpath when needed (e.g. for custom test setups):

```ts
import {commentHygiene} from "@rprtr258/eslint-rules/comment-hygiene";
```

### Markdown

A ready-made flat config wires the parser and all markdown rules over `**/*.md`:

```ts
import personal from "@rprtr258/eslint-rules";
import md from "@rprtr258/eslint-rules/markdown";

export default [/* ts/js configs */, ...md];
```

Markdown rules live in their own plugin, so their ids carry an `md/` prefix: `@rprtr258/md/missing-h1`, `@rprtr258/md/broken-link`, … For custom wiring the plugin object is exported as `mdPlugin` from `@rprtr258/eslint-rules/markdown` and is registered under the `@rprtr258/md` key (ESLint resolves scoped rule ids against the full plugin key). The default `@rprtr258` plugin holds only the code rules.

## Rules

| Import | Flags |
|---|---|
| `comment-hygiene` | history-narration comments and prose (dead provenance, off-repo labels, resolved-transition wording) plus dead refs after 'see' (paths must resolve on disk, symbols must occur in repo code); also exports `mdParser`, a no-op parser so the rule can run over markdown with `{prose: true}` |
| `no-boolean-literal-compare` | `x === true` / `x === false` comparisons on exact-boolean values (type-aware); union narrowing stays allowed |
| `no-restating-comments` | comments that restate the code next to them |
| `no-unused-class-members` | class methods never referenced anywhere in the repo (repo root = eslint cwd) |
| `no-import-cycles` | import cycles in the module graph (edges are the static import/export-from statements, type-only and side-effect ones included; each cycle is reported once, at its lexicographically smallest member) |
| `md/missing-h1` | documents without an H1 heading |
| `md/duplicate-heading` | headings whose text repeats within a document (after stripping code spans and emphasis) |
| `md/heading-skip` | heading level jumps of more than one (e.g. h2 straight to h4) |
| `md/broken-link` | relative links/images resolving to no file (fragments stripped; scheme-ful urls and pure in-page anchors skipped; reference-style links resolved via their definitions) |
| `md/empty-link-url` | links/images with an empty url |
| `md/unclosed-fence` | code fences opened but never closed |
| `md/invalid-yaml` | frontmatter that fails to parse as YAML |

The markdown rules parse with the same remark/GFM/frontmatter stack as the [md](https://github.com/rprtr258/md) repo's linter, so the two tools flag the same things. `broken-link` resolves paths against the linted file's directory and the eslint cwd.

Repo-scoped rules (`comment-hygiene` allowlist, `no-unused-class-members` scan, `no-import-cycles` graph walk) resolve paths against the eslint cwd, which is the repo root in the usual setup.

`no-import-cycles` resolves aliased specifiers through the `compilerOptions.paths` of the `tsconfig.json` at the eslint cwd (following `extends`); specifiers without a mapping are treated like bare specifiers and leave the graph.
