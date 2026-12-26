import { queryOptions } from "@tanstack/react-query";
import { fetchWorkspaces } from "./workspaces.ts";

// 一度取ったら使い回し、画面を移るたびには問い合わせない（ルートの beforeLoad は ensureQueryData で読む）
export const workspacesQuery = queryOptions({
  queryKey: ["workspaces"],
  queryFn: () => fetchWorkspaces(),
});
