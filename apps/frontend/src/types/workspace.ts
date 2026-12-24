import type { Task } from "@/schema/taskSchema.ts";

export type Member = {
  id: string;
  name: string;
  imageUrl: string;
};

export type Tag = {
  id: string;
  name: string;
};

export type Workspace = {
  idPrefix: string;
  members: Member[];
  tags: Tag[];
  tasks: Task[];
};
