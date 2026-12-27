import { act } from "react";
import { ApiError } from "@/api/requestApi.ts";
import { queryClient } from "@/queryClient.ts";
import { renderHook } from "@/test/renderHook.ts";
import { cancelInvitation } from "../api/invitations.ts";
import { useCancelInvitation } from "./useCancelInvitation.ts";

const showSnackbar = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));
vi.mock("../api/invitations.ts", () => ({ cancelInvitation: vi.fn() }));

const cancel = async () => {
  const result = renderHook(() => useCancelInvitation("workspace-1", "invitation-1"));
  await act(() => result.current.cancel());
  expect(result.current.isCanceling).toBe(false);
};

const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");

beforeEach(() => {
  invalidateQueries.mockResolvedValue();
});

afterEach(() => {
  vi.resetAllMocks();
});

describe("useCancelInvitation", () => {
  it("招待を取り消し、メンバーと招待を取り直す", async () => {
    await cancel();

    expect(cancelInvitation).toHaveBeenCalledExactlyOnceWith("workspace-1", "invitation-1");
    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "success",
      message: "招待を取り消しました。",
    });
    expect(invalidateQueries).toHaveBeenCalledExactlyOnceWith({
      queryKey: ["workspaces", "workspace-1", "members"],
    });
  });

  it("招待がもうなければ、そのことを伝えて、所属チームの一覧から取り直す", async () => {
    vi.mocked(cancelInvitation).mockRejectedValue(new ApiError(404));
    await cancel();

    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "error",
      message: "この招待は、すでに参加されたか、取り消されたか、期限が切れています。",
    });
    expect(invalidateQueries).toHaveBeenCalledExactlyOnceWith({
      queryKey: ["workspaces"],
    });
  });

  it("取り消せなければ、理由を伝える", async () => {
    vi.mocked(cancelInvitation).mockRejectedValue(new ApiError(500));
    await cancel();

    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "error",
      message: "招待を取り消せませんでした。時間をおいて再度お試しください。",
    });
    expect(invalidateQueries).not.toHaveBeenCalled();
  });
});
