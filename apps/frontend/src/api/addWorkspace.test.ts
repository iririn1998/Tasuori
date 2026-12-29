import { QueryObserver } from "@tanstack/react-query";
import { queryClient } from "@/queryClient.ts";
import { addWorkspace } from "./addWorkspace.ts";
import { membersQuery } from "./membersQuery.ts";
import { fetchWorkspaces } from "./workspaces.ts";
import { workspacesQuery } from "./workspacesQuery.ts";

vi.mock("./workspaces.ts", () => ({ fetchWorkspaces: vi.fn() }));

const existing = { id: "workspace-1", name: "企画チーム", idPrefix: "PLN" };
const added = { id: "workspace-2", name: "制作チーム", idPrefix: "TSK" };

const getWorkspaces = () => queryClient.getQueryData(workspacesQuery.queryKey);

// 次の取得を、返した関数を呼ぶまで終わらせない
const holdFetch = () => {
  let resolveFetch: (workspaces: (typeof existing)[]) => void = () => {};
  vi.mocked(fetchWorkspaces).mockReturnValueOnce(
    new Promise((resolve) => {
      resolveFetch = resolve;
    }),
  );
  return (workspaces: (typeof existing)[]) => resolveFetch(workspaces);
};

beforeEach(() => {
  queryClient.setQueryData(workspacesQuery.queryKey, [existing]);
});

afterEach(() => {
  queryClient.clear();
  vi.resetAllMocks();
});

describe("addWorkspace", () => {
  it("一覧の最後に加える", async () => {
    await addWorkspace(added);

    expect(getWorkspaces()).toEqual([existing, added]);
  });

  it("すでに一覧にあるチームなら、重ねて加えない", async () => {
    queryClient.setQueryData(workspacesQuery.queryKey, [existing, added]);

    await addWorkspace(added);

    expect(getWorkspaces()).toEqual([existing, added]);
  });

  it("一覧をまだ取っていなければ、一覧を作らない", async () => {
    queryClient.clear();

    await addWorkspace(added);

    expect(getWorkspaces()).toBeUndefined();
  });

  it("前に始まった取得の結果は捨て、加えた後に一覧だけを取り直す", async () => {
    const membersKey = membersQuery("workspace-1").queryKey;
    queryClient.setQueryData(membersKey, {
      members: [],
      invitations: [],
      seats: { used: 0, limit: 10 },
    });
    const renamed = { ...existing, name: "新しい名前" };
    const resolveStale = holdFetch();
    vi.mocked(fetchWorkspaces).mockResolvedValueOnce([renamed, added]);
    onTestFinished(new QueryObserver(queryClient, workspacesQuery).subscribe(() => {}));

    await addWorkspace(added);
    expect(getWorkspaces()).toEqual([existing, added]);
    resolveStale([existing]);

    await vi.waitFor(() => expect(getWorkspaces()).toEqual([renamed, added]));
    expect(fetchWorkspaces).toHaveBeenCalledTimes(2);
    expect(queryClient.getQueryState(membersKey)?.isInvalidated).toBe(false);
  });

  it("一覧を表示していなくても、前に始まった取得の結果は捨てる", async () => {
    const resolveStale = holdFetch();
    const fetching = queryClient.fetchQuery(workspacesQuery).catch(() => {});

    await addWorkspace(added);
    resolveStale([existing]);
    await fetching;

    expect(getWorkspaces()).toEqual([existing, added]);
  });
});
