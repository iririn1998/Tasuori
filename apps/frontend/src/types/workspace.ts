import type { Task, TaskChanges } from "@/schema/taskSchema.ts";

export type Member = {
  id: string;
  name: string;
  imageUrl: string;
};

export type Workspace = {
  id: string;
  name: string;
  idPrefix: string;
  members: Member[];
  tasks: Task[];
};

export type TaskActions = {
  addTask: (task: Pick<Task, "title" | "parentTaskId">) => void;
  updateTask: (id: string, changes: TaskChanges) => void;
  deleteTask: (id: string) => void;
};
