import type { Task } from "@/schema/taskSchema.ts";

export const createTask = (number: number, task: Partial<Task> = {}): Task => ({
  id: `task-${number}`,
  displayId: `TSK-${number}`,
  title: `タスク ${number}`,
  status: "todo",
  priority: "none",
  assigneeId: null,
  dueDate: null,
  estimate: null,
  description: "",
  tagIds: [],
  parentTaskId: null,
  sortKey: String(number).padStart(4, "0"),
  createdAt: "2026-12-10T01:00:00Z",
  updatedAt: "2026-12-14T06:30:00Z",
  updatedBy: "tanaka",
  ...task,
});
