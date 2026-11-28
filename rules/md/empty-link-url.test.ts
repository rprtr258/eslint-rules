import {describe, expect, test} from "bun:test";
import {Linter} from "eslint";
import {mdParser} from "../comment-hygiene.ts";
import {emptyLinkUrl} from "./empty-link-url.ts";

const linter = new Linter();
const lint = (code: string): string[] =>
  linter.verify(code, {
    files: ["**/*.md"],
    languageOptions: {parser: mdParser},
    plugins: {local: {rules: {"empty-link-url": emptyLinkUrl}}},
    rules: {"local/empty-link-url": "error"},
  }, "doc.md").map(message => message.message);

describe("local/empty-link-url", () => {
  test("flags a link with an empty url", () => {
    expect(lint("See [the guide]().\n")).toEqual(["Link has an empty url."]);
  });
  test("flags an image with an empty url", () => {
    expect(lint("![]()\n")).toEqual(["Link has an empty url."]);
  });
  test("passes for a non-empty url", () => {
    expect(lint("See [the guide](guide.md).\n")).toHaveLength(0);
  });
});
