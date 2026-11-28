import type {Linter} from "eslint";
import {mdParser} from "./rules/comment-hygiene.ts";
import {brokenLink} from "./rules/md/broken-link.ts";
import {duplicateHeading} from "./rules/md/duplicate-heading.ts";
import {emptyLinkUrl} from "./rules/md/empty-link-url.ts";
import {headingSkip} from "./rules/md/heading-skip.ts";
import {invalidYaml} from "./rules/md/invalid-yaml.ts";
import {missingH1} from "./rules/md/missing-h1.ts";
import {unclosedFence} from "./rules/md/unclosed-fence.ts";

// The md rules sit in their own plugin so rule ids carry the md/ prefix
// (`@rprtr258/md/missing-h1`): ESLint resolves a scoped id like that against
// a plugin registered under the full `@rprtr258/md` key, never against the
// default `@rprtr258` plugin.
export const mdPlugin = {rules: {
  "broken-link": brokenLink,
  "duplicate-heading": duplicateHeading,
  "empty-link-url": emptyLinkUrl,
  "heading-skip": headingSkip,
  "invalid-yaml": invalidYaml,
  "missing-h1": missingH1,
  "unclosed-fence": unclosedFence,
}};

// Ready-made flat config wiring all markdown rules over **/*.md; spread it
// into the consumer config array. Registering the default plugin under the
// `@rprtr258` key elsewhere in the config is fine — different keys.
export default [{
  files: ["**/*.md"],
  languageOptions: {parser: mdParser},
  plugins: {"@rprtr258/md": mdPlugin},
  rules: {
    "@rprtr258/md/broken-link": "error",
    "@rprtr258/md/duplicate-heading": "error",
    "@rprtr258/md/empty-link-url": "error",
    "@rprtr258/md/heading-skip": "error",
    "@rprtr258/md/invalid-yaml": "error",
    "@rprtr258/md/missing-h1": "error",
    "@rprtr258/md/unclosed-fence": "error",
  },
}] satisfies Linter.Config[];
