import {parse as yamlParse} from "yaml";
import type {Rule} from "eslint";
import {parseMd} from "./ast.ts";

export const invalidYaml: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: {description: "Require frontmatter to be parseable YAML."},
    schema: [],
    messages: {invalidYaml: "Invalid frontmatter YAML: {{detail}}"},
  },
  create(context) {
    return {
      Program(node) {
        const yamlNode = parseMd(context.sourceCode.text).children.find(node => node.type === "yaml");
        if (yamlNode === undefined) {
          return;
        }
        try {
          yamlParse(yamlNode.value);
        } catch (error) {
          // yaml errors embed a source excerpt after the first line; keep the message single-line for output
          const detail = (error instanceof Error ? error.message : String(error)).split("\n")[0];
          context.report({
            node,
            loc: {line: yamlNode.position?.start.line ?? 1, column: 0},
            messageId: "invalidYaml",
            data: {detail},
          });
        }
      },
    };
  },
};
