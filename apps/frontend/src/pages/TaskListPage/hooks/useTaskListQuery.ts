import { isEqual, mapValues } from "es-toolkit";
import * as v from "valibot";
import { useUrlQuery } from "@/hooks/useUrlQuery.ts";
import { taskListQuerySchema, type TaskListQuery } from "../schema/taskListQuerySchema.ts";

const defaultQuery = v.getDefaults(taskListQuerySchema);

export type ChangeTaskListQuery = (values: Partial<TaskListQuery>) => void;

export const useTaskListQuery = () => {
  const { query, setQuery } = useUrlQuery(taskListQuerySchema);

  const changeQuery: ChangeTaskListQuery = (values) => {
    // デフォルト値に戻した条件は URL に残さない
    const nextValues = mapValues(values, (value, key) =>
      isEqual(value, defaultQuery[key]) ? undefined : value,
    );
    setQuery(nextValues as Partial<TaskListQuery>, { replace: true });
  };

  return { query, changeQuery };
};
