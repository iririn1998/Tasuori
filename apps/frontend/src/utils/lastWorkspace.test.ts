import {
  findStartWorkspace,
  forgetLastWorkspace,
  pickStartWorkspace,
  rememberLastWorkspace,
} from "./lastWorkspace.ts";

const first = { id: "workspace-1", name: "制作チーム", idPrefix: "TSK" };
const second = { id: "workspace-2", name: "企画チーム", idPrefix: "PLN" };

afterEach(() => {
  localStorage.clear();
});

describe("pickStartWorkspace", () => {
  it("最後に開いたチームを返す", () => {
    rememberLastWorkspace("user_1", "workspace-2");

    expect(pickStartWorkspace("user_1", [first, second])).toEqual(second);
  });

  it("記録がなければ、最初に参加したチームを返す", () => {
    expect(pickStartWorkspace("user_1", [first, second])).toEqual(first);
  });

  it("記録はユーザーごとに分け、ほかの人の記録は使わない", () => {
    rememberLastWorkspace("user_2", "workspace-2");

    expect(pickStartWorkspace("user_1", [first, second])).toEqual(first);
  });

  it("記録したチームにもう所属していなければ、記録を捨てて最初に参加したチームを返す", () => {
    rememberLastWorkspace("user_1", "workspace-3");

    expect(pickStartWorkspace("user_1", [first, second])).toEqual(first);
    expect(localStorage.length).toBe(0);
  });

  it("所属チームがなければ、undefined を返す", () => {
    expect(pickStartWorkspace("user_1", [])).toBeUndefined();
  });

  it("忘れたら、記録がないときと同じく最初に参加したチームを返す", () => {
    rememberLastWorkspace("user_1", "workspace-2");
    forgetLastWorkspace("user_1");
    expect(localStorage.length).toBe(0);

    expect(pickStartWorkspace("user_1", [first, second])).toEqual(first);
  });
});

describe("findStartWorkspace", () => {
  it("記録したチームを返す", () => {
    expect(findStartWorkspace([first, second], "workspace-2")).toEqual(second);
  });

  it("記録がないか、もう所属していなければ、最初に参加したチームを返す", () => {
    expect(findStartWorkspace([first, second], null)).toEqual(first);
    expect(findStartWorkspace([first, second], "workspace-3")).toEqual(first);
  });
});
