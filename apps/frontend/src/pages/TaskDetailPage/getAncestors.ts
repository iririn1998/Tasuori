import type { Task } from "@/schema/taskSchema.ts";

export const getAncestors = (tasks: Task[], task: Task) => {
  const getParent = ({ parentTaskId }: Task) => tasks.find(({ id }) => id === parentTaskId);

  const ancestors: Task[] = [];
  let parent = getParent(task);
  // 同時編集で親子が循環していても止まるようにする
  while (parent && parent !== task && !ancestors.includes(parent)) {
    ancestors.push(parent);
    parent = getParent(parent);
  }
  return ancestors;
};
