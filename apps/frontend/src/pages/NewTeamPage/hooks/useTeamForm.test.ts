import { act } from "react";
import { ApiError } from "@/api/requestApi.ts";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import { queryClient } from "@/queryClient.ts";
import { renderHook } from "@/test/renderHook.ts";
import { createWorkspace } from "../api/createWorkspace.ts";
import { useTeamForm } from "./useTeamForm.ts";

const showSnackbar = vi.hoisted(() => vi.fn());
const navigate = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/useSnackbar.ts", () => ({ useSnackbar: () => ({ showSnackbar }) }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));
vi.mock("../api/createWorkspace.ts", () => ({ createWorkspace: vi.fn() }));

const existing = { id: "workspace-1", name: "企画チーム", idPrefix: "PLN" };
const created = { id: "workspace-2", name: "制作チーム", idPrefix: "TSK" };

const submit = async (values: { name: string; idPrefix: string }) => {
  const { form } = renderHook(() => useTeamForm()).current;
  await act(async () => {
    form.setFieldValue("name", values.name);
    form.setFieldValue("idPrefix", values.idPrefix);
    await form.handleSubmit();
  });
};

beforeEach(() => {
  queryClient.setQueryData(workspacesQuery.queryKey, [existing]);
  vi.mocked(createWorkspace).mockResolvedValue(created);
});

afterEach(() => {
  queryClient.clear();
  vi.resetAllMocks();
});

describe("useTeamForm", () => {
  it("整えた値でチームを作り、所属チームの一覧に加えてから、そのチームの全タスクを開く", async () => {
    await submit({ name: " 制作チーム ", idPrefix: "tsk" });

    expect(createWorkspace).toHaveBeenCalledExactlyOnceWith({
      name: "制作チーム",
      idPrefix: "TSK",
    });
    expect(queryClient.getQueryData(workspacesQuery.queryKey)).toEqual([existing, created]);
    expect(navigate).toHaveBeenCalledExactlyOnceWith({
      to: "/teams/$workspaceId/tasks",
      params: { workspaceId: "workspace-2" },
    });
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it("所属チームの一覧をまだ取っていなければ、一覧を作らない", async () => {
    queryClient.clear();

    await submit({ name: "制作チーム", idPrefix: "TSK" });

    expect(queryClient.getQueryData(workspacesQuery.queryKey)).toBeUndefined();
    expect(navigate).toHaveBeenCalledOnce();
  });

  it("入力が正しくなければ、チームを作らない", async () => {
    await submit({ name: "", idPrefix: "T" });

    expect(createWorkspace).not.toHaveBeenCalled();
  });

  it.each([
    [
      new ApiError(409, "WORKSPACE_LIMIT_REACHED"),
      "参加できるチームは 20 までです。新しく作るには、ほかのチームから抜けてください。",
    ],
    [new ApiError(429), "チームを作る回数が多すぎます。時間をおいて再度お試しください。"],
    [new ApiError(500), "チームを作成できませんでした。時間をおいて再度お試しください。"],
    [
      new TypeError("Failed to fetch"),
      "チームを作成できませんでした。時間をおいて再度お試しください。",
    ],
  ])("作れなければ（%o）、理由を伝えて移動しない", async (error, message) => {
    vi.mocked(createWorkspace).mockRejectedValue(error);

    await submit({ name: "制作チーム", idPrefix: "TSK" });

    expect(showSnackbar).toHaveBeenCalledExactlyOnceWith({ status: "error", message });
    expect(queryClient.getQueryData(workspacesQuery.queryKey)).toEqual([existing]);
    expect(navigate).not.toHaveBeenCalled();
  });
});
