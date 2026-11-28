import {describe, expect, test} from "bun:test";
import {resolve} from "node:path";
import {Linter} from "eslint";
import {commentHygiene, mdParser} from "./comment-hygiene.ts";

const linter = new Linter();
const lint = (code: string): string[] =>
  linter.verify(code, {
    plugins: {local: {rules: {"comment-hygiene": commentHygiene}}},
    rules: {"local/comment-hygiene": "error"},
  }).map(message => message.message);

const cases: {comment: string; length: number; kind: string}[] = [
  {comment: "// We used to bump the counter here.", length: 1, kind: "habitual after subject"},
  {comment: "// We used to be a map, now a dict.", length: 1, kind: "stative after subject"},
  {comment: "// Used to be a map, now a dict.", length: 1, kind: "line-initial stative"},
  {comment: "// This is used to pin the viewer's order.", length: 0, kind: "aux-preceded passive"},
  {comment: "// Used to pin the table viewer's pagination order.", length: 0, kind: "ellipsed-subject passive"},
  {comment: "// It used to warn on bad input.", length: 0, kind: "warn carve-out"},
  {comment: "// No longer a map.", length: 1, kind: "no-longer branch"},
  {comment: "// Skips pre-existing rows.", length: 1, kind: "provenance spelling"},
  {comment: "// The parser now routes through the resolver.", length: 1, kind: "now + -s verb"},
  {comment: "// Now handled by the resolver.", length: 1, kind: "now + -ed verb"},
  {comment: "// Values now live in the dict.", length: 0, kind: "now + bare infinitive"},
];

describe("local/comment-hygiene resolved-transition wording", () => {
  for (const {comment, length, kind} of cases) {
    test(`${length > 0 ? "flags" : "passes"} (${kind}): ${comment}`, () => {
      expect(lint(`${comment}\nconst x = 1;`)).toHaveLength(length);
    });
  }
});

const repoRoot = resolve(import.meta.dir, "..");
const refLinter = new Linter({cwd: repoRoot});
const lintRefs = (code: string, filename?: string): string[] =>
  refLinter.verify(code, {
    plugins: {local: {rules: {"comment-hygiene": commentHygiene}}},
    rules: {"local/comment-hygiene": "error"},
  }, filename)
    .filter((m) => m.messageId === "deadRef")
    .map((m) => m.message);

const lintProseRefs = (code: string): string[] =>
  refLinter.verify(code, {
    files: ["**/*.md"],
    languageOptions: {parser: mdParser},
    plugins: {local: {rules: {"comment-hygiene": commentHygiene}}},
    rules: {"local/comment-hygiene": ["error", {prose: true}]},
  }, "doc.md")
    .filter((m) => m.messageId === "deadRef")
    .map((m) => m.message);

describe("local/comment-hygiene dead refs after 'see'", () => {
  test("passes for a path that exists at the repo root", () => {
    expect(lintRefs("// see package.json\nconst x = 1;")).toHaveLength(0);
  });
  test("flags a missing repo path", () => {
    expect(lintRefs("// see rules/definitely-absent.ts\nconst x = 1;")).toHaveLength(1);
  });
  test("flags a missing path with its anchor stripped", () => {
    expect(lintRefs("// see docs/guide.md#usage\nconst x = 1;")).toHaveLength(1);
  });
  test("never verifies plain-English refs", () => {
    expect(lintRefs("// see the table below\nconst x = 1;")).toHaveLength(0);
  });
  test("passes for a symbol that lives in repo code", () => {
    expect(lintRefs("// see `commentHygiene`\nconst x = 1;")).toHaveLength(0);
  });
  test("flags a symbol that exists nowhere", () => {
    // Assembled at runtime so this test's own source cannot confirm the ref.
    const ref = ["definitely", "AbsentSymbol"].join("");
    expect(lintRefs(`// see \`${ref}\`\nconst x = 1;`)).toHaveLength(1);
  });
  test("skips scheme-ful URLs", () => {
    expect(lintRefs("// see https://example.com/guide\nconst x = 1;")).toHaveLength(0);
  });
  test("leaves decision-log labels to the label pattern", () => {
    expect(lintRefs("// see D7\nconst x = 1;")).toHaveLength(0);
  });
  test("prose: flags a missing relative link target", () => {
    expect(lintProseRefs("See [the guide](./definitely-absent.md) for details.\n")).toHaveLength(1);
  });
  test("prose: passes for a link target that exists", () => {
    expect(lintProseRefs("See [the readme](README.md) for details.\n")).toHaveLength(0);
  });
});
