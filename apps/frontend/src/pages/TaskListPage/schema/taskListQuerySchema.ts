import * as v from "valibot";
import { taskPrioritySchema, taskStatusSchema } from "@/schema/taskSchema.ts";

export const UNSET = "unset";

export const taskListQuerySchema = v.object({
  keyword: v.optional(v.string(), ""),
  assignee: v.optional(v.array(v.string()), []),
  status: v.optional(v.array(taskStatusSchema), []),
  tag: v.optional(v.array(v.string()), []),
  due: v.optional(v.array(v.picklist(["overdue", "today", UNSET])), []),
  priority: v.optional(v.array(taskPrioritySchema), []),
  estimate: v.optional(v.array(v.string()), []),
  sort: v.optional(
    v.picklist([
      "manual",
      "status",
      "displayId",
      "title",
      "priority",
      "assignee",
      "dueDate",
      "estimate",
    ]),
    "manual",
  ),
  reverse: v.optional(v.boolean(), false),
  layout: v.optional(v.picklist(["tree", "flat"]), "tree"),
  groupByStatus: v.optional(v.boolean(), false),
});

export type TaskListQuery = v.InferOutput<typeof taskListQuerySchema>;

export type TaskSort = TaskListQuery["sort"];

export const emptyFilters = {
  assignee: [],
  status: [],
  tag: [],
  due: [],
  priority: [],
  estimate: [],
} satisfies Partial<TaskListQuery>;

export type TaskFilterKey = keyof typeof emptyFilters;
