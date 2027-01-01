import { hashKey, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { difference, isEqual, throttle } from "es-toolkit";
import { invitationsQuery } from "@/api/invitationsQuery.ts";
import { membersQuery } from "@/api/membersQuery.ts";
import { workspacesQuery } from "@/api/workspacesQuery.ts";
import type { ChangedMessage } from "@/schema/realtimeMessageSchema.ts";
import { tasksQueryKey } from "@/sync/createTaskCollection.ts";

const REFETCH_INTERVAL_MS = 300;

const queryKeyOf = ({ workspaceId, target }: ChangedMessage): QueryKey =>
  ({
    tasks: tasksQueryKey(workspaceId),
    members: membersQuery(workspaceId).queryKey,
    workspaces: workspacesQuery.queryKey,
    invitations: invitationsQuery.queryKey,
  })[target];

// サーバーからの通知を受けて、変わったものを取り直す
export const createChangeApplier = (queryClient: QueryClient) => {
  const refetches = new Map<string, ReturnType<typeof createRefetch>>();
  let disposed = false;

  const getWorkspaceIds = () =>
    queryClient.getQueryData(workspacesQuery.queryKey)?.map(({ id }) => id) ?? [];
  // 直前のキャッシュは、ready が届く前に取り直されていることがあるので、比べる相手を別に持つ
  let knownWorkspaceIds = getWorkspaceIds();

  // 別のタブで参加した招待が残らないよう、新しいチームがあれば、届いた招待も取り直す
  const checkJoined = () => {
    const workspaceIds = getWorkspaceIds();
    if (difference(workspaceIds, knownWorkspaceIds).length > 0) {
      refetch(invitationsQuery.queryKey);
    }
    knownWorkspaceIds = workspaceIds;
  };

  const createRefetch = (queryKey: QueryKey) => {
    const filters = { queryKey, exact: true };

    // 取得中のものは変更の前の値を読んでいることがあるので、終わるのを待ってから取り直す。
    // 取り消してやり直すと、通知が続く間は画面が更新されない。
    // 待つ間に重なった分は、cancelRefetch: false により、先に始めた取り直しにまとまる
    const run = async () => {
      const query = queryClient.getQueryCache().find(filters);
      if (query?.state.fetchStatus === "fetching") {
        await query.fetch().catch(() => {});
      }
      if (disposed) {
        return;
      }
      await queryClient.invalidateQueries(filters, { cancelRefetch: false });
      if (isEqual(queryKey, workspacesQuery.queryKey)) {
        checkJoined();
      }
    };

    return throttle(() => void run(), REFETCH_INTERVAL_MS);
  };

  const refetch = (queryKey: QueryKey) => {
    if (disposed) {
      return;
    }
    const hash = hashKey(queryKey);
    const throttled = refetches.get(hash) ?? createRefetch(queryKey);
    refetches.set(hash, throttled);
    throttled();
  };

  return {
    applyChange: (message: ChangedMessage) => refetch(queryKeyOf(message)),
    // 切れていた間の通知は届かないので、手元にあるチームの情報をすべて取り直す
    applyReady: () => {
      for (const query of queryClient
        .getQueryCache()
        .findAll({ queryKey: workspacesQuery.queryKey })) {
        refetch(query.queryKey);
      }
    },
    dispose: () => {
      disposed = true;
      for (const throttled of refetches.values()) {
        throttled.cancel();
      }
    },
  };
};
