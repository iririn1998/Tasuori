import { defineConfig } from "oxlint";

export default defineConfig({
  plugins: ["typescript", "oxc", "react"],
  options: {
    typeAware: true,
    denyWarnings: true,
  },
  rules: {
    "prefer-arrow-callback": "error",
    "func-style": ["error", "expression", { allowArrowFunctions: true }],
    "max-lines": ["error", { max: 100 }],
    "typescript/consistent-type-definitions": ["error", "type"],
    "react/function-component-definition": [
      "error",
      { namedComponents: "arrow-function", unnamedComponents: "arrow-function" },
    ],
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { allowConstantExport: true }],
    "react/no-multi-comp": "error",
    "react/no-unstable-nested-components": "error",
    "react/no-array-index-key": "error",
    "react/no-danger": "error",
    "react/button-has-type": "error",
    "react/hook-use-state": "error",
    "react/jsx-boolean-value": "error",
    "react/jsx-curly-brace-presence": "error",
    "react/jsx-no-useless-fragment": "error",
    "react/self-closing-comp": "error",
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            regex: "^\\.{1,2}/(?:.*/)?ui/",
            message: "ui は相対パスではなく @/ui から import してください。",
          },
          {
            regex: "^\\.{1,2}/(?:.*/)?assets/",
            message: "assets は相対パスではなく @/assets から import してください。",
          },
          {
            regex: "^(?:\\.\\./|\\./[^/]+/|@/).*\\.module\\.css$",
            message: "CSS Modules は同じ階層のファイルだけ import してください。",
          },
        ],
      },
    ],
  },
  overrides: [
    {
      files: ["src/routes/**", ".storybook/**"],
      rules: {
        "react/only-export-components": "off",
      },
    },
    {
      files: ["src/**/*.stories.tsx"],
      rules: {
        "max-lines": "off",
        "react/no-multi-comp": "off",
      },
    },
    {
      files: ["src/**/*.test.{ts,tsx}"],
      rules: {
        "max-lines": "off",
      },
    },
  ],
});
