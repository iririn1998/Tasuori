import { uniqBy } from "es-toolkit";
import { queryClient } from "@/queryClient.ts";
import type { WorkspaceSummary } from "./workspaces.ts";
import { workspacesQuery } from "./workspacesQuery.ts";

const filters = { queryKey: workspacesQuery.queryKey, exact: true };

// 新しく所属したチームを、開く前に一覧へ加え、所属の確認で見つからないことがないようにする。
// 所属する前に始まった取得が後から終わると、加えたチームが消えるので、先に取り消す。
// 取り消した分で分かるはずだった、ほかのチームの変更を失わないよう、加えた後に取り直す
export const addWorkspace = async (workspace: WorkspaceSummary) => {
  await queryClient.cancelQueries(filters);
  queryClient.setQueryData(
    workspacesQuery.queryKey,
    (workspaces) => workspaces && uniqBy([...workspaces, workspace], ({ id }) => id),
  );
  void queryClient.invalidateQueries(filters);
};
