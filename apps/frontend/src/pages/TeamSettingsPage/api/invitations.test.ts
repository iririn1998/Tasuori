import { requestApi } from "@/api/requestApi.ts";
import { cancelInvitation, createInvitation } from "./invitations.ts";

vi.mock("@/api/requestApi.ts", () => ({ requestApi: vi.fn() }));

afterEach(() => {
  vi.resetAllMocks();
});

describe("createInvitation", () => {
  it("メールアドレスを POST で送り、作った招待を返す", async () => {
    const invitation = {
      id: "invitation-1",
      emailMasked: "ta***@example.com",
      expiresAt: "2027-01-03T12:00:00.000Z",
    };
    vi.mocked(requestApi).mockResolvedValue(invitation);

    expect(await createInvitation("workspace-1", "tanaka@example.com")).toEqual(invitation);
    expect(requestApi).toHaveBeenCalledExactlyOnceWith("/workspaces/workspace-1/invitations", {
      method: "POST",
      body: { email: "tanaka@example.com" },
    });
  });
});

describe("cancelInvitation", () => {
  it("招待を取り消す", async () => {
    await cancelInvitation("workspace-1", "invitation-1");

    expect(requestApi).toHaveBeenCalledExactlyOnceWith(
      "/workspaces/workspace-1/invitations/invitation-1",
      { method: "DELETE" },
    );
  });
});
