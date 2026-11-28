import {describe, expect, test} from "bun:test";
import {Linter} from "eslint";
import mdPreset, {mdPlugin} from "./markdown.ts";

const linter = new Linter();
const verify = (code: string): {ruleId: string | null, message: string}[] =>
  linter.verify(code, mdPreset, "doc.md")
    .map((message) => ({ruleId: message.ruleId, message: message.message}));

describe("@rprtr258/eslint-rules/markdown preset", () => {
  test("exposes every md rule under the @rprtr258/md namespace", () => {
    expect(Object.keys(mdPlugin.rules).sort()).toEqual([
      "broken-link",
      "duplicate-heading",
      "empty-link-url",
      "heading-skip",
      "invalid-yaml",
      "missing-h1",
      "unclosed-fence",
    ]);
  });
  test("flags one of each check with md/-prefixed rule ids", () => {
    const messages = verify("---\ntitle: [unclosed\n---\n\n## A\n\n#### B\n\n### x\n\n### x\n\n[a]()\n[l](./nope.md)\n\n```js\ncode\n");
    const ids = messages.map(m => m.ruleId);
    for (const rule of Object.keys(mdPlugin.rules)) {
      expect(ids).toContain(`@rprtr258/md/${rule}`);
    }
  });
  test("passes a clean markdown file", () => {
    expect(verify("# Guide\n\nSee [readme](README.md).\n\n```\ncode\n```\n")).toHaveLength(0);
  });
});
