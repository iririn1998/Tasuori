import { getSyncState } from "./getSyncState.ts";

const synced = { isOnline: true, isLoading: false, unsentCount: 0, isFailed: false };

describe("getSyncState", () => {
  it("通信できていて、取得中でも未送信でもなければ、同期済みとする", () => {
    expect(getSyncState(synced)).toBe("synced");
  });

  it.each([
    ["最初の取得中", { isLoading: true }],
    ["未送信の変更がある", { unsentCount: 1 }],
  ])("%sなら、同期中とする", (_, changes) => {
    expect(getSyncState({ ...synced, ...changes })).toBe("syncing");
  });

  it("送れずにいる変更があれば、未送信の変更があっても保存失敗とする", () => {
    expect(getSyncState({ ...synced, unsentCount: 2, isFailed: true })).toBe("failed");
  });

  it("通信が切れていれば、保存失敗でもオフラインとする", () => {
    expect(getSyncState({ ...synced, isOnline: false, unsentCount: 2, isFailed: true })).toBe(
      "offline",
    );
  });
});
