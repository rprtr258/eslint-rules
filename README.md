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

## Rules

| Import | Flags |
|---|---|
| `comment-hygiene` | history-narration comments and prose (dead provenance, off-repo labels, resolved-transition wording) plus dead refs after 'see' (paths must resolve on disk, symbols must occur in repo code); also exports `mdParser`, a no-op parser so the rule can run over markdown with `{prose: true}` |
| `no-boolean-literal-compare` | `x === true` / `x === false` comparisons on exact-boolean values (type-aware); union narrowing stays allowed |
| `no-restating-comments` | comments that restate the code next to them |
| `no-unused-class-members` | class methods never referenced anywhere in the repo (repo root = eslint cwd) |
| `no-import-cycles` | import cycles in the module graph (edges are the static import/export-from statements, type-only and side-effect ones included; each cycle is reported once, at its lexicographically smallest member) |

Repo-scoped rules (`comment-hygiene` allowlist, `no-unused-class-members` scan, `no-import-cycles` graph walk) resolve paths against the eslint cwd, which is the repo root in the usual setup.

`no-import-cycles` resolves aliased specifiers through the `compilerOptions.paths` of the `tsconfig.json` at the eslint cwd (following `extends`); specifiers without a mapping are treated like bare specifiers and leave the graph.
