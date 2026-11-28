import type {Rule} from "eslint";
import {collectLinks, parseMd} from "./ast.ts";

export const emptyLinkUrl: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: {description: "Require links and images to have a non-empty url."},
    schema: [],
    messages: {emptyLinkUrl: "Link has an empty url."},
  },
  create(context) {
    return {
      Program(node) {
        for (const {url, line} of collectLinks(parseMd(context.sourceCode.text))) {
          if (url === "") {
            context.report({
              node,
              loc: {line, column: 0},
              messageId: "emptyLinkUrl",
            });
          }
        }
      },
    };
  },
};
