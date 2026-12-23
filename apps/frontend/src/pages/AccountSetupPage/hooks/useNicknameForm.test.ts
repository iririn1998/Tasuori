import { act } from "react";
import { useUser } from "@clerk/react";
import { renderHook } from "@/test/renderHook.ts";
import { useNicknameForm } from "./useNicknameForm.ts";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@clerk/react", () => ({ useUser: vi.fn() }));
vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));

const mockUser = (update: () => Promise<void>) => {
  const user = { update: vi.fn(update) };
  vi.mocked(useUser).mockReturnValue({ user } as unknown as ReturnType<typeof useUser>);
  return user;
};

const submit = async (nickname: string) => {
  const { form } = renderHook(() => useNicknameForm()).current;
  await act(async () => {
    form.setFieldValue("nickname", nickname);
    await form.handleSubmit();
  });
};

beforeEach(() => {
  showSnackbar.mockClear();
});

describe("useNicknameForm", () => {
  it("前後の空白を取り除いたユーザー名を設定する", async () => {
    const user = mockUser(async () => {});
    await submit(" たす おり ");

    expect(user.update).toHaveBeenCalledExactlyOnceWith({ firstName: "たす おり" });
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it("ユーザー名を設定できなければ、エラーを伝える", async () => {
    mockUser(async () => {
      throw new Error("network");
    });
    await submit("たすおり");

    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "error",
      message: "ユーザー名を設定できませんでした。時間をおいて再度お試しください。",
    });
  });
});
