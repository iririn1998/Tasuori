import { createContext } from "react";
import type { TaskSyncRegistry } from "@/sync/createTaskSyncRegistry.ts";

export const TaskSyncContext = createContext<TaskSyncRegistry | null>(null);
