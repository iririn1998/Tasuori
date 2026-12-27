export type SyncState = "synced" | "syncing" | "offline" | "failed";

type SyncStateOptions = {
  isOnline: boolean;
  isLoading: boolean;
  unsentCount: number;
  isFailed: boolean;
};

export const getSyncState = ({
  isOnline,
  isLoading,
  unsentCount,
  isFailed,
}: SyncStateOptions): SyncState => {
  if (!isOnline) {
    return "offline";
  }
  if (isFailed) {
    return "failed";
  }
  return isLoading || unsentCount > 0 ? "syncing" : "synced";
};
