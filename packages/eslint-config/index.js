import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export function createConfig({ tsconfigRootDir }) {
  return tseslint.config(
    { ignores: ["**/dist/**", "**/coverage/**", "**/node_modules/**", "**/.turbo/**"] },
    js.configs.recommended,
    ...tseslint.configs.strictTypeChecked,
    ...tseslint.configs.stylisticTypeChecked,
    {
      languageOptions: {
        globals: globals.node,
        parserOptions: {
          projectService: {
            allowDefaultProject: [
              "prisma.config.ts",
              // add others if you have them, e.g. "vitest.config.ts", "*.config.ts"
            ],
          },
          tsconfigRootDir,
        },
      },
      rules: {
        "@typescript-eslint/no-floating-promises": "error",
        "@typescript-eslint/no-misused-promises": "error",
        "@typescript-eslint/consistent-type-imports": [
          "error",
          { fixStyle: "inline-type-imports" },
        ],
        "@typescript-eslint/no-unused-vars": [
          "error",
          { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
        ],
      },
    },
    {
      files: ["**/*.js", "**/*.mjs", "**/*.cjs"],
      extends: [tseslint.configs.disableTypeChecked],
    },
    {
      files: ["**/test/**/*.ts"],
      rules: { "@typescript-eslint/no-non-null-assertion": "off" },
    },
  );
}
