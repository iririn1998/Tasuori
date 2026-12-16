import { WORKSPACE_SEAT_LIMIT } from "@tasuori/shared";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { DAY, MINUTE } from "../lib/clock.ts";
import {
  type ApiTestContext,
  type TestBrowser,
  createApiTestContext,
  createWorkspace,
  signUpVerified,
  uniqueEmail,
} from "../test/harness.ts";

// チーム・招待 /api（仕様書 05 チームへの招待・メンバーとチームの管理 / 10 主な受入条件）

let ctx: ApiTestContext;

beforeEach(async () => {
  ctx = await createApiTestContext();
});

afterEach(async () => {
  await ctx.background.drain();
  await ctx.close();
});

const invite = (browser: TestBrowser, workspaceId: string, email: string) =>
  browser.post(`/api/workspaces/${workspaceId}/invitations`, { email });

/** 招待して既存ユーザーとして受諾させる */
const addMember = async (owner: TestBrowser, workspaceId: string) => {
  const member = await signUpVerified(ctx);
  expect((await invite(owner, workspaceId, member.email)).status).toBe(201);
  const accepted = await member.browser.post(
    `/api/invitations/${ctx.mailer.lastToken(member.email)}/accept`,
  );
  expect(accepted.status).toBe(200);
  return member;
};

describe("チームの作成と管理", () => {
  it("作成者が所属するチームを作り、名前と接頭辞を変更できる", async () => {
    const { browser } = await signUpVerified(ctx);
    const created = await browser.post("/api/workspaces", { name: "制作チーム", prefix: "TSK" });
    expect(created.status).toBe(201);
    const id = created.body.workspace.id;

    const list = await browser.get("/api/workspaces");
    expect(list.body.workspaces).toHaveLength(1);
    expect(list.body.workspaces[0]).toMatchObject({ id, name: "制作チーム", prefix: "TSK" });

    const updated = await browser.patch(`/api/workspaces/${id}`, {
      name: "開発チーム",
      prefix: "DEV",
    });
    expect(updated.status).toBe(200);
    expect(updated.body.workspace).toMatchObject({ name: "開発チーム", prefix: "DEV" });
  });

  it("接頭辞は英大文字 2〜5 字", async () => {
    const { browser } = await signUpVerified(ctx);
    for (const prefix of ["T", "TOOLONG", "tsk", "T1"]) {
      expect((await browser.post("/api/workspaces", { name: "チーム", prefix })).status).toBe(400);
    }
    expect(
      (await browser.post("/api/workspaces", { name: "チーム", prefix: "ABCDE" })).status,
    ).toBe(201);
  });

  it("所属していないチームは存在しないものとして扱う", async () => {
    const owner = await signUpVerified(ctx);
    const other = await signUpVerified(ctx);
    const workspace = await createWorkspace(owner.browser);
    expect((await other.browser.get(`/api/workspaces/${workspace.id}/members`)).status).toBe(404);
    expect(
      (await other.browser.patch(`/api/workspaces/${workspace.id}`, { name: "乗っ取り" })).status,
    ).toBe(404);
    expect((await other.browser.get("/api/workspaces/not-a-uuid/members")).status).toBe(404);
  });

  it("チーム名の手入力で確認したときだけ削除でき、招待も無効になる", async () => {
    const { browser } = await signUpVerified(ctx);
    const workspace = await createWorkspace(browser, "制作チーム");
    const invitee = uniqueEmail();
    await invite(browser, workspace.id, invitee);
    const token = ctx.mailer.lastToken(invitee);

    const mismatch = await browser.delete(`/api/workspaces/${workspace.id}`, {
      confirmName: "制作チーム ",
    });
    expect(mismatch.status).toBe(400);
    expect(mismatch.body.error.code).toBe("WORKSPACE_NAME_MISMATCH");

    expect(
      (await browser.delete(`/api/workspaces/${workspace.id}`, { confirmName: "制作チーム" }))
        .status,
    ).toBe(204);
    expect((await browser.get("/api/workspaces")).body.workspaces).toEqual([]);
    expect((await ctx.browser().get(`/api/invitations/${token}`)).status).toBe(404);
    expect(ctx.sync.calls).toContainEqual({ type: "workspaceDeleted", args: [workspace.id] });
  });
});

