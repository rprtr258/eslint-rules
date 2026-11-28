# @rprtr258/eslint-rules

Personal ESLint rules. Each rule lives in its own file and is separately importable; the package is consumed straight from GitHub, nothing is published to npm.

## Install

```sh
bun add github:rprtr258/eslint-rules
```

## Usage

Flat config, one rule at a time:

```ts
import {commentHygiene} from "@rprtr258/eslint-rules/comment-hygiene";

export default [{
  plugins: {personal: {rules: {"comment-hygiene": commentHygiene}}},
  rules: {"personal/comment-hygiene": "error"},
}];
```

Everything at once:

```ts
import * as personal from "@rprtr258/eslint-rules";

export default [{
  plugins: {personal: {rules: {
    "comment-hygiene": personal.commentHygiene,
    "no-boolean-literal-compare": personal.noBooleanLiteralCompare,
    "no-restating-comments": personal.noRestatingComments,
    "no-unused-class-members": personal.noUnusedClassMembers,
    "no-import-cycles": personal.noImportCycles,
  }}},
  rules: {
    "personal/comment-hygiene": "error",
    "personal/no-boolean-literal-compare": "error",
    "personal/no-restating-comments": "error",
    "personal/no-unused-class-members": "error",
    "personal/no-import-cycles": "error",
  },
}];
```

## Rules

| Import | Flags |
|---|---|
| `comment-hygiene` | history-narration comments and prose (dead provenance, off-repo labels, resolved-transition wording); also exports `mdParser`, a no-op parser so the rule can run over markdown with `{prose: true}` |
| `no-boolean-literal-compare` | `x === true` / `x === false` comparisons on exact-boolean values (type-aware); union narrowing stays allowed |
| `no-restating-comments` | comments that restate the code next to them |
| `no-unused-class-members` | class methods never referenced anywhere in the repo (repo root = eslint cwd) |
| `no-import-cycles` | import cycles in the module graph (edges are the static import/export-from statements, type-only and side-effect ones included; each cycle is reported once, at its lexicographically smallest member) |

Repo-scoped rules (`comment-hygiene` allowlist, `no-unused-class-members` scan, `no-import-cycles` graph walk) resolve paths against the eslint cwd, which is the repo root in the usual setup.

`no-import-cycles` resolves aliased specifiers through the `compilerOptions.paths` of the `tsconfig.json` at the eslint cwd (following `extends`); specifiers without a mapping are treated like bare specifiers and leave the graph.
