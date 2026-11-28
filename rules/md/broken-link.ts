import {existsSync} from "node:fs";
import {dirname, resolve} from "node:path";
import type {Rule} from "eslint";
import {collectLinks, parseMd} from "./ast.ts";

export const brokenLink: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: {description: "Require relative links and images to resolve to existing files."},
    schema: [],
    messages: {brokenLink: "Broken link: {{url}} resolves to no file."},
  },
  create(context) {
    return {
      Program(node) {
        const fileDir = dirname(context.filename);
        for (const {url, line} of collectLinks(parseMd(context.sourceCode.text))) {
          // empty urls are empty-link-url's subject; scheme-ful urls and in-page anchors are not filesystem paths
          if (url === "" || /^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("#")) {
            continue;
          }
          const path = url.replace(/#.*$/, "");
          if (!existsSync(resolve(fileDir, path)) && !existsSync(resolve(context.cwd, path))) {
            context.report({
              node,
              loc: {line, column: 0},
              messageId: "brokenLink",
              data: {url},
            });
          }
        }
      },
    };
  },
};
