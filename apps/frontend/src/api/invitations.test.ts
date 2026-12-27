import {
  acceptInvitation,
  dismissInvitation,
  fetchInvitations,
  restoreInvitation,
} from "./invitations.ts";
import { requestApi } from "./requestApi.ts";

vi.mock("./requestApi.ts", () => ({ requestApi: vi.fn() }));

afterEach(() => {
  vi.resetAllMocks();
});

describe("fetchInvitations", () => {
  it("自分宛ての招待を取り、招待の配列を返す", async () => {
    const invitations = [
      {
        id: "invitation-1",
        workspace: { id: "workspace-1", name: "制作チーム" },
        invitedBy: { userId: "user-1", name: "田中", imageUrl: "https://img.example.com/1" },
        expiresAt: "2027-01-03T12:00:00.000Z",
        dismissed: false,
      },
    ];
    vi.mocked(requestApi).mockResolvedValue({ invitations });

    expect(await fetchInvitations()).toEqual(invitations);
    expect(requestApi).toHaveBeenCalledExactlyOnceWith("/invitations");
  });
});

describe("acceptInvitation", () => {
  it("招待に参加し、参加したチームを返す", async () => {
    const workspace = { id: "workspace-1", name: "制作チーム", idPrefix: "TSK" };
    vi.mocked(requestApi).mockResolvedValue(workspace);

    expect(await acceptInvitation("invitation-1")).toEqual(workspace);
    expect(requestApi).toHaveBeenCalledExactlyOnceWith("/invitations/invitation-1/accept", {
      method: "POST",
    });
  });
});

describe("dismissInvitation", () => {
  it("招待を非表示にする", async () => {
    await dismissInvitation("invitation-1");

    expect(requestApi).toHaveBeenCalledExactlyOnceWith("/invitations/invitation-1/dismissal", {
      method: "PUT",
    });
  });
});

describe("restoreInvitation", () => {
  it("非表示にした招待を戻す", async () => {
    await restoreInvitation("invitation-1");

    expect(requestApi).toHaveBeenCalledExactlyOnceWith("/invitations/invitation-1/dismissal", {
      method: "DELETE",
    });
  });
});
