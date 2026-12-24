import { useUser } from "@clerk/react";
import type { StoryContext } from "@storybook/react-vite";
import { expect, fn, mocked } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { AccountSettingsPage } from "./index.tsx";

type UserValue = ReturnType<typeof useUser>;

type PlayContext = Pick<StoryContext, "canvas" | "canvasElement" | "userEvent">;

const AVATAR_URL = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#6863f4"/></svg>',
)}`;

const ok = () => Promise.resolve();
const fail = () => Promise.reject(new Error("network"));
const pending = () => new Promise<void>(() => {});

const mockUser = ({
  hasImage = true,
  update = fn(ok),
  setProfileImage = fn(ok),
}: {
  hasImage?: boolean;
  update?: () => Promise<void>;
  setProfileImage?: () => Promise<void>;
} = {}) => {
  mocked(useUser).mockReturnValue({
    isLoaded: true,
    isSignedIn: true,
    user: { firstName: "たすおり", imageUrl: AVATAR_URL, hasImage, update, setProfileImage },
  } as unknown as UserValue);
};

const submitNickname = async ({ canvas, userEvent }: PlayContext, nickname: string) => {
  const field = await canvas.findByLabelText("ユーザー名");
  await userEvent.clear(field);
  if (nickname) {
    await userEvent.type(field, nickname);
  }
  await userEvent.click(canvas.getByRole("button", { name: "変更する" }));
};

const selectFile = async ({ canvas, canvasElement, userEvent }: PlayContext, file: File) => {
  await canvas.findByRole("button", { name: "画像を選択" });
  await userEvent.upload(
    canvasElement.querySelector<HTMLInputElement>('input[type="file"]')!,
    file,
  );
};

const image = new File(["image"], "avatar.png", { type: "image/png" });

const meta = preview.meta({
  component: AccountSettingsPage,
  beforeEach: () => {
    mockUser();
  },
});

export const Default = meta.story({
  name: "今のアイコンとユーザー名を表示する",
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "ユーザー情報の変更" })).toBeVisible();
    await expect(canvas.getByRole("presentation")).toHaveAttribute("src", AVATAR_URL);
    await expect(canvas.getByRole("group", { name: "アイコン" })).toHaveAccessibleDescription(
      "JPEG・PNG・GIF・WebP（10 MB まで）",
    );
    await expect(canvas.getByLabelText("ユーザー名")).toHaveValue("たすおり");
  },
});

export const NicknamePending = meta.story({
  name: "ユーザー名の変更中は、処理中と表示する",
  beforeEach: () => {
    mockUser({ update: fn(pending) });
  },
  play: async (context) => {
    await submitNickname(context, "新しい名前");
    await expect(await context.canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
  },
});

export const NicknameChanged = meta.story({
  name: "ユーザー名を変更したら、変更したことを表示する",
  play: async (context) => {
    await submitNickname(context, "新しい名前");
    await expect(await context.canvas.findByRole("status")).toHaveTextContent(
      "ユーザー名を変更しました。",
    );
    const { user } = mocked(useUser)();
    await expect(user?.update).toHaveBeenCalledExactlyOnceWith({ firstName: "新しい名前" });
  },
});

export const NicknameError = meta.story({
  name: "ユーザー名を変更できなければ、エラーを表示する",
  beforeEach: () => {
    mockUser({ update: fn(fail) });
  },
  play: async (context) => {
    await submitNickname(context, "新しい名前");
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "ユーザー名を変更できませんでした。時間をおいて再度お試しください。",
    );
  },
});

export const NicknameValidationError = meta.story({
  name: "ユーザー名が空なら、エラーを表示して変更しない",
  play: async (context) => {
    await submitNickname(context, "");
    await expect(context.canvas.getByText("ユーザー名を入力してください。")).toBeVisible();
    const { user } = mocked(useUser)();
    await expect(user?.update).not.toHaveBeenCalled();
  },
});

export const AvatarChanged = meta.story({
  name: "画像を選ぶとアイコンに設定し、変更したことを表示する",
  play: async (context) => {
    await selectFile(context, image);
    await expect(await context.canvas.findByRole("status")).toHaveTextContent(
      "アイコンを変更しました。",
    );
    const { user } = mocked(useUser)();
    await expect(user?.setProfileImage).toHaveBeenCalledExactlyOnceWith({ file: image });
  },
});

export const AvatarUploading = meta.story({
  name: "アイコンの変更中は処理中と表示し、画像を削除できないようにする",
  beforeEach: () => {
    mockUser({ setProfileImage: fn(pending) });
  },
  play: async (context) => {
    await selectFile(context, image);
    await expect(await context.canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
    await expect(context.canvas.getByRole("button", { name: "画像を削除" })).toBeDisabled();
  },
});

export const AvatarValidationError = meta.story({
  name: "10 MB を超える画像を選んだら、エラーを表示してアイコンに設定しない",
  play: async (context) => {
    const largeImage = new File([new Uint8Array(10 * 1024 * 1024 + 1)], "avatar.png", {
      type: "image/png",
    });
    await selectFile(context, largeImage);
    await expect(await context.canvas.findByRole("alert")).toHaveTextContent(
      "画像は 10 MB 以内のものを選択してください。",
    );
    const { user } = mocked(useUser)();
    await expect(user?.setProfileImage).not.toHaveBeenCalled();
  },
});

export const AvatarRemoved = meta.story({
  name: "アイコンの画像を削除したら、削除したことを表示する",
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "画像を削除" }));
    await expect(await canvas.findByRole("status")).toHaveTextContent(
      "アイコンの画像を削除しました。",
    );
    const { user } = mocked(useUser)();
    await expect(user?.setProfileImage).toHaveBeenCalledExactlyOnceWith({ file: null });
  },
});

export const AvatarRemoving = meta.story({
  name: "アイコンの画像の削除中は処理中と表示し、画像を選べないようにする",
  beforeEach: () => {
    mockUser({ setProfileImage: fn(pending) });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "画像を削除" }));
    await expect(await canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "画像を選択" })).toBeDisabled();
  },
});

export const WithoutAvatarImage = meta.story({
  name: "画像を設定していなければ、削除ボタンを表示しない",
  beforeEach: () => {
    mockUser({ hasImage: false });
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("button", { name: "画像を選択" })).toBeVisible();
    await expect(canvas.queryByRole("button", { name: "画像を削除" })).not.toBeInTheDocument();
  },
});
