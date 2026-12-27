import { fetchMembers, toAssignableMembers } from "./members.ts";
import { requestApi } from "./requestApi.ts";

vi.mock("./requestApi.ts", () => ({ requestApi: vi.fn() }));

const memberList = {
  members: [
    { userId: "user-1", name: "田中", imageUrl: "https://img.example.com/1" },
    { userId: "user-2", name: null, imageUrl: null },
  ],
  invitations: [],
  seats: { used: 2, limit: 10 },
};

describe("fetchMembers", () => {
  it("チームのメンバー・招待・枠の数を取る", async () => {
    vi.mocked(requestApi).mockResolvedValue(memberList);

    expect(await fetchMembers("workspace-1")).toEqual(memberList);
    expect(requestApi).toHaveBeenCalledExactlyOnceWith("/workspaces/workspace-1/members");
  });
});

describe("toAssignableMembers", () => {
  it("アカウントが消された人を除いて返す", () => {
    expect(toAssignableMembers(memberList)).toEqual([
      { id: "user-1", name: "田中", imageUrl: "https://img.example.com/1" },
    ]);
  });
});
