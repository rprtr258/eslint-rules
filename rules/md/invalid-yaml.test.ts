import {describe, expect, test} from "bun:test";
import {Linter} from "eslint";
import {mdParser} from "../comment-hygiene.ts";
import {invalidYaml} from "./invalid-yaml.ts";

const linter = new Linter();
const lint = (code: string): string[] =>
  linter.verify(code, {
    files: ["**/*.md"],
    languageOptions: {parser: mdParser},
    plugins: {local: {rules: {"invalid-yaml": invalidYaml}}},
    rules: {"local/invalid-yaml": "error"},
  }, "doc.md").map(message => message.message);

describe("local/invalid-yaml", () => {
  test("passes for valid frontmatter", () => {
    expect(lint("---\ntitle: Guide\ntags: [a, b]\n---\n\n# Guide\n")).toHaveLength(0);
  });
  test("flags unparseable frontmatter", () => {
    expect(lint("---\ntitle: [unclosed\n---\n")).toHaveLength(1);
  });
  test("keeps the error message single-line", () => {
    for (const message of lint("---\ntitle: [unclosed\n---\n")) {
      expect(message.split("\n")).toHaveLength(1);
    }
  });
  test("passes without frontmatter", () => {
    expect(lint("# Guide\n")).toHaveLength(0);
  });
});
