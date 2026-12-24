import { act } from "react";
import { useUser } from "@clerk/react";
import { renderHook } from "@/test/renderHook.ts";
import { useNicknameForm } from "./useNicknameForm.ts";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@clerk/react", () => ({ useUser: vi.fn() }));
vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));

const mockUser = ({
  firstName = "たすおり",
  update = async () => {},
}: { firstName?: string | null; update?: () => Promise<void> } = {}) => {
  const user = { firstName, update: vi.fn(update) };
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
  it.each([
    ["設定済みなら、今のユーザー名", "たすおり", "たすおり"],
    ["未設定なら、空", null, ""],
  ])("ユーザー名が%sを初期値にする", (_, firstName, nickname) => {
    mockUser({ firstName });
    const { form } = renderHook(() => useNicknameForm()).current;

    expect(form.state.values).toEqual({ nickname });
  });

  it("前後の空白を取り除いたユーザー名に変更し、変更したことを伝える", async () => {
    const user = mockUser();
    await submit(" 新しい 名前 ");

    expect(user.update).toHaveBeenCalledExactlyOnceWith({ firstName: "新しい 名前" });
    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "success",
      message: "ユーザー名を変更しました。",
    });
  });

  it("ユーザー名を変更できなければ、エラーを伝える", async () => {
    mockUser({
      update: async () => {
        throw new Error("network");
      },
    });
    await submit("新しい名前");

    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "error",
      message: "ユーザー名を変更できませんでした。時間をおいて再度お試しください。",
    });
  });
});
