import {describe, expect, test} from "bun:test";
import {Linter} from "eslint";
import {mdParser} from "../comment-hygiene.ts";
import {unclosedFence} from "./unclosed-fence.ts";

const linter = new Linter();
const lint = (code: string): string[] =>
  linter.verify(code, {
    files: ["**/*.md"],
    languageOptions: {parser: mdParser},
    plugins: {local: {rules: {"unclosed-fence": unclosedFence}}},
    rules: {"local/unclosed-fence": "error"},
  }, "doc.md").map(message => message.message);

describe("local/unclosed-fence", () => {
  test("passes for a closed fence", () => {
    expect(lint("```js\nconst x = 1;\n```\n")).toHaveLength(0);
  });
  test("flags a fence opened but never closed", () => {
    expect(lint("Text\n\n```js\nconst x = 1;\n")).toEqual(["Code fence is opened but never closed."]);
  });
  test("closes on an equal or longer closing fence", () => {
    expect(lint("```\ncode\n````\n")).toHaveLength(0);
    expect(lint("````\ncode\n````\n")).toHaveLength(0);
  });
  test("does not close on a shorter closing fence", () => {
    expect(lint("````\ncode\n```\nmore code\n")).toHaveLength(1);
  });
  test("handles tilde fences independently of backtick fences", () => {
    expect(lint("~~~\ncode\n```js\nmore\n~~~\n")).toHaveLength(0);
  });
  test("backticks in the info string are inline code, not openers", () => {
    expect(lint("``` a`b \nplain text\n")).toHaveLength(0);
  });
  test("closing fence may be indented up to three spaces", () => {
    expect(lint("```\ncode\n   ```\n")).toHaveLength(0);
  });
});
