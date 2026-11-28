import js from "@eslint/js";
import {defineConfig} from "eslint/config";
import tseslint from "typescript-eslint";
import personal, {mdParser} from "./index.ts";

export default defineConfig([
  {
    files: ["**/*.ts"],
    plugins: {js},
    ...js.configs.recommended,
  },
  ...tseslint.configs.recommendedTypeChecked.map((config) => ({...config, files: ["**/*.ts"]})),
  {
    files: ["**/*.ts"],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
        project: ["./tsconfig.json"],
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ["**/*.ts"],
    plugins: {"@rprtr258": personal},
    rules: {
      "@rprtr258/no-unused-class-members": "error",
      "@rprtr258/comment-hygiene": "error",
      "@typescript-eslint/array-type": "error",
      "@rprtr258/no-boolean-literal-compare": "error",
      "@rprtr258/no-restating-comments": "error",
      "@rprtr258/no-import-cycles": "error",
    },
  },
  {
    files: ["**/*.md"],
    plugins: {"@rprtr258": personal},
    languageOptions: {parser: mdParser},
    rules: {"@rprtr258/comment-hygiene": ["error", {prose: true}]},
  },
]);
