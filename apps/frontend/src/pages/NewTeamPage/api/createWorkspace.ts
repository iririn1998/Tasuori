import { requestApi } from "@/api/requestApi.ts";
import type { WorkspaceSummary } from "@/api/workspaces.ts";
import type { TeamValues } from "../schema/teamSchema.ts";

// チームを作り、作った人をメンバーに入れる
export const createWorkspace = (values: TeamValues) =>
  requestApi<WorkspaceSummary>("/workspaces", { method: "POST", body: values });
