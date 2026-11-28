import {describe, expect, test} from "bun:test";
import {Linter} from "eslint";
import {mdParser} from "../comment-hygiene.ts";
import {missingH1} from "./missing-h1.ts";

const linter = new Linter();
const lint = (code: string): string[] =>
  linter.verify(code, {
    files: ["**/*.md"],
    languageOptions: {parser: mdParser},
    plugins: {local: {rules: {"missing-h1": missingH1}}},
    rules: {"local/missing-h1": "error"},
  }, "doc.md").map(message => message.message);

describe("local/missing-h1", () => {
  test("passes when an H1 exists", () => {
    expect(lint("# Title\n\n## Section\n")).toHaveLength(0);
  });
  test("flags a document starting at H2", () => {
    expect(lint("## Section\n")).toEqual(["Document has no H1 heading."]);
  });
  test("flags an empty document", () => {
    expect(lint("")).toEqual(["Document has no H1 heading."]);
  });
  test("passes when the H1 comes after other content", () => {
    expect(lint("Intro text\n\n# Title\n")).toHaveLength(0);
  });
});
