import { act } from "react";
import type { UserResource } from "@clerk/react/types";
import { renderHook } from "@/test/renderHook.ts";
import { useNicknameForm } from "./useNicknameForm.ts";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));

const createUser = (update: () => Promise<void>) =>
  ({ firstName: "たすおり", update: vi.fn(update) }) as unknown as UserResource;

const submit = async (user: UserResource, nickname: string) => {
  const { form } = renderHook(() => useNicknameForm(user)).current;
  await act(async () => {
    form.setFieldValue("nickname", nickname);
    await form.handleSubmit();
  });
};

beforeEach(() => {
  showSnackbar.mockClear();
});

describe("useNicknameForm", () => {
  it("今のユーザー名を初期値にする", () => {
    const { form } = renderHook(() => useNicknameForm(createUser(async () => {}))).current;
    expect(form.state.values).toEqual({ nickname: "たすおり" });
  });

  it("前後の空白を取り除いたユーザー名を保存する", async () => {
    const user = createUser(async () => {});
    await submit(user, " おり たす ");

    expect(user.update).toHaveBeenCalledExactlyOnceWith({ firstName: "おり たす" });
    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "success",
      message: "ユーザー名を保存しました。",
    });
  });

  it("ユーザー名を保存できなければ、エラーを伝える", async () => {
    const user = createUser(async () => {
      throw new Error("network");
    });
    await submit(user, "おりたす");

    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "error",
      message: "ユーザー名を保存できませんでした。時間をおいて再度お試しください。",
    });
  });
});
