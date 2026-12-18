import type { StoryContext } from "@storybook/react-vite";
import { spyOn } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { LoginPage } from "./index.tsx";

const meta = preview.meta({
  component: LoginPage,
  parameters: { layout: "fullscreen" },
});

const submitCredentials = async ({ canvas, userEvent }: StoryContext) => {
  await userEvent.type(canvas.getByLabelText("メールアドレス"), "user@example.com");
  await userEvent.type(canvas.getByLabelText("パスワード"), "password123");
  await userEvent.click(canvas.getByRole("button", { name: "ログイン" }));
};

export const Default = meta.story();

export const Pending = meta.story({
  beforeEach: () => {
    spyOn(globalThis, "fetch").mockReturnValue(new Promise(() => {}));
  },
  play: submitCredentials,
});

export const WithError = meta.story({
  beforeEach: () => {
    spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 401 }));
  },
  play: submitCredentials,
});
