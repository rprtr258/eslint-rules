import type {Rule} from "eslint";
import {headingText, headings, parseMd} from "./ast.ts";

export const duplicateHeading: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: {description: "Require heading text to be unique within a document."},
    schema: [],
    messages: {duplicateHeading: "Duplicate heading \"{{text}}\": first seen on line {{line}}."},
  },
  create(context) {
    return {
      Program(node) {
        const seen = new Map<string, number>();
        for (const heading of headings(parseMd(context.sourceCode.text))) {
          const line = heading.position?.start.line ?? 0;
          const text = headingText(heading);
          const first = seen.get(text);
          if (first !== undefined) {
            context.report({
              node,
              loc: {line, column: 0},
              messageId: "duplicateHeading",
              data: {text, line: String(first)},
            });
          } else {
            seen.set(text, line);
          }
        }
      },
    };
  },
};
