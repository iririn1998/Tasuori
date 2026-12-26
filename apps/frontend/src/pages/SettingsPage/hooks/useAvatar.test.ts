import { act } from "react";
import type { UserResource } from "@clerk/react/types";
import { renderHook } from "@/test/renderHook.ts";
import { useAvatar } from "./useAvatar.ts";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));

const image = new File(["image"], "avatar.png", { type: "image/png" });

const createUser = (setProfileImage: () => Promise<void>) =>
  ({ setProfileImage: vi.fn(setProfileImage) }) as unknown as UserResource;

const succeed = async () => {};
const fail = async () => {
  throw new Error("network");
};

beforeEach(() => {
  showSnackbar.mockClear();
});

describe("changeAvatar", () => {
  it("選んだ画像を保存する", async () => {
    const user = createUser(succeed);
    const result = renderHook(() => useAvatar(user));
    await act(() => result.current.changeAvatar(image));

    expect(user.setProfileImage).toHaveBeenCalledExactlyOnceWith({ file: image });
    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "success",
      message: "アイコン画像を変更しました。",
    });
    expect(result.current.isChanging).toBe(false);
  });

  it("対応していない形式なら、保存せずにエラーを伝える", async () => {
    const user = createUser(succeed);
    const result = renderHook(() => useAvatar(user));
    const file = new File(["pdf"], "avatar.pdf", { type: "application/pdf" });
    await act(() => result.current.changeAvatar(file));

    expect(user.setProfileImage).not.toHaveBeenCalled();
    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "error",
      message: "PNG・JPEG・GIF・WebP の画像を選んでください。",
    });
  });

  it("保存できなければ、エラーを伝えて再び選べるようにする", async () => {
    const result = renderHook(() => useAvatar(createUser(fail)));
    await act(() => result.current.changeAvatar(image));

    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "error",
      message:
        "アイコン画像を変更できませんでした。別の画像を選ぶか、時間をおいて再度お試しください。",
    });
    expect(result.current.isChanging).toBe(false);
  });
});

describe("removeAvatar", () => {
  it("画像を削除する", async () => {
    const user = createUser(succeed);
    const result = renderHook(() => useAvatar(user));
    await act(() => result.current.removeAvatar());

    expect(user.setProfileImage).toHaveBeenCalledExactlyOnceWith({ file: null });
    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "success",
      message: "アイコン画像を削除しました。",
    });
    expect(result.current.isRemoving).toBe(false);
  });

  it("削除できなければ、エラーを伝えて再び削除できるようにする", async () => {
    const result = renderHook(() => useAvatar(createUser(fail)));
    await act(() => result.current.removeAvatar());

    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "error",
      message: "アイコン画像を削除できませんでした。時間をおいて再度お試しください。",
    });
    expect(result.current.isRemoving).toBe(false);
  });
});
