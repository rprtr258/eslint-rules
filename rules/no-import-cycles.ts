// Import-graph cycle detection as an ESLint rule - the enforcer of the
// acyclic-module-graph standard.
//
// Edges form the static import graph: every `import ... from`, side-effect
// `import "./mod"` and `export ... from` statement naming a project module
// is an edge, type-only ones included - the graph must stay acyclic even
// where TS would erase the edge at runtime. Bare specifiers (node_modules,
// node:, bun:) and assets (?raw, .json) are not project modules.
// Import-alias patterns come from the compilerOptions.paths of the
// tsconfig.json at the eslint cwd (following extends): wildcard-at-end
// patterns become prefix aliases (longest prefix wins), exact patterns map
// to single files. Specifiers outside paths and relative imports escaping
// the root leave the graph.
//
// ESLint hands a rule one file at a time, so a file reports only the cycles
// in which it is the lexicographically smallest member: every distinct
// cycle is reported exactly once per lint run, at the import statement that
// closes it. Edges of the other files it walks are read from disk and
// cached for the process - valid for one-shot lint runs (CI), so the cache
// never invalidates; the cache key includes the resolved alias map to keep
// maps from different roots apart.

import {readFileSync} from "node:fs";
import {dirname, join, relative, resolve} from "node:path";
import {Rule} from "eslint";
import ts from "typescript";

// Alias resolution from tsconfig compilerOptions.paths: wildcard-at-end
// patterns become prefix aliases (specifier prefix → root-relative dir),
// exact patterns map a specifier to a single file. Other shapes (star
// mid-pattern or mid-target) are not expressible as prefix aliases and are
// skipped; of multiple targets only the first is used, and a missing first
// target simply contributes no edges.
type AliasMap = {
  prefixes: Record<string, string>,
  exact: Record<string, string>,
};

const parseHost: ts.ParseConfigFileHost = {
  useCaseSensitiveFileNames: true,
  // Only compilerOptions are needed; skipping the include-glob expansion
  // keeps parsing cheap on large repos (the empty file list only adds a
  // "no inputs" diagnostic, which is ignored below).
  readDirectory: () => [],
  fileExists: (path) => ts.sys.fileExists(path),
  readFile: (path) => ts.sys.readFile(path),
  getCurrentDirectory: () => ts.sys.getCurrentDirectory(),
  onUnRecoverableConfigFileDiagnostic: () => {},
};

// Alias map of the tsconfig.json at the eslint cwd, cached per root for the
// process - valid for one-shot lint runs (CI), like the edge cache below.
const aliasCache = new Map<string, AliasMap>();

function tsconfigAliases(root: string): AliasMap {
  const cached = aliasCache.get(root);
  if (cached !== undefined) {
    return cached;
  }
  const configPath = join(root, "tsconfig.json");
  const parsed = ts.sys.fileExists(configPath)
    ? ts.getParsedCommandLineOfConfigFile(configPath, undefined, parseHost)
    : undefined;
  // getParsedCommandLineOfConfigFile handles JSONC and extends; pathsBasePath
  // is the dir of the config that declared paths (set internally by TS).
  const options = (parsed?.options ?? {}) as ts.CompilerOptions & {pathsBasePath?: string};
  const aliases = aliasMapFromPaths(options.paths ?? {}, options.baseUrl ?? options.pathsBasePath ?? root, root);
  aliasCache.set(root, aliases);
  return aliases;
}

function aliasMapFromPaths(paths: Record<string, string[]>, pathsBase: string, root: string): AliasMap {
  const prefixes: Record<string, string> = {};
  const exact: Record<string, string> = {};
  for (const [pattern, targets] of Object.entries(paths)) {
    const target = targets[0];
    if (target === undefined) {
      continue;
    }
    const star = pattern.indexOf("*");
    if (star === -1) {
      exact[pattern] = relative(root, resolve(pathsBase, target));
      continue;
    }
    const targetStar = target.indexOf("*");
    if (star !== pattern.length - 1 || targetStar !== target.length - 1) {
      continue;
    }
    prefixes[pattern.slice(0, star)] = relative(root, resolve(pathsBase, target.slice(0, targetStar)));
  }
  return {prefixes, exact};
}

function resolveSpecifier(fromFile: string, spec: string, root: string, aliases: AliasMap): string | undefined {
  // paths never intercept relative specifiers (matches TS resolution).
  if (!spec.startsWith(".")) {
    if (spec in aliases.exact) {
      return join(root, aliases.exact[spec]);
    }
    // Longest matching alias prefix wins.
    for (const [prefix, target] of Object.entries(aliases.prefixes).sort(([a], [b]) => b.length - a.length)) {
      if (spec.startsWith(prefix)) {
        return join(root, target, spec.slice(prefix.length));
      }
    }
    // Bare specifier outside paths: package or node/bun builtin - outside
    // the graph.
    return undefined;
  }
  const base = resolve(dirname(fromFile), spec);
  // Relative imports escaping the root leave the graph.
  if (!base.startsWith(root)) {
    return undefined;
  }
  return base;
}

