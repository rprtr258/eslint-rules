import type {Rule} from "eslint";
import {headings, parseMd} from "./ast.ts";

export const missingH1: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: {description: "Require the document to contain an H1 heading."},
    schema: [],
    messages: {missingH1: "Document has no H1 heading."},
  },
  create(context) {
    return {
      Program(node) {
        const hs = headings(parseMd(context.sourceCode.text));
        if (!hs.some(heading => heading.depth === 1)) {
          context.report({
            node,
            loc: {line: hs[0]?.position?.start.line ?? 1, column: 0},
            messageId: "missingH1",
          });
        }
      },
    };
  },
};
