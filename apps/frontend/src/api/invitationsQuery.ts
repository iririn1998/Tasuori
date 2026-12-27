import { queryOptions } from "@tanstack/react-query";
import { fetchInvitations } from "./invitations.ts";

const STALE_TIME_MS = 60_000;

// タブに戻るたびに取り直さないよう、間隔を空ける
export const invitationsQuery = queryOptions({
  queryKey: ["invitations"],
  queryFn: () => fetchInvitations(),
  staleTime: STALE_TIME_MS,
});
