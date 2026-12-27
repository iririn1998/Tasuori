import { fetchMembers } from "./members.ts";
import { requestApi } from "./requestApi.ts";

vi.mock("./requestApi.ts", () => ({ requestApi: vi.fn() }));

describe("fetchMembers", () => {
  it("チームのメンバーを取り、アカウントが消された人を除いて返す", async () => {
    vi.mocked(requestApi).mockResolvedValue({
      members: [
        { userId: "user-1", name: "田中", imageUrl: "https://img.example.com/1", joinedAt: "" },
        { userId: "user-2", name: null, imageUrl: null, joinedAt: "" },
      ],
      invitations: [],
      seats: { used: 2, limit: 10 },
    });

    expect(await fetchMembers("workspace-1")).toEqual([
      { id: "user-1", name: "田中", imageUrl: "https://img.example.com/1" },
    ]);
    expect(requestApi).toHaveBeenCalledExactlyOnceWith("/workspaces/workspace-1/members");
  });
});
