import type {Linter, Rule} from "eslint";
import {existsSync, readFileSync, readdirSync, statSync, type Dirent} from "node:fs";
import {dirname, relative, resolve} from "node:path";

// comment-hygiene — comments and prose must describe the present. Flags
// history narration: dead provenance (ports, removed backends, predecessor
// implementations), dangling off-repo decision-log labels, and resolved-
// transition wording (past-habit narration of replaced behavior). Git
// history is the archive; a flagged line should say what IS true instead.
// On code files only comment lines are scanned (the pattern table below
// lives in code and must not self-match); on markdown ({prose: true}) the
// whole file is prose. Known current-state false positives go in ALLOW,
// keyed by repo-relative path.
// Refs after 'see' are verified too: path-shaped ones resolve against the
// eslint cwd, then the linted file's dir; symbol-shaped ones must occur in
// the linted file's comment-free code or in some other repo text (read at
// most once per cwd; the linted file's own comments never confirm its
// refs). A ref is dead only when every applicable check misses.
const PATTERNS: Record<string, RegExp> = {
  "removed-backend / provenance narration": /pre-IR|star\.ink|old-syntax|old bump|old per-item|old rest-of|old frame snap|old 4-word|old linear|old timeout|formerly|\.ml sources|pre-?existing/i,
  "off-repo plan label": /typed-widths|slices plan|batch A|\bsteps? [0-9]/i,
  "off-repo decision label": /\bD7\b/,
  // "used to" narrates history only after a subject word. Aux-preceded
  // passives ("is used to pin the viewer") are present tense, and so is
  // "Used to pin the order." with an ellipsed subject — both exempt. The
  // line-initial be-alternative has no passive reading; it stays flagged.
  // The now-branch is deliberately narrow — only -s/-ed verb shapes follow,
  // so bare infinitives pass ("values now live in X" is missed by design),
  // while aux -s shapes (is/has/does) still flag. The branch sits outside
  // the aux lookbehind on purpose.
  "resolved-transition wording": /\bno longer\b|\bnow\s+\w+(?:s|ed)\b|(?<!\b(?:is|are|was|were|be|being|been) )\b(?:(?<=\w.*)used to\b(?! warn\b)|(?<!\w.*)used to be\b)/i,
};

const ALLOW: Record<string, string[] | undefined> = {
  // lexer rule-table rows, not plan phases
  "docs/content/dev/lexer.md": ["step 4/5"],
  // plan document's own step headings; a plan's self-indexing is not history narration
  "plans/2026-11-12-selective-cps-v1.md": ["Step 1", "Step 2", "Step 3", "Steps 1", "step 1", "step 2", "step 3"],
};

// Ref verification for matches of SEE_RE: a path-shaped ref (slash or
// extension) must exist on disk; a symbol-shaped ref must occur in the
// linted file's comment-free code or in some other repo text. Shape rules
// keep plain English out: symbols need mixed case or a digit/underscore/
// dollar, so all-lower words ("docs", "step") and all-caps ones ("README")
// never verify. Decision-log labels (D<digits>) stay with the pattern
// table; scheme-ful URLs never qualify.
const SEE_RE = /\bsee\b(?:\s+also)?\s*:?\s*(?:\[([^\]]*)\]\(([^)\s]+)\)|`([^`\n]+)`|([^\s`[\]()'"]+))/gi;
const IDENT = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/;
const LABEL = /^D\d+$/;
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

const SCAN_DIRS = new Set(["node_modules", "dist", "build", "out", "coverage", "target", "vendor"]);
const SCAN_FILE = /\.(?:[cm]?[jt]sx?|go|rs|py|sh|vue|svelte|astro)$/;
const MAX_SCAN_BYTES = 1_000_000;

type Scanned = {path: string; text: string};
const scannedCache = new Map<string, Scanned[]>();

const scannedRepoTexts = (cwd: string): Scanned[] => {
  const hit = scannedCache.get(cwd);
  if (hit !== undefined) return hit;
  const found: Scanned[] = [];
  const walk = (dir: string): void => {
    let entries: Dirent[];
    try {
      entries = readdirSync(dir, {withFileTypes: true});
    } catch {
      return; // unreadable dirs contribute nothing
    }
    for (const e of entries) {
      const p = resolve(dir, e.name);
      if (e.isDirectory()) {
        if (!e.name.startsWith(".") && !SCAN_DIRS.has(e.name)) walk(p);
      } else if (e.isFile() && SCAN_FILE.test(e.name)) {
        try {
          if (statSync(p).size > MAX_SCAN_BYTES) continue;
          found.push({path: p, text: readFileSync(p, "utf8")});
        } catch {
          // unreadable files contribute nothing
        }
      }
    }
  };
  walk(cwd);
  scannedCache.set(cwd, found);
  return found;
};

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Deliberately under-flagging: a token surviving only inside another file's
// strings or stale comments still counts as alive.
const symbolAlive = (ref: string, ownCode: string, otherTexts: string[]): boolean => {
  const parts = ref.split(".");
  const heads = parts.length > 1 ? [ref, parts[0], parts[parts.length - 1]] : [ref];
  return heads.some((h) => {
    const re = new RegExp(`\\b${escapeRe(h)}\\b`);
    return re.test(ownCode) || otherTexts.some((t) => re.test(t));
  });
};

