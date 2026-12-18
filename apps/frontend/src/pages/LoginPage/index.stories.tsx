import preview from "../../../.storybook/preview.tsx";
import { LoginPage } from "./index.tsx";

const meta = preview.meta({
  component: LoginPage,
  parameters: { layout: "fullscreen" },
});

export const Default = meta.story();
