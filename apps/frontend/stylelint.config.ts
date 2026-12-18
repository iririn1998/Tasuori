import type { Config } from "stylelint";

const colorMessage = (value: string) =>
  `${value} は使わず、var(--color-text) のように tokens.css の色のトークンで指定してください。`;

export default {
  extends: ["@elecdeer/stylelint-rscss/config"],
  plugins: ["stylelint-use-nesting"],
  rules: {
    "csstools/use-nesting": "always",
    "selector-nested-pattern": [
      "^(?!&\\s*[>+~])",
      {
        splitList: true,
        message: "結合子の前の & は省略し、> .element のように書いてください。",
      },
    ],
    "unit-disallowed-list": [
      ["px", "rem", "em"],
      {
        message: (unit: string) =>
          `${unit} は使わず、var(--space-8) のように tokens.css のトークンで指定してください。`,
      },
    ],
    "color-no-hex": [true, { message: colorMessage }],
    "color-named": ["never", { message: colorMessage }],
    "function-disallowed-list": [
      [
        "rgb",
        "rgba",
        "hsl",
        "hsla",
        "hwb",
        "lab",
        "lch",
        "oklab",
        "oklch",
        "color",
        "color-mix",
        "light-dark",
      ],
      { message: (name: string) => colorMessage(`${name}()`) },
    ],
    "property-disallowed-list": [
      [
        "font-family",
        "font-size",
        "font-weight",
        "font-style",
        "font-variant",
        "font-stretch",
        "font-width",
        "line-height",
      ],
      {
        message: (property: string) =>
          `${property} は使わず、font: var(--font-body) のように font のトークンで指定してください。`,
      },
    ],
    "declaration-property-value-allowed-list": [
      { font: [/^var\(--font-(?!family-|size-|weight-)[a-z-]+\)$/] },
      {
        message: (_property: string, value: string) =>
          `font: ${value} は使えません。font: var(--font-body) のように font のトークンで指定してください。`,
      },
    ],
  },
  overrides: [
    {
      files: ["src/styles/tokens.css"],
      rules: {
        "unit-disallowed-list": null,
        "color-no-hex": null,
        "color-named": null,
        "function-disallowed-list": null,
      },
    },
  ],
} satisfies Config;