describe("招待", () => {
  it("新規ユーザーは宛先を固定した登録で、確認メールなしに参加する", async () => {
    const owner = await signUpVerified(ctx, { displayName: "田中" });
    const workspace = await createWorkspace(owner.browser);
    const email = uniqueEmail("new");
    const created = await invite(owner.browser, workspace.id, email.toUpperCase());
    expect(created.status).toBe(201);
    expect(created.body.invitation).toMatchObject({
      email,
      invitedBy: { userId: owner.userId, displayName: "田中" },
    });
    const token = ctx.mailer.lastToken(email);

    const preview = await ctx.browser().get(`/api/invitations/${token}`);
    expect(preview.status).toBe(200);
    expect(preview.body).toMatchObject({
      workspace: { id: workspace.id, name: workspace.name },
      email,
      invitedByName: "田中",
      hasAccount: false,
    });

    const mailsBefore = ctx.mailer.sent.length;
    const browser = ctx.browser();
    const wrongEmail = await browser.post("/api/auth/signup", {
      email: uniqueEmail(),
      password: "password123",
      displayName: "佐藤",
      invitationToken: token,
    });
    expect(wrongEmail.status).toBe(400);
    expect(wrongEmail.body.error.code).toBe("INVITATION_EMAIL_MISMATCH");

    const signup = await browser.post("/api/auth/signup", {
      email,
      password: "password123",
      displayName: "佐藤",
      invitationToken: token,
    });
    expect(signup.status).toBe(201);
    expect(signup.body.user.emailVerified).toBe(true);
    expect(signup.body.workspace.id).toBe(workspace.id);
    await ctx.background.drain();
    expect(ctx.mailer.sent.length).toBe(mailsBefore); // 二重の確認メールを送らない

    expect(
      (await browser.get("/api/workspaces")).body.workspaces.map((w: { id: string }) => w.id),
    ).toEqual([workspace.id]);
    // 使用済みの URL では参加できない
    expect((await ctx.browser().get(`/api/invitations/${token}`)).status).toBe(404);
  });

  it("既存ユーザーは招待先と同じメールでログインして参加する。異なるアカウントでは参加できない", async () => {
    const owner = await signUpVerified(ctx);
    const workspace = await createWorkspace(owner.browser);
    const invitee = await signUpVerified(ctx);
    const stranger = await signUpVerified(ctx);
    await invite(owner.browser, workspace.id, invitee.email);
    const token = ctx.mailer.lastToken(invitee.email);

    expect((await ctx.browser().get(`/api/invitations/${token}`)).body.hasAccount).toBe(true);
    expect((await ctx.browser().post(`/api/invitations/${token}/accept`)).status).toBe(401);

    const mismatch = await stranger.browser.post(`/api/invitations/${token}/accept`);
    expect(mismatch.status).toBe(403);
    expect(mismatch.body.error.code).toBe("INVITATION_EMAIL_MISMATCH");

    const accepted = await invitee.browser.post(`/api/invitations/${token}/accept`);
    expect(accepted.status).toBe(200);
    expect(accepted.body.workspace.id).toBe(workspace.id);
    expect(ctx.sync.calls).toContainEqual({
      type: "memberAdded",
      args: [workspace.id, invitee.userId],
    });

    const members = await owner.browser.get(`/api/workspaces/${workspace.id}/members`);
    expect(members.body.members.map((m: { userId: string }) => m.userId)).toEqual([
      owner.userId,
      invitee.userId,
    ]);
    expect(members.body.invitations).toEqual([]);
  });

  it("既存メンバーと有効な招待先には重複して送れない", async () => {
    const owner = await signUpVerified(ctx);
    const workspace = await createWorkspace(owner.browser);
    const member = await addMember(owner.browser, workspace.id);

    const toMember = await invite(owner.browser, workspace.id, member.email);
    expect(toMember.status).toBe(409);
    expect(toMember.body.error.code).toBe("ALREADY_MEMBER");

    const email = uniqueEmail();
    expect((await invite(owner.browser, workspace.id, email)).status).toBe(201);
    const duplicate = await invite(member.browser, workspace.id, email);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("ALREADY_INVITED");
  });

  it("定員は所属と有効な招待の合計で 10 人。予約済みの 1 人は参加できる", async () => {
    const owner = await signUpVerified(ctx);
    const workspace = await createWorkspace(owner.browser);
    for (let i = 1; i < WORKSPACE_SEAT_LIMIT - 1; i++) await addMember(owner.browser, workspace.id);

    // 所属 9 人 + 有効な招待 1 件
    const lastInvitee = await signUpVerified(ctx);
    expect((await invite(owner.browser, workspace.id, lastInvitee.email)).status).toBe(201);
    const lastToken = ctx.mailer.lastToken(lastInvitee.email);
    let members = await owner.browser.get(`/api/workspaces/${workspace.id}/members`);
    expect(members.body.seats).toEqual({
      limit: 10,
      members: 9,
      pendingInvitations: 1,
      available: 0,
    });

    const full = await invite(owner.browser, workspace.id, uniqueEmail());
    expect(full.status).toBe(409);
    expect(full.body.error.code).toBe("SEAT_LIMIT_REACHED");

    expect((await lastInvitee.browser.post(`/api/invitations/${lastToken}/accept`)).status).toBe(
      200,
    );
    members = await owner.browser.get(`/api/workspaces/${workspace.id}/members`);
    expect(members.body.seats).toEqual({
      limit: 10,
      members: 10,
      pendingInvitations: 0,
      available: 0,
    });
  });

  it("残り 1 枠に同時に 2 件招待しても成功は 1 件", async () => {
    const owner = await signUpVerified(ctx);
    const workspace = await createWorkspace(owner.browser);
    for (let i = 1; i < WORKSPACE_SEAT_LIMIT - 1; i++) await addMember(owner.browser, workspace.id);
    const results = await Promise.all([
      invite(owner.browser, workspace.id, uniqueEmail()),
      invite(owner.browser, workspace.id, uniqueEmail()),
    ]);
    expect(results.map((r) => r.status).sort((x, y) => x - y)).toEqual([201, 409]);
  });

  it("参加しない招待は期限切れで枠が戻り、期限切れの URL では参加できない", async () => {
    const owner = await signUpVerified(ctx);
    const workspace = await createWorkspace(owner.browser);
    const invitee = await signUpVerified(ctx);
    await invite(owner.browser, workspace.id, invitee.email);
    const token = ctx.mailer.lastToken(invitee.email);

    ctx.clock.advance(DAY + MINUTE);
    expect((await ctx.browser().get(`/api/invitations/${token}`)).status).toBe(404);
    const accept = await invitee.browser.post(`/api/invitations/${token}/accept`);
    expect(accept.status).toBe(404);
    expect(accept.body.error.code).toBe("INVITATION_INVALID");

    const members = await owner.browser.get(`/api/workspaces/${workspace.id}/members`);
    expect(members.body.seats.pendingInvitations).toBe(0);
    // 同じ宛先に改めて招待できる
    expect((await invite(owner.browser, workspace.id, invitee.email)).status).toBe(201);
  });

  it("保留中の招待は送信側で取り消せる", async () => {
    const owner = await signUpVerified(ctx);
    const workspace = await createWorkspace(owner.browser);
    const email = uniqueEmail();
    const created = await invite(owner.browser, workspace.id, email);
    const token = ctx.mailer.lastToken(email);

    const path = `/api/workspaces/${workspace.id}/invitations/${created.body.invitation.id}`;
    expect((await owner.browser.delete(path)).status).toBe(204);
    expect((await owner.browser.delete(path)).status).toBe(404);
    expect((await ctx.browser().get(`/api/invitations/${token}`)).status).toBe(404);
  });

  it("招待メールを送れなかった場合は枠を占有しない", async () => {
    const owner = await signUpVerified(ctx);
    const workspace = await createWorkspace(owner.browser);
    ctx.mailer.failNext = true;
    const email = uniqueEmail();
    const failed = await invite(owner.browser, workspace.id, email);
    expect(failed.status).toBe(502);
    const members = await owner.browser.get(`/api/workspaces/${workspace.id}/members`);
    expect(members.body.seats.pendingInvitations).toBe(0);
    expect((await invite(owner.browser, workspace.id, email)).status).toBe(201);
  });
});

