import * as v from "valibot";
import { createTask } from "@/test/createTask.ts";
import { createFilterFields } from "./createFilterFields.ts";
import { taskListQuerySchema } from "./schema/taskListQuerySchema.ts";

const createFields = (options: Partial<Parameters<typeof createFilterFields>[0]> = {}) =>
  createFilterFields({
    query: v.parse(taskListQuerySchema, {}),
    tasks: [],
    members: [],
    tags: [],
    hasAssigneeFilter: true,
    ...options,
  });

const getEstimateLabels = (options: Parameters<typeof createFields>[0]) =>
  createFields(options)
    .find(({ key }) => key === "estimate")
    ?.items.map(({ label }) => label);

describe("createFilterFields", () => {
  it("担当者での絞り込みがいらなければ、担当者だけを除く", () => {
    const labels = createFields().map(({ label }) => label);
    expect(labels).toEqual(["担当者", "状態", "タグ", "期限", "優先度", "工数"]);
    expect(createFields({ hasAssigneeFilter: false }).map(({ label }) => label)).toEqual(
      labels.slice(1),
    );
  });

  it("工数は、タスクにある値を重複なく小さい順に並べる", () => {
    const tasks = [10, 2, null, 0.5, 2].map((estimate, index) => createTask(index, { estimate }));
    expect(getEstimateLabels({ tasks })).toEqual(["0.5人日", "2人日", "10人日", "未設定"]);
  });

  it("選んだ工数のタスクがなくなっても、選択肢に残す", () => {
    const query = v.parse(taskListQuerySchema, { estimate: ["3", "unset"] });
    expect(getEstimateLabels({ tasks: [createTask(1, { estimate: 1 })], query })).toEqual([
      "1人日",
      "3人日",
      "未設定",
    ]);
  });
});
