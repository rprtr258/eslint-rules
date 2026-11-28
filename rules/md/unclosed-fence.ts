import type {Rule} from "eslint";

export const unclosedFence: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: {description: "Require every code fence to be closed."},
    schema: [],
    messages: {unclosedFence: "Code fence is opened but never closed."},
  },
  create(context) {
    return {
      Program(node) {
        // Line-wise like the md repo's linter: remark parses an unclosed fence as a code block running to EOF, which is indistinguishable from a closed one in the AST.
        let fence: {char: string, length: number, line: number} | undefined;
        for (const [i, line] of context.sourceCode.text.split("\n").entries()) {
          const open = line.match(/^ {0,3}(`{3,}|~{3,})/);
          if (fence === undefined) {
            if (open !== null) {
              const info = line.slice(open[0].length);
              // backtick fences cannot have backticks in the info string (CommonMark), so those are inline code, not openers
              if (!open[1].startsWith("`") || !info.includes("`")) {
                fence = {char: open[1][0], length: open[1].length, line: i + 1};
              }
            }
          } else if (new RegExp(`^ {0,3}\\${fence.char}{${fence.length},}\\s*$`).test(line)) {
            fence = undefined;
          }
        }
        if (fence !== undefined) {
          context.report({
            node,
            loc: {line: fence.line, column: 0},
            messageId: "unclosedFence",
          });
        }
      },
    };
  },
};
