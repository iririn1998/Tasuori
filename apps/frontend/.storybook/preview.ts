import { definePreview } from "@storybook/react-vite";
import addonA11y from "@storybook/addon-a11y";
import addonDocs from "@storybook/addon-docs";
import "destyle.css";

// アプリ（src/main.tsx）と同じグローバル CSS を読み込み、本番と同じ見た目でコンポーネントを確認できるようにする
export default definePreview({
  addons: [addonDocs(), addonA11y()],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
});
