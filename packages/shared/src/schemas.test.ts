import { describe, expect, it } from "vite-plus/test";
import { emailSchema, signupInputSchema } from "./account.ts";
import { parseDocumentName, mainDocumentName, taskDocumentName } from "./sync.ts";
import {
  estimateSchema,
  formatDisplayId,
  isCanonicalUuid,
  taskTitleSchema,
  uuidSchema,
} from "./task.ts";
import { workspacePrefixSchema } from "./workspace.ts";

describe("タスクの入力ルール", () => {
  it("工数は 0.5、1、2 を受け付け、0 や 1.5 を拒否する", () => {
    expect([0.5, 1, 2, 30].map((v) => estimateSchema.safeParse(v).success)).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect([0, 1.5, -1, 0.25, Number.NaN].map((v) => estimateSchema.safeParse(v).success)).toEqual([
      false,
      false,
      false,
      false,
      false,
    ]);
  });

  it("タスク名は空白だけの値を拒否する", () => {
    expect(taskTitleSchema.safeParse("ログイン機能の実装").success).toBe(true);
    expect(taskTitleSchema.safeParse("  　 ").success).toBe(false);
  });

  it("表示 ID は接頭辞と連番から作る", () => {
    expect(formatDisplayId("TSK", 12)).toBe("TSK-12");
  });
});

describe("アカウント・チームの入力ルール", () => {
  it("メールは前後の空白を除いて小文字にする", () => {
    expect(emailSchema.parse("  Foo@Example.COM ")).toBe("foo@example.com");
    expect(emailSchema.safeParse("not-an-email").success).toBe(false);
  });

  it("パスワードは 8 文字以上", () => {
    const base = { email: "a@example.com", displayName: "A" };
    expect(signupInputSchema.safeParse({ ...base, password: "1234567" }).success).toBe(false);
    expect(signupInputSchema.safeParse({ ...base, password: "12345678" }).success).toBe(true);
  });

  it("接頭辞は英大文字 2〜5 字", () => {
    expect(["AB", "ABCDE"].every((p) => workspacePrefixSchema.safeParse(p).success)).toBe(true);
    expect(
      ["A", "ABCDEF", "ab", "A1"].some((p) => workspacePrefixSchema.safeParse(p).success),
    ).toBe(false);
  });
});

describe("同期文書の名前", () => {
  const workspaceId = "0193f6a2-7b6c-7c3e-9d2a-1f2e3d4c5b6a";
  const taskId = "0193f6a2-7b6c-7c3e-9d2a-aaaaaaaaaaaa";

  it("一覧用と本文用の文書名を作り、読み取れる", () => {
    expect(parseDocumentName(mainDocumentName(workspaceId))).toEqual({ kind: "main", workspaceId });
    expect(parseDocumentName(taskDocumentName(workspaceId, taskId))).toEqual({
      kind: "task",
      workspaceId,
      taskId,
    });
  });

  it("形式が違う文書名は null", () => {
    for (const name of [
      "ws:abc:main",
      `ws:${workspaceId}`,
      `ws:${workspaceId}:task:x`,
      `x:${workspaceId}:main`,
    ]) {
      expect(parseDocumentName(name)).toBeNull();
    }
  });

  it("ID が小文字でない文書名は null（同じ ID の文書が別名で作られないようにする）", () => {
    expect(parseDocumentName(mainDocumentName(workspaceId.toUpperCase()))).toBeNull();
    expect(parseDocumentName(taskDocumentName(workspaceId, taskId.toUpperCase()))).toBeNull();
  });
});

describe("UUID の表記", () => {
  const id = "0193f6a2-7b6c-7c3e-9d2a-1f2e3d4c5b6a";

  it("大文字の表記も受け付け、小文字にそろえる", () => {
    expect(uuidSchema.parse(id.toUpperCase())).toBe(id);
    expect(uuidSchema.parse(id)).toBe(id);
    expect(uuidSchema.safeParse("not-a-uuid").success).toBe(false);
  });

  it("正規の表記は小文字の UUID だけ", () => {
    expect(isCanonicalUuid(id)).toBe(true);
    expect(isCanonicalUuid(id.toUpperCase())).toBe(false);
    expect(isCanonicalUuid("tags")).toBe(false);
    expect(isCanonicalUuid(undefined)).toBe(false);
  });
});
