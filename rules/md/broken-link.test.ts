import {describe, expect, test} from "bun:test";
import {resolve} from "node:path";
import {Linter} from "eslint";
import {mdParser} from "../comment-hygiene.ts";
import {brokenLink} from "./broken-link.ts";

const repoRoot = resolve(import.meta.dir, "..");
const linter = new Linter({cwd: repoRoot});
const lint = (code: string): string[] =>
  linter.verify(code, {
    files: ["**/*.md"],
    languageOptions: {parser: mdParser},
    plugins: {local: {rules: {"broken-link": brokenLink}}},
    rules: {"local/broken-link": "error"},
  }, "doc.md")
    .filter(message => message.messageId === "brokenLink")
    .map(message => message.message);

describe("local/broken-link", () => {
  test("flags a relative link to a missing file", () => {
    expect(lint("See [the guide](./definitely-absent.md).\n")).toEqual(["Broken link: ./definitely-absent.md resolves to no file."]);
  });
  test("passes for a link to a file at the repo root", () => {
    expect(lint("See [the readme](README.md).\n")).toHaveLength(0);
  });
  test("strips fragments before checking", () => {
    expect(lint("See [the readme](README.md#usage).\n")).toHaveLength(0);
  });
  test("flags a fragment whose base file is missing", () => {
    expect(lint("See [the guide](definitely-absent.md#usage).\n")).toHaveLength(1);
  });
  test("skips scheme-ful urls", () => {
    expect(lint("See [the site](https://example.com/guide) and [mail](mailto:x@example.com).\n")).toHaveLength(0);
  });
  test("skips pure in-page anchors", () => {
    expect(lint("See [below](#details).\n")).toHaveLength(0);
  });
  test("checks images too", () => {
    expect(lint("![logo](./definitely-absent.png)\n")).toHaveLength(1);
  });
  test("resolves reference-style links via their definitions", () => {
    expect(lint("See [the guide][g].\n\n[g]: ./definitely-absent.md\n")).toHaveLength(1);
  });
  test("skips undefined reference-style links", () => {
    expect(lint("See [the guide][g].\n")).toHaveLength(0);
  });
});
