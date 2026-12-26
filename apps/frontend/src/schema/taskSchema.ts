import * as v from "valibot";

export const taskStatusSchema = v.picklist(["backlog", "todo", "in_progress", "done", "canceled"]);

export const taskPrioritySchema = v.picklist(["urgent", "high", "medium", "low", "none"]);

export type TaskStatus = v.InferOutput<typeof taskStatusSchema>;

export type TaskPriority = v.InferOutput<typeof taskPrioritySchema>;

export type Task = {
  id: string;
  displayId: string | null;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  dueDate: string | null;
  estimate: number | null;
  description: string;
  tagIds: string[];
  parentTaskId: string | null;
  sortKey: string;
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
};

export type TaskChanges = Partial<
  Pick<Task, "title" | "status" | "priority" | "assigneeId" | "dueDate" | "estimate" | "tagIds">
>;
