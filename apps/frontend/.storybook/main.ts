import { defineMain } from "@storybook/react-vite/node";

// https://storybook.js.org/docs/configure
export default defineMain({
  framework: "@storybook/react-vite",
  stories: ["../src/**/*.@(mdx|stories.@(ts|tsx))"],
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y", "@storybook/addon-vitest"],
});