describe("脱退・除名", () => {
  it("他のメンバーを除名でき、同期サーバーへ権限失効を伝える", async () => {
    const owner = await signUpVerified(ctx);
    const workspace = await createWorkspace(owner.browser);
    const member = await addMember(owner.browser, workspace.id);

    expect(
      (await owner.browser.delete(`/api/workspaces/${workspace.id}/members/${member.userId}`))
        .status,
    ).toBe(204);
    expect(ctx.sync.calls).toContainEqual({
      type: "memberRemoved",
      args: [workspace.id, member.userId],
    });
    expect((await member.browser.get(`/api/workspaces/${workspace.id}/members`)).status).toBe(404);
    expect((await member.browser.get("/api/workspaces")).body.workspaces).toEqual([]);
  });

  it("作成者が抜けても残ったメンバーの権限は変わらない。最後の 1 人は脱退できない", async () => {
    const owner = await signUpVerified(ctx);
    const workspace = await createWorkspace(owner.browser);
    const member = await addMember(owner.browser, workspace.id);

    expect(
      (await owner.browser.delete(`/api/workspaces/${workspace.id}/members/${owner.userId}`))
        .status,
    ).toBe(204);
    expect(
      (await member.browser.patch(`/api/workspaces/${workspace.id}`, { prefix: "NEW" })).status,
    ).toBe(200);

    const last = await member.browser.delete(
      `/api/workspaces/${workspace.id}/members/${member.userId}`,
    );
    expect(last.status).toBe(409);
    expect(last.body.error.code).toBe("LAST_MEMBER");
  });

  it("パスの ID は大文字の表記でも同じものとして扱い、同期サーバーへは小文字の ID で伝える", async () => {
    const owner = await signUpVerified(ctx);
    const workspace = await createWorkspace(owner.browser);
    const member = await addMember(owner.browser, workspace.id);
    const upperWorkspace = workspace.id.toUpperCase();

    expect((await owner.browser.get(`/api/workspaces/${upperWorkspace}/members`)).status).toBe(200);
    expect(
      (
        await owner.browser.delete(
          `/api/workspaces/${upperWorkspace}/members/${member.userId.toUpperCase()}`,
        )
      ).status,
    ).toBe(204);
    expect(ctx.sync.calls).toContainEqual({
      type: "memberRemoved",
      args: [workspace.id, member.userId],
    });
  });

  it("所属していない利用者の除名は 404", async () => {
    const owner = await signUpVerified(ctx);
    const workspace = await createWorkspace(owner.browser);
    const stranger = await signUpVerified(ctx);
    const res = await owner.browser.delete(
      `/api/workspaces/${workspace.id}/members/${stranger.userId}`,
    );
    expect(res.status).toBe(404);
  });
});
