import { requestApi } from "./requestApi.ts";
import { fetchWorkspaces } from "./workspaces.ts";

vi.mock("./requestApi.ts", () => ({ requestApi: vi.fn() }));

describe("fetchWorkspaces", () => {
  it("所属チームの一覧を取り、チームの配列を返す", async () => {
    const workspaces = [{ id: "workspace-1", name: "制作チーム", idPrefix: "TSK" }];
    vi.mocked(requestApi).mockResolvedValue({ workspaces });

    expect(await fetchWorkspaces()).toEqual(workspaces);
    expect(requestApi).toHaveBeenCalledExactlyOnceWith("/workspaces");
  });
});
