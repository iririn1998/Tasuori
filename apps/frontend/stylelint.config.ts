import type { Config } from "stylelint";

export default {
  rules: {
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
} satisfies Config;
