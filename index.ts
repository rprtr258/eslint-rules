import {commentHygiene} from "./rules/comment-hygiene.ts";
import {noBooleanLiteralCompare} from "./rules/no-boolean-literal-compare.ts";
import {noImportCycles} from "./rules/no-import-cycles.ts";
import {noRestatingComments} from "./rules/no-restating-comments.ts";
import {noUnusedClassMembers} from "./rules/no-unused-class-members.ts";

export {commentHygiene, mdParser} from "./rules/comment-hygiene.ts";
export {noBooleanLiteralCompare} from "./rules/no-boolean-literal-compare.ts";
export {noImportCycles} from "./rules/no-import-cycles.ts";
export {noRestatingComments} from "./rules/no-restating-comments.ts";
export {noUnusedClassMembers} from "./rules/no-unused-class-members.ts";

// Consumed as `plugins: {"@rprtr258": personal}`; the plugins key provides the
// `@rprtr258/` prefix on rule names. Markdown rules are NOT here — they carry
// the `md/` prefix and live in the `@rprtr258/md` plugin (see ./markdown.ts).
export default {rules: {
  "comment-hygiene": commentHygiene,
  "no-boolean-literal-compare": noBooleanLiteralCompare,
  "no-import-cycles": noImportCycles,
  "no-restating-comments": noRestatingComments,
  "no-unused-class-members": noUnusedClassMembers,
}};
