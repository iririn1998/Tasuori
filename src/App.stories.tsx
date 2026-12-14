import preview from "../.storybook/preview.ts";
import App from "./App.tsx";

const meta = preview.meta({
  component: App,
});

export const Default = meta.story();