const pathAlive = (ref: string, cwd: string, fileDir: string): boolean =>
  [cwd, fileDir].some((base) => existsSync(resolve(base, ref)));

export const commentHygiene: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: {description: "flags history-narration comments and prose"},
    schema: [{type: "object", properties: {prose: {type: "boolean"}}, additionalProperties: false}],
    messages: {
      narration: "History narration (\"{{match}}\" — {{kind}}): state what is true; git history is the archive.",
      deadRef: "Dead reference (\"{{ref}}\" after \"see\"): no such path or symbol exists; fix or drop the reference.",
    },
  },
  create(context) {
    const prose = (context.options[0] as {prose?: boolean} | undefined)?.prose === true;
    return {
      Program(node) {
        const src = context.sourceCode;
        // Repo root: the cwd of the eslint run, so installed copies of this
        // rule resolve ALLOW paths against the consumer repo.
        const allowed = ALLOW[relative(context.cwd, context.filename)];
        const lines = src.text.split("\n");
        const fileDir = dirname(context.filename);
        const commentLines = new Set<number>();
        if (!prose) {
          for (const c of src.getAllComments()) {
            if (c.loc === undefined || c.loc === null) continue;
            for (let l = c.loc.start.line; l <= c.loc.end.line; l++) commentLines.add(l);
          }
        }
        // Lazy symbol evidence: other repo files are read at most once per
        // cwd, and never the linted file itself — its comments must not
        // confirm its own refs.
        const selfPath = resolve(context.cwd, context.filename);
        let ownCode = "";
        let otherTexts: string[] | undefined;
        const verifySymbol = (ref: string): boolean => {
          if (otherTexts === undefined) {
            ownCode = prose ? "" : lines.filter((_, i) => !commentLines.has(i + 1)).join("\n");
            otherTexts = scannedRepoTexts(context.cwd).filter((t) => t.path !== selfPath).map((t) => t.text);
          }
          return symbolAlive(ref, ownCode, otherTexts);
        };
        for (const [i, line] of lines.entries()) {
          if (!prose && !commentLines.has(i + 1)) continue;
          if (allowed !== undefined && allowed.some((s) => line.includes(s))) continue;
          for (const [kind, m] of Object.entries(PATTERNS).flatMap(([kind, re]) => {
            const m = line.match(re);
            return m === null ? [] : [[kind, m] as const];
          })) {
            context.report({
              node,
              loc: {line: i + 1, column: m.index ?? 0},
              messageId: "narration",
              data: {match: m[0], kind},
            });
          }
          for (const m of line.matchAll(SEE_RE)) {
            const raw = m[2] ?? m[3] ?? m[4];
            if (raw === undefined) continue;
            const ref = raw.replace(/#.*$/, "").replace(/[.,;:]+$/, "");
            if (ref === "" || SCHEME.test(ref)) continue;
            const pathish = ref.includes("/") || /\.[A-Za-z0-9]{1,6}$/.test(ref);
            const symish = IDENT.test(ref) && !LABEL.test(ref) && /[a-z]/.test(ref) && (/[A-Z]/.test(ref) || /[\d_$]/.test(ref));
            if (!pathish && !symish) continue;
            if ((!pathish || pathAlive(ref, context.cwd, fileDir)) && (!symish || verifySymbol(ref))) continue;
            context.report({
              node,
              loc: {line: i + 1, column: m.index ?? 0},
              messageId: "deadRef",
              data: {ref: raw},
            });
          }
        }
      },
    };
  },
};

// Minimal parser for markdown (and any prose): eslint traverses an empty
// Program, so only Program-visitor rules run — comment-hygiene reads the raw
// text via sourceCode.text and reports with computed locations.
export const mdParser: Linter.NonESTreeParser = {
  meta: {name: "md-noop-parser"},
  parseForESLint(code: string) {
    const lines = code.split("\n");
    const last = lines[lines.length - 1] ?? "";
    const ast = {
      type: "Program",
      start: 0,
      end: code.length,
      loc: {start: {line: 1, column: 0}, end: {line: lines.length, column: last.length}},
      range: [0, code.length] as [number, number],
      body: [],
      tokens: [],
      comments: [],
      sourceType: "module",
    };
    return {ast};
  },
};
