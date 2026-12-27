import { useState } from "react";
import { useUser } from "@clerk/react";
import { expect, fn, mocked, waitFor } from "storybook/test";
import preview from "../../../.storybook/preview.tsx";
import { SettingsPage } from "./index.tsx";

type UserValue = ReturnType<typeof useUser>;

const createAvatarUrl = (color: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="${color}"/></svg>`,
  )}`;

const DEFAULT_AVATAR_URL = createAvatarUrl("#858ba3");
const AVATAR_URL = createAvatarUrl("#6863f4");
const CHANGED_AVATAR_URL = createAvatarUrl("#22c7ac");

const image = new File(["image"], "avatar.png", { type: "image/png" });

const update = fn();

type MockUserOptions = {
  hasImage?: boolean;
  save?: () => Promise<void>;
};

const mockUser = ({ hasImage = true, save = () => Promise.resolve() }: MockUserOptions = {}) => {
  update.mockImplementation(save);

  mocked(useUser).mockImplementation(() => {
    const [imageUrl, setImageUrl] = useState(hasImage ? AVATAR_URL : DEFAULT_AVATAR_URL);

    return {
      isLoaded: true,
      isSignedIn: true,
      user: {
        firstName: "たすおり",
        imageUrl,
        hasImage: imageUrl !== DEFAULT_AVATAR_URL,
        update,
        setProfileImage: async ({ file }: { file: File | null }) => {
          await save();
          setImageUrl(file ? CHANGED_AVATAR_URL : DEFAULT_AVATAR_URL);
        },
      },
    } as unknown as UserValue;
  });
};

const getFileInput = (canvasElement: HTMLElement) =>
  canvasElement.querySelector<HTMLInputElement>('input[type="file"]')!;

const meta = preview.meta({
  component: SettingsPage,
  beforeEach: () => {
    mockUser();
  },
});

export const Default = meta.story({
  name: "今のアイコン画像とユーザー名を表示する",
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("heading", { level: 1, name: "アカウント設定" }),
    ).toBeVisible();
    await expect(canvas.getByRole("img", { name: "現在のアイコン画像" })).toHaveAttribute(
      "src",
      AVATAR_URL,
    );
    await expect(canvas.getByRole("button", { name: "画像を変更" })).toHaveAccessibleDescription(
      "PNG・JPEG・GIF・WebP、10MB まで",
    );
    await expect(canvas.getByRole("button", { name: "画像を削除" })).toBeVisible();
    await expect(canvas.getByLabelText("ユーザー名")).toHaveValue("たすおり");
  },
});

export const WithoutImage = meta.story({
  name: "画像を設定していなければ、削除ボタンを表示しない",
  beforeEach: () => {
    mockUser({ hasImage: false });
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("button", { name: "画像を変更" })).toBeVisible();
    await expect(canvas.queryByRole("button", { name: "画像を削除" })).not.toBeInTheDocument();
  },
});

export const ChangeAvatar = meta.story({
  name: "画像を選ぶと、すぐに保存して表示を変える",
  beforeEach: () => {
    mockUser({ hasImage: false });
  },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const button = await canvas.findByRole("button", { name: "画像を変更" });
    const input = getFileInput(canvasElement);
    const handleOpen = fn((event: Event) => event.preventDefault());
    input.addEventListener("click", handleOpen, { once: true });
    await userEvent.click(button);
    await expect(handleOpen).toHaveBeenCalledOnce();

    await userEvent.upload(input, image);
    await expect(await canvas.findByRole("status")).toHaveTextContent(
      "アイコン画像を変更しました。",
    );
    await expect(canvas.getByRole("img", { name: "現在のアイコン画像" })).toHaveAttribute(
      "src",
      CHANGED_AVATAR_URL,
    );
    await expect(canvas.getByRole("button", { name: "画像を削除" })).toBeEnabled();
  },
});

export const ChangingAvatar = meta.story({
  name: "画像の保存中は処理中と表示し、画像の変更と削除をできないようにする",
  beforeEach: () => {
    mockUser({ save: () => new Promise(() => {}) });
  },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await canvas.findByRole("button", { name: "画像を変更" });
    const input = getFileInput(canvasElement);
    await userEvent.upload(input, image);
    await expect(await canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "画像を削除" })).toBeDisabled();

    const handleOpen = fn();
    input.addEventListener("click", handleOpen);
    await userEvent.click(canvas.getByRole("button", { name: /画像を変更/ }));
    await expect(handleOpen).not.toHaveBeenCalled();
  },
});

export const RemoveAvatar = meta.story({
  name: "画像を削除すると初期アイコンに戻し、フォーカスを変更ボタンへ移す",
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "画像を削除" }));
    await waitFor(() =>
      expect(canvas.queryByRole("button", { name: "画像を削除" })).not.toBeInTheDocument(),
    );
    await expect(canvas.getByRole("img", { name: "現在のアイコン画像" })).toHaveAttribute(
      "src",
      DEFAULT_AVATAR_URL,
    );
    await expect(canvas.getByRole("button", { name: "画像を変更" })).toHaveFocus();
  },
});

let finishRemoving: () => void;

export const EditWhileRemovingAvatar = meta.story({
  name: "画像の削除中にユーザー名の入力へ移っていたら、フォーカスを動かさない",
  beforeEach: () => {
    mockUser({
      save: () =>
        new Promise((resolve) => {
          finishRemoving = resolve;
        }),
    });
  },
  play: async ({ canvas, userEvent }) => {
    const removeButton = await canvas.findByRole("button", { name: "画像を削除" });
    await userEvent.click(removeButton);
    await expect(await canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
    await expect(removeButton).toHaveFocus();

    await userEvent.click(canvas.getByLabelText("ユーザー名"));
    finishRemoving();
    await waitFor(() => expect(removeButton).not.toBeInTheDocument());
    await expect(canvas.getByLabelText("ユーザー名")).toHaveFocus();
  },
});

export const SavingNickname = meta.story({
  name: "ユーザー名の保存中は、処理中と表示する",
  beforeEach: () => {
    mockUser({ save: () => new Promise(() => {}) });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByLabelText("ユーザー名"), "2");
    await userEvent.click(canvas.getByRole("button", { name: "保存する" }));
    await expect(await canvas.findByRole("progressbar", { name: "処理中" })).toBeVisible();
    await expect(update).toHaveBeenCalledExactlyOnceWith({ firstName: "たすおり2" });
  },
});

export const ValidationError = meta.story({
  name: "ユーザー名が空なら、エラーを表示して保存しない",
  play: async ({ canvas, userEvent }) => {
    await userEvent.clear(await canvas.findByLabelText("ユーザー名"));
    await userEvent.click(canvas.getByRole("button", { name: "保存する" }));
    await expect(canvas.getByText("ユーザー名を入力してください。")).toBeVisible();
    await expect(update).not.toHaveBeenCalled();
  },
});
