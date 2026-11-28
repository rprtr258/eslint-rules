import {describe, expect, test} from "bun:test";
import {Linter} from "eslint";
import {mdParser} from "../comment-hygiene.ts";
import {duplicateHeading} from "./duplicate-heading.ts";

const linter = new Linter();
const lint = (code: string): string[] =>
  linter.verify(code, {
    files: ["**/*.md"],
    languageOptions: {parser: mdParser},
    plugins: {local: {rules: {"duplicate-heading": duplicateHeading}}},
    rules: {"local/duplicate-heading": "error"},
  }, "doc.md").map(message => message.message);

describe("local/duplicate-heading", () => {
  test("passes for unique headings", () => {
    expect(lint("# A\n\n## B\n\n### C\n")).toHaveLength(0);
  });
  test("flags a repeated heading with the first occurrence line", () => {
    expect(lint("# Setup\n\n## Usage\n\n## Setup\n")).toEqual(["Duplicate heading \"Setup\": first seen on line 1."]);
  });
  test("flags only the second and later occurrences", () => {
    expect(lint("# A\n\n# A\n\n# A\n")).toHaveLength(2);
  });
  test("ignores code spans and emphasis when comparing text", () => {
    expect(lint("# My `heading`\n\n# My heading\n")).toHaveLength(1);
  });
});
