import {unified} from "unified";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import type {Heading, Root, RootContent} from "mdast";

// Parse-only stack, identical to the md repo's linter, so both tools flag the
// same nodes; the md repo's rehype plugins only affect rendering, not parsing.
const processor = unified().use(remarkParse).use(remarkGfm).use(remarkFrontmatter);

export function parseMd(source: string): Root {
  return processor.parse(source);
}

export function headings(root: Root): Heading[] {
  return root.children.filter((node): node is Heading => node.type === "heading");
}

export function headingText(node: Heading): string {
  return node.children
    .map(child => (child as {value?: unknown}).value)
    .filter((value): value is string => typeof value === "string")
    .join("");
}

function collectDefinitions(node: Root | RootContent, definitions: Map<string, string>) {
  if (node.type === "definition") {
    definitions.set(node.identifier, node.url);
  }
  if ("children" in node) {
    for (const child of node.children) {
      collectDefinitions(child, definitions);
    }
  }
}

export function* collectLinks(node: Root | RootContent): Generator<{url: string, line: number}> {
  // reference-style links/images resolve against definitions collected from the whole tree, since references may precede their definitions
  const definitions = new Map<string, string>();
  collectDefinitions(node, definitions);
  yield* walkLinks(node, definitions);
}

function* walkLinks(node: Root | RootContent, definitions: Map<string, string>): Generator<{url: string, line: number}> {
  if (node.type === "link" || node.type === "image") {
    yield {url: node.url, line: node.position?.start.line ?? 0};
  } else if (node.type === "linkReference" || node.type === "imageReference") {
    const url = definitions.get(node.identifier);
    if (url !== undefined) {
      yield {url, line: node.position?.start.line ?? 0};
    }
  }
  if ("children" in node) {
    for (const child of node.children) {
      yield* walkLinks(child, definitions);
    }
  }
}
