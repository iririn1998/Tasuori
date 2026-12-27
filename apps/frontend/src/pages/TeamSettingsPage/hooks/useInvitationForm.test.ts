import { act } from "react";
import { ApiError } from "@/api/requestApi.ts";
import { queryClient } from "@/queryClient.ts";
import { renderHook } from "@/test/renderHook.ts";
import { createInvitation } from "../api/invitations.ts";
import { useInvitationForm } from "./useInvitationForm.ts";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));
vi.mock("../api/invitations.ts", () => ({ createInvitation: vi.fn() }));

const membersKey = ["workspaces", "workspace-1", "members"];

const submit = async (email: string) => {
  const result = renderHook(() => useInvitationForm("workspace-1"));
  await act(async () => {
    result.current.form.setFieldValue("email", email);
    await result.current.form.handleSubmit();
  });
  return result.current;
};

const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");

beforeEach(() => {
  invalidateQueries.mockResolvedValue();
});

afterEach(() => {
  vi.resetAllMocks();
});

describe("useInvitationForm", () => {
  it("整えたアドレスを招待し、入力を空に戻して、相手に伝えるよう案内する", async () => {
    const { form, isPending } = await submit(" tanaka@example.com ");

    expect(createInvitation).toHaveBeenCalledExactlyOnceWith("workspace-1", "tanaka@example.com");
    expect(form.state.values.email).toBe("");
    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "success",
      message: "招待しました。招待メールは送られないので、相手に直接伝えてください。",
    });
    expect(invalidateQueries).toHaveBeenCalledExactlyOnceWith({
      queryKey: membersKey,
    });
    expect(isPending).toBe(false);
  });

  it("入力が正しくなければ、招待しない", async () => {
    await submit("tanaka");

    expect(createInvitation).not.toHaveBeenCalled();
  });

  it.each([
    ["ALREADY_MEMBER", "このメールアドレスの人は、すでにチームに参加しています。"],
    ["ALREADY_INVITED", "このメールアドレスは、すでに招待しています。"],
    ["SEATS_FULL", "チームの定員に達しているため、招待できません。"],
  ])("%s で断られたら、理由を伝えてメンバーと招待を取り直す", async (code, message) => {
    vi.mocked(createInvitation).mockRejectedValue(new ApiError(409, code));
    const { form } = await submit("tanaka@example.com");

    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({ status: "error", message });
    expect(form.state.values.email).toBe("tanaka@example.com");
    expect(invalidateQueries).toHaveBeenCalledExactlyOnceWith({
      queryKey: membersKey,
    });
  });

  it("チームから外れていたら、所属チームの一覧から取り直す", async () => {
    vi.mocked(createInvitation).mockRejectedValue(new ApiError(404));
    await submit("tanaka@example.com");

    expect(invalidateQueries).toHaveBeenCalledExactlyOnceWith({
      queryKey: ["workspaces"],
    });
  });

  it.each([
    [new ApiError(429), "招待する回数が多すぎます。時間をおいて再度お試しください。"],
    [new ApiError(500), "招待できませんでした。時間をおいて再度お試しください。"],
    [new TypeError("Failed to fetch"), "招待できませんでした。時間をおいて再度お試しください。"],
  ])("招待できなければ（%o）、理由を伝えて入力を残す", async (error, message) => {
    vi.mocked(createInvitation).mockRejectedValue(error);
    const { form } = await submit("tanaka@example.com");

    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({ status: "error", message });
    expect(form.state.values.email).toBe("tanaka@example.com");
    expect(invalidateQueries).not.toHaveBeenCalled();
  });
});
