import { requestApi } from "@/api/requestApi.ts";
import { createWorkspace } from "./createWorkspace.ts";

vi.mock("@/api/requestApi.ts", () => ({ requestApi: vi.fn() }));

describe("createWorkspace", () => {
  it("チーム名と ID の接頭辞を POST で送り、作ったチームを返す", async () => {
    const workspace = { id: "workspace-1", name: "制作チーム", idPrefix: "TSK" };
    vi.mocked(requestApi).mockResolvedValue(workspace);

    expect(await createWorkspace({ name: "制作チーム", idPrefix: "TSK" })).toEqual(workspace);
    expect(requestApi).toHaveBeenCalledExactlyOnceWith("/workspaces", {
      method: "POST",
      body: { name: "制作チーム", idPrefix: "TSK" },
    });
  });
});
