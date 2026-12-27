import { rejectionMessage } from "./rejectionMessage.ts";

describe("rejectionMessage", () => {
  it.each([
    ["insert", "「設計」を作成できなかったため、取り消しました。"],
    ["update", "「設計」への変更を保存できなかったため、元に戻しました。"],
    ["delete", "「設計」を削除できなかったため、元に戻しました。"],
  ] as const)("%s は、取り消した後の画面に合わせて知らせる", (type, message) => {
    expect(rejectionMessage({ type, taskId: "task-1", title: "設計" })).toBe(message);
  });
});
