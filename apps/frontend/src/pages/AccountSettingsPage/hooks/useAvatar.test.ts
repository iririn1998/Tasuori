import { act } from "react";
import { useUser } from "@clerk/react";
import { renderHook } from "@/test/renderHook.ts";
import { useAvatar } from "./useAvatar.ts";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@clerk/react", () => ({ useUser: vi.fn() }));
vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));

const ok = async () => {};
const fail = async () => {
  throw new Error("network");
};
const pending = () => new Promise<void>(() => {});

const mockUser = (setProfileImage: () => Promise<void> = ok) => {
  const user = {
    imageUrl: "https://example.com/avatar.png",
    hasImage: true,
    setProfileImage: vi.fn(setProfileImage),
  };
  vi.mocked(useUser).mockReturnValue({ user } as unknown as ReturnType<typeof useUser>);
  return user;
};

const image = new File(["image"], "avatar.png", { type: "image/png" });

const expectSnackbar = (status: "success" | "error", message: string) => {
  expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({ status, message });
};

beforeEach(() => {
  showSnackbar.mockClear();
});

describe("useAvatar", () => {
  it("今のアイコンと、画像を設定しているかどうかを返す", () => {
    mockUser();
    const result = renderHook(() => useAvatar());

    expect(result.current.imageUrl).toBe("https://example.com/avatar.png");
    expect(result.current.hasImage).toBe(true);
  });

  it("ユーザー情報がなければ、画像を設定していないものとして扱う", () => {
    vi.mocked(useUser).mockReturnValue({ isLoaded: true, isSignedIn: false, user: null });
    const result = renderHook(() => useAvatar());

    expect(result.current.imageUrl).toBeUndefined();
    expect(result.current.hasImage).toBe(false);
  });

  it("選んだ画像をアイコンに設定し、変更したことを伝える", async () => {
    const user = mockUser();
    const result = renderHook(() => useAvatar());
    await act(() => result.current.upload(image));

    expect(user.setProfileImage).toHaveBeenCalledExactlyOnceWith({ file: image });
    expectSnackbar("success", "アイコンを変更しました。");
    expect(result.current.isUploading).toBe(false);
  });

  it("対応していないファイルなら、アイコンに設定せずエラーを伝える", async () => {
    const user = mockUser();
    const result = renderHook(() => useAvatar());
    await act(() => result.current.upload(new File([], "a.pdf", { type: "application/pdf" })));

    expect(user.setProfileImage).not.toHaveBeenCalled();
    expectSnackbar("error", "JPEG・PNG・GIF・WebP の画像を選択してください。");
  });

  it("アイコンを変更できなければ、エラーを伝えて再び変更できるようにする", async () => {
    mockUser(fail);
    const result = renderHook(() => useAvatar());
    await act(() => result.current.upload(image));

    expectSnackbar("error", "アイコンを変更できませんでした。時間をおいて再度お試しください。");
    expect(result.current.isUploading).toBe(false);
  });

  it("アイコンの画像を削除し、削除したことを伝える", async () => {
    const user = mockUser();
    const result = renderHook(() => useAvatar());
    await act(() => result.current.remove());

    expect(user.setProfileImage).toHaveBeenCalledExactlyOnceWith({ file: null });
    expectSnackbar("success", "アイコンの画像を削除しました。");
    expect(result.current.isRemoving).toBe(false);
  });

  it("アイコンの画像を削除できなければ、エラーを伝えて再び削除できるようにする", async () => {
    mockUser(fail);
    const result = renderHook(() => useAvatar());
    await act(() => result.current.remove());

    expectSnackbar(
      "error",
      "アイコンの画像を削除できませんでした。時間をおいて再度お試しください。",
    );
    expect(result.current.isRemoving).toBe(false);
  });

  it("変更中と削除中を区別する", async () => {
    mockUser(pending);
    const uploading = renderHook(() => useAvatar());
    await act(async () => void uploading.current.upload(image));
    const removing = renderHook(() => useAvatar());
    await act(async () => void removing.current.remove());

    expect(uploading.current).toMatchObject({ isUploading: true, isRemoving: false });
    expect(removing.current).toMatchObject({ isUploading: false, isRemoving: true });
  });
});