function edgeTarget(fromFile: string, specifier: string, root: string, aliases: AliasMap): string | undefined {
  const path = resolveSpecifier(fromFile, specifier, root, aliases);
  if (path === undefined || !path.endsWith(".ts")) {
    return undefined;
  }
  return path;
}

// Import-graph targets of a file's top-level import and re-export
// statements: named, type-only, namespace and side-effect imports, plus
// `export ... from` re-exports, all carry the edge.
function staticEdges(text: string, fromFile: string, root: string, aliases: AliasMap): string[] {
  const source = ts.createSourceFile(fromFile, text, ts.ScriptTarget.ESNext, true);
  const targets: string[] = [];
  for (const statement of source.statements) {
    const specifier = ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)
      ? statement.moduleSpecifier
      : undefined;
    if (specifier === undefined || !ts.isStringLiteral(specifier)) {
      continue;
    }
    const target = edgeTarget(fromFile, specifier.text, root, aliases);
    if (target !== undefined) {
      targets.push(target);
    }
  }
  return targets;
}

// Edge sets of non-current files discovered while walking the graph from
// the file under lint, shared across the run. Keyed by the resolved alias
// map too, so a changed tsconfig in the same process cannot mix edge sets.
const edgesCache = new Map<string, string[]>();

function cachedEdges(file: string, root: string, aliases: AliasMap): string[] {
  const key = `${JSON.stringify(aliases)}\0${file}`;
  const cached = edgesCache.get(key);
  if (cached !== undefined) {
    return cached;
  }
  let edges: string[];
  try {
    edges = staticEdges(readFileSync(file, "utf8"), file, root, aliases);
  } catch {
    // Unreadable file - it contributes no edges.
    edges = [];
  }
  edgesCache.set(key, edges);
  return edges;
}

export const noImportCycles: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: {description: "flags import cycles in the module graph"},
    schema: [],
    messages: {cycle: "Import cycle: {{cycle}}. Break the cycle: split the shared part out."},
  },
  create(context) {
    const aliases = tsconfigAliases(context.cwd);
    return {
      "Program:exit"(): void {
        const root = context.cwd;
        const fromFile = context.filename;
        const edges: {node: Rule.Node, target: string}[] = [];
        for (const statement of context.sourceCode.ast.body) {
          if (statement.type !== "ImportDeclaration" && statement.type !== "ExportNamedDeclaration" && statement.type !== "ExportAllDeclaration") {
            continue;
          }
          // estree types `source` as a broad Expression union; only its
          // string `value` matters here.
          const specifier = (statement as {source?: {value?: unknown} | null}).source?.value;
          if (typeof specifier !== "string") {
            continue;
          }
          const target = edgeTarget(fromFile, specifier, root, aliases);
          if (target !== undefined) {
            // tseslint always provides parent pointers; the estree types
            // eslint re-exports just do not know about them.
            edges.push({node: statement as Rule.Node, target});
          }
        }
        if (edges.length === 0) {
          return;
        }
        // DFS over simple paths from this file back to itself: every
        // elementary cycle through it is found exactly once.
        const onPath = new Set<string>([fromFile]);
        const path: string[] = [fromFile];
        const seenCycles = new Set<string>();
        const recordCycle = (cycle: string[], reportNode: Rule.Node): void => {
          const key = [...cycle].sort().join("|");
          if (seenCycles.has(key)) {
            return;
          }
          seenCycles.add(key);
          // Report at the cycle's smallest member, so each distinct cycle
          // is reported exactly once across the run.
          if (cycle.every((member) => fromFile <= member)) {
            context.report({
              node: reportNode,
              messageId: "cycle",
              data: {cycle: cycle.map((member) => relative(root, member)).join(" > ")},
            });
          }
        };
        const walk = (file: string, reportNode: Rule.Node): void => {
          for (const next of cachedEdges(file, root, aliases)) {
            if (next === fromFile) {
              recordCycle([...path, fromFile], reportNode);
              continue;
            }
            if (onPath.has(next)) {
              continue;
            }
            onPath.add(next);
            path.push(next);
            walk(next, reportNode);
            path.pop();
            onPath.delete(next);
          }
        };
        for (const {node, target} of edges) {
          if (target === fromFile) {
            recordCycle([fromFile, fromFile], node);
            continue;
          }
          if (onPath.has(target)) {
            continue;
          }
          onPath.add(target);
          path.push(target);
          walk(target, node);
          path.pop();
          onPath.delete(target);
        }
      },
    };
  },
};
