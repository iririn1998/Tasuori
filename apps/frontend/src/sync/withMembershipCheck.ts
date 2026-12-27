import { ApiError } from "@/api/requestApi.ts";
import type { TaskApi } from "./createTaskCollection.ts";
import { TeamLeftError } from "./TeamLeftError.ts";

// 404 なら、チームの一覧を取り直して、チームから外れたのかを確かめる。
// いまのミドルウェアは、所属していないときもタスクがないときも 404 を返すため
export const withMembershipCheck = (
  api: TaskApi,
  { isMember, onDropped }: { isMember: () => Promise<boolean>; onDropped: () => void },
): TaskApi => {
  const check = async <T>(request: Promise<T>) => {
    try {
      return await request;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404 && !(await isMember())) {
        throw new TeamLeftError();
      }
      throw error;
    }
  };

  // 外れたチームへの変更は送らずに取り消すので、そのことを伝える
  const send = async <T>(request: Promise<T>) => {
    try {
      return await check(request);
    } catch (error) {
      if (error instanceof TeamLeftError) {
        onDropped();
      }
      throw error;
    }
  };

  return {
    fetchTasks: (workspaceId) => check(api.fetchTasks(workspaceId)),
    createTask: (workspaceId, task) => send(api.createTask(workspaceId, task)),
    updateTask: (workspaceId, taskId, update) => send(api.updateTask(workspaceId, taskId, update)),
    deleteTask: (workspaceId, taskId) => send(api.deleteTask(workspaceId, taskId)),
  };
};
