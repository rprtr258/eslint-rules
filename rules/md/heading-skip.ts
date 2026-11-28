import type {Rule} from "eslint";
import type {Heading} from "mdast";
import {headings, parseMd} from "./ast.ts";

export const headingSkip: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: {description: "Require heading levels to increase by at most one at a time."},
    schema: [],
    messages: {headingSkip: "Heading level jumps from h{{from}} to h{{to}}."},
  },
  create(context) {
    return {
      Program(node) {
        let previous: Heading | undefined;
        for (const heading of headings(parseMd(context.sourceCode.text))) {
          const line = heading.position?.start.line ?? 0;
          if (previous !== undefined && heading.depth - previous.depth > 1) {
            context.report({
              node,
              loc: {line, column: 0},
              messageId: "headingSkip",
              data: {from: String(previous.depth), to: String(heading.depth)},
            });
          }
          previous = heading;
        }
      },
    };
  },
};
