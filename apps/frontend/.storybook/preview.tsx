import { definePreview } from "@storybook/react-vite";
import addonA11y from "@storybook/addon-a11y";
import addonDocs from "@storybook/addon-docs";
import "destyle.css";
import "../src/styles/global.css";
import { I18nProvider } from "react-aria-components";

export default definePreview({
  addons: [addonDocs(), addonA11y()],
  decorators: [
    (Story) => (
      <I18nProvider locale="ja-JP">
        <Story />
      </I18nProvider>
    ),
  ],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
});
