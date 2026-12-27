import { act } from "react";
import {
  acceptInvitation,
  dismissInvitation,
  fetchInvitations,
  restoreInvitation,
} from "@/api/invitations.ts";
import { invitationsQuery } from "@/api/invitationsQuery.ts";
import { ApiError } from "@/api/requestApi.ts";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import { queryClient } from "@/queryClient.ts";
import { createReceivedInvitation } from "@/test/createReceivedInvitation.ts";
import { renderHook } from "@/test/renderHook.ts";
import { useInvitationActions } from "./useInvitationActions.ts";

const showSnackbar = vi.hoisted(() => vi.fn());
const navigate = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));
vi.mock("@/api/invitations.ts", () => ({
  fetchInvitations: vi.fn(),
  acceptInvitation: vi.fn(),
  dismissInvitation: vi.fn(),
  restoreInvitation: vi.fn(),
}));

const existing = { id: "workspace-1", name: "企画チーム", idPrefix: "PLN" };
const joined = { id: "workspace-2", name: "制作チーム", idPrefix: "TSK" };
const invitation = createReceivedInvitation(2);
const other = createReceivedInvitation(3);

const render = () => renderHook(() => useInvitationActions(invitation));

const getInvitations = () => queryClient.getQueryData(invitationsQuery.queryKey);

beforeEach(() => {
  queryClient.setQueryData(workspacesQuery.queryKey, [existing]);
  queryClient.setQueryData(invitationsQuery.queryKey, [invitation, other]);
  vi.mocked(acceptInvitation).mockResolvedValue(joined);
});

afterEach(() => {
  queryClient.clear();
  vi.resetAllMocks();
});

describe("accept", () => {
  it("参加したチームを一覧に加えてから全タスクを開き、招待を消す", async () => {
    navigate.mockImplementation(() => {
      expect(queryClient.getQueryData(workspacesQuery.queryKey)).toEqual([existing, joined]);
    });
    const result = render();
    await act(() => result.current.accept());

    expect(acceptInvitation).toHaveBeenCalledExactlyOnceWith("invitation-2");
    expect(navigate).toHaveBeenCalledExactlyOnceWith({
      to: "/teams/$workspaceId/tasks",
      params: { workspaceId: "workspace-2" },
    });
    expect(getInvitations()).toEqual([other]);
    expect(showSnackbar).not.toHaveBeenCalled();
    expect(result.current.pendingAction).toBeNull();
  });

  it("すでに一覧にあるチームなら、重ねて加えない", async () => {
    queryClient.setQueryData(workspacesQuery.queryKey, [existing, joined]);
    const result = render();
    await act(() => result.current.accept());

    expect(queryClient.getQueryData(workspacesQuery.queryKey)).toEqual([existing, joined]);
  });

  it.each([
    [
      new ApiError(409, "WORKSPACE_LIMIT_REACHED"),
      "参加できるチームは 20 までです。参加するには、ほかのチームから抜けてください。",
    ],
    [new ApiError(500), "チームに参加できませんでした。時間をおいて再度お試しください。"],
    [
      new TypeError("Failed to fetch"),
      "チームに参加できませんでした。時間をおいて再度お試しください。",
    ],
  ])("参加できなければ（%o）、理由を伝えて招待を残す", async (error, message) => {
    vi.mocked(acceptInvitation).mockRejectedValue(error);
    const result = render();
    await act(() => result.current.accept());

    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({ status: "error", message });
    expect(navigate).not.toHaveBeenCalled();
    expect(getInvitations()).toEqual([invitation, other]);
    expect(result.current.pendingAction).toBeNull();
  });

  it("取り消されたか期限が切れていれば、そのことを伝えて一覧を取り直す", async () => {
    vi.mocked(acceptInvitation).mockRejectedValue(new ApiError(404));
    const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");
    const result = render();
    await act(() => result.current.accept());

    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "error",
      message: "この招待は、取り消されたか、期限が切れています。",
    });
    expect(invalidateQueries).toHaveBeenCalledExactlyOnceWith({
      queryKey: invitationsQuery.queryKey,
    });
    expect(fetchInvitations).not.toHaveBeenCalled();
  });
});

describe("dismiss", () => {
  it("招待を非表示にし、ほかの招待は変えない", async () => {
    const result = render();
    await act(() => result.current.dismiss());

    expect(dismissInvitation).toHaveBeenCalledExactlyOnceWith("invitation-2");
    expect(getInvitations()).toEqual([{ ...invitation, dismissed: true }, other]);
  });

  it("非表示にできなければ、理由を伝えてそのまま残す", async () => {
    vi.mocked(dismissInvitation).mockRejectedValue(new ApiError(500));
    const result = render();
    await act(() => result.current.dismiss());

    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "error",
      message: "招待を非表示にできませんでした。時間をおいて再度お試しください。",
    });
    expect(getInvitations()).toEqual([invitation, other]);
  });
});

describe("restore", () => {
  it("非表示にした招待を戻す", async () => {
    queryClient.setQueryData(invitationsQuery.queryKey, [
      { ...invitation, dismissed: true },
      other,
    ]);
    const result = render();
    await act(() => result.current.restore());

    expect(restoreInvitation).toHaveBeenCalledExactlyOnceWith("invitation-2");
    expect(getInvitations()).toEqual([invitation, other]);
  });

  it("戻せなければ、理由を伝える", async () => {
    vi.mocked(restoreInvitation).mockRejectedValue(new ApiError(500));
    const result = render();
    await act(() => result.current.restore());

    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({
      status: "error",
      message: "招待を再表示できませんでした。時間をおいて再度お試しください。",
    });
  });
});
