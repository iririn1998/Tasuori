import { queryClient } from "@/queryClient.ts";
import { confirmMembership } from "./confirmMembership.ts";
import { fetchWorkspaces } from "./workspaces.ts";
import { workspacesQuery } from "./workspacesQuery.ts";

vi.mock("./workspaces.ts", () => ({ fetchWorkspaces: vi.fn() }));

const team = { id: "workspace-1", name: "制作チーム", idPrefix: "TSK" };

afterEach(() => {
  queryClient.clear();
});

describe("confirmMembership", () => {
  it("一覧を取ったばかりでも取り直し、取り直した一覧を画面に渡す", async () => {
    queryClient.setQueryData(workspacesQuery.queryKey, [team]);
    vi.mocked(fetchWorkspaces).mockResolvedValue([]);

    expect(await confirmMembership(team.id)).toBe(false);
    expect(fetchWorkspaces).toHaveBeenCalledOnce();
    expect(queryClient.getQueryData(workspacesQuery.queryKey)).toEqual([]);
  });

  it("取り直した一覧にチームがあれば、所属していると返す", async () => {
    vi.mocked(fetchWorkspaces).mockResolvedValue([team]);

    expect(await confirmMembership(team.id)).toBe(true);
  });
});
