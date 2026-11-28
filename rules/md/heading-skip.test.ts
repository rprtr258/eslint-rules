import {describe, expect, test} from "bun:test";
import {Linter} from "eslint";
import {mdParser} from "../comment-hygiene.ts";
import {headingSkip} from "./heading-skip.ts";

const linter = new Linter();
const lint = (code: string): string[] =>
  linter.verify(code, {
    files: ["**/*.md"],
    languageOptions: {parser: mdParser},
    plugins: {local: {rules: {"heading-skip": headingSkip}}},
    rules: {"local/heading-skip": "error"},
  }, "doc.md").map(message => message.message);

describe("local/heading-skip", () => {
  test("passes for single-step increases", () => {
    expect(lint("# A\n\n## B\n\n### C\n")).toHaveLength(0);
  });
  test("passes for any depth decrease, whatever the jump", () => {
    expect(lint("#### A\n\n# B\n\n## C\n")).toHaveLength(0);
  });
  test("flags a two-level jump", () => {
    expect(lint("# A\n\n### B\n")).toEqual(["Heading level jumps from h1 to h3."]);
  });
  test("flags a jump from the first heading itself", () => {
    expect(lint("## A\n\n#### B\n")).toEqual(["Heading level jumps from h2 to h4."]);
  });
});
