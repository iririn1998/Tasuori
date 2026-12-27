import { requestApi } from "@/api/requestApi.ts";
import { cancelInvitation } from "./invitations.ts";

vi.mock("@/api/requestApi.ts", () => ({ requestApi: vi.fn() }));

describe("cancelInvitation", () => {
  it("招待を取り消す", async () => {
    await cancelInvitation("workspace-1", "invitation-1");

    expect(requestApi).toHaveBeenCalledExactlyOnceWith(
      "/workspaces/workspace-1/invitations/invitation-1",
      { method: "DELETE" },
    );
  });
});
