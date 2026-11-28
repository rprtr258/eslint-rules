import {afterEach, describe, expect, test} from "bun:test";
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {Linter} from "eslint";
import {parser as tsParser} from "typescript-eslint";
import {noImportCycles} from "./no-import-cycles.ts";

// Fixtures are written to a scratch dir which doubles as the eslint cwd, so
// relative imports resolve inside it and tsconfig.json paths (written into
// the scratch dir when needed) resolve against it.
describe("no-import-cycles", () => {
  let dir = "";
  let files: Record<string, string> = {};

  const setup = (fixture: Record<string, string>): void => {
    files = fixture;
    dir = mkdtempSync(path.join(tmpdir(), "no-import-cycles-"));
    for (const [name, code] of Object.entries(fixture)) {
      const file = path.join(dir, name);
      mkdirSync(path.dirname(file), {recursive: true});
      writeFileSync(file, code);
    }
  };

  afterEach(() => {
    rmSync(dir, {recursive: true, force: true});
  });

  const lint = (entry: string): string[] => {
    const messages = new Linter({cwd: dir, configType: "flat"}).verify(files[entry], {
      files: ["**/*.ts"],
      languageOptions: {parser: tsParser},
      plugins: {local: {rules: {"no-import-cycles": noImportCycles}}},
      rules: {"local/no-import-cycles": "error"},
    }, path.join(dir, entry));
    return messages.map((m) => m.message);
  };

  test("reports a two-module cycle once, at the smallest member", () => {
    setup({
      "a.ts": "import {b} from \"./b.ts\";\nconsole.log(b);\n",
      "b.ts": "import {a} from \"./a.ts\";\nconsole.log(a);\n",
    });
    expect(lint("a.ts")).toEqual([
      "Import cycle: a.ts > b.ts > a.ts. Break the cycle: split the shared part out.",
    ]);
    expect(lint("b.ts")).toEqual([]);
  });

  test("reports each member of a longer cycle with the full round trip", () => {
    setup({
      "a.ts": "import {b} from \"./b.ts\";\nconsole.log(b);\n",
      "b.ts": "import {c} from \"./c.ts\";\nconsole.log(c);\n",
      "c.ts": "import {a} from \"./a.ts\";\nconsole.log(a);\n",
    });
    expect(lint("a.ts")).toEqual([
      "Import cycle: a.ts > b.ts > c.ts > a.ts. Break the cycle: split the shared part out.",
    ]);
    expect(lint("b.ts")).toEqual([]);
    expect(lint("c.ts")).toEqual([]);
  });

  test("reports a cycle whose edge is an import used only in type positions", () => {
    setup({
      "a.ts": "import {T} from \"./b.ts\";\nconst x: T = 1 as T;\nexport {x};\n",
      "b.ts": "import {x} from \"./a.ts\";\nconsole.log(x);\n",
    });
    expect(lint("a.ts")).toEqual([
      "Import cycle: a.ts > b.ts > a.ts. Break the cycle: split the shared part out.",
    ]);
  });

  test("reports a cycle whose edge is an `import type` statement", () => {
    setup({
      "a.ts": "import type {T} from \"./b.ts\";\nconst x: T = 1 as T;\nexport {x};\n",
      "b.ts": "import {x} from \"./a.ts\";\nconsole.log(x);\n",
    });
    expect(lint("a.ts")).toEqual([
      "Import cycle: a.ts > b.ts > a.ts. Break the cycle: split the shared part out.",
    ]);
  });

  test("reports a cycle whose edge is an inline `import {type ...}`", () => {
    setup({
      "a.ts": "import {type T} from \"./b.ts\";\nconst x: T = 1 as T;\nexport {x};\n",
      "b.ts": "import {x} from \"./a.ts\";\nconsole.log(x);\n",
    });
    expect(lint("a.ts")).toEqual([
      "Import cycle: a.ts > b.ts > a.ts. Break the cycle: split the shared part out.",
    ]);
  });

  test("counts side-effect imports as edges", () => {
    setup({
      "a.ts": "import \"./b.ts\";\n",
      "b.ts": "import {a} from \"./a.ts\";\nconsole.log(a);\n",
    });
    expect(lint("a.ts")).toEqual([
      "Import cycle: a.ts > b.ts > a.ts. Break the cycle: split the shared part out.",
    ]);
  });

  test("ignores bare specifiers, ?raw and .json imports", () => {
    setup({
      "a.ts": "import {join} from \"node:path\";\nimport css from \"./s.css?raw\";\nimport data from \"./d.json\";\nconsole.log(join, css, data);\n",
      "b.ts": "import {a} from \"./a.ts\";\nconsole.log(a);\n",
    });
    expect(lint("a.ts")).toEqual([]);
  });

  test("counts export-from re-exports as edges", () => {
    setup({
      "a.ts": "export {b} from \"./b.ts\";\n",
      "b.ts": "import {a} from \"./a.ts\";\nconsole.log(a);\n",
    });
    expect(lint("a.ts")).toEqual([
      "Import cycle: a.ts > b.ts > a.ts. Break the cycle: split the shared part out.",
    ]);
  });

  test("reports a self-import", () => {
    setup({
      "self.ts": "import {x} from \"./self.ts\";\nconsole.log(x);\n",
    });
    expect(lint("self.ts")).toEqual([
      "Import cycle: self.ts > self.ts. Break the cycle: split the shared part out.",
    ]);
  });

  test("resolves tsconfig paths aliases into the graph", () => {
    setup({
      // tsconfig.json is JSONC; a comment here pins comment tolerance.
      "tsconfig.json": "{\n  // shared code alias\n  \"compilerOptions\": {\"baseUrl\": \".\", \"paths\": {\"@/*\": [\"shared/*\"]}}\n}\n",
      "a.ts": "import {c} from \"@/c.ts\";\nconsole.log(c);\n",
      "shared/c.ts": "import {x} from \"../a.ts\";\nconsole.log(x);\n",
    });
    expect(lint("a.ts")).toEqual([
      "Import cycle: a.ts > shared/c.ts > a.ts. Break the cycle: split the shared part out.",
    ]);
  });

  test("follows tsconfig extends, resolving paths targets against the declaring config", () => {
    setup({
      "tsconfig.json": `{"extends": "./configs/base.json"}\n`,
      "configs/base.json": `{"compilerOptions": {"paths": {"@/*": ["shared/*"]}}}\n`,
      "a.ts": "import {c} from \"@/c.ts\";\nconsole.log(c);\n",
      "configs/shared/c.ts": "import {x} from \"../../a.ts\";\nconsole.log(x);\n",
    });
    expect(lint("a.ts")).toEqual([
      "Import cycle: a.ts > configs/shared/c.ts > a.ts. Break the cycle: split the shared part out.",
    ]);
  });

  test("prefers the longest matching paths pattern", () => {
    setup({
      "tsconfig.json": `{"compilerOptions": {"paths": {"*": ["fallback/*"], "@/*": ["shared/*"]}}}\n`,
      "a.ts": "import {c} from \"@/c.ts\";\nconsole.log(c);\n",
      "shared/c.ts": "import {x} from \"../a.ts\";\nconsole.log(x);\n",
    });
    // "@/c.ts" must resolve to shared/c.ts (the longer prefix), not
    // "fallback" + "/@/c.ts".
    expect(lint("a.ts")).toEqual([
      "Import cycle: a.ts > shared/c.ts > a.ts. Break the cycle: split the shared part out.",
    ]);
  });

  test("maps exact paths entries to single files", () => {
    setup({
      "tsconfig.json": `{"compilerOptions": {"paths": {"@entry": ["shared/entry.ts"]}}}\n`,
      "a.ts": "import {e} from \"@entry\";\nconsole.log(e);\n",
      "shared/entry.ts": "import {x} from \"../a.ts\";\nconsole.log(x);\n",
    });
    expect(lint("a.ts")).toEqual([
      "Import cycle: a.ts > shared/entry.ts > a.ts. Break the cycle: split the shared part out.",
    ]);
  });

  test("ignores aliased specifiers without paths mappings", () => {
    setup({
      "a.ts": "import {c} from \"@/c.ts\";\nconsole.log(c);\n",
      "shared/c.ts": "import {x} from \"../a.ts\";\nconsole.log(x);\n",
    });
    expect(lint("a.ts")).toEqual([]);
  });
});
