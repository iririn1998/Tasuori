import pg from "pg";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import {
  type ApiTestContext,
  TEST_DATABASE_URL,
  createApiTestContext,
  createPostgresTestDatabase,
  createWorkspace,
  signUpVerified,
} from "../test/harness.ts";

// チームの行のロックと確認の順序（仕様書 09 招待の直列化）。
// PGlite ではトランザクションが並行しないため、実際の PostgreSQL（TEST_DATABASE_URL）で確かめる。
//   例: TEST_DATABASE_URL=postgres://tasuori:tasuori@localhost:5432/tasuori pnpm test

let ctx: ApiTestContext;
let databaseUrl: string;
/** 別の接続で先にロックを取り、API の処理をロック待ちにする */
let other: pg.Client;

beforeEach(async () => {
  if (!TEST_DATABASE_URL) return;
  const database = await createPostgresTestDatabase(TEST_DATABASE_URL);
  databaseUrl = database.url;
  ctx = await createApiTestContext(database);
  other = new pg.Client({ connectionString: databaseUrl });
  await other.connect();
});

afterEach(async () => {
  if (!TEST_DATABASE_URL) return;
  await other.end();
  await ctx.background.drain();
  await ctx.close();
});

/** チームの行のロックを待っている問い合わせが現れるまで待つ */
const waitForLockWait = async () => {
  for (let i = 0; i < 200; i++) {
    const { rows } = await other.query<{ count: string }>(
      `SELECT count(*) FROM pg_stat_activity
       WHERE datname = current_database() AND wait_event_type = 'Lock' AND pid <> pg_backend_pid()`,
    );
    if (Number(rows[0]!.count) > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error("API の処理がロック待ちになりませんでした");
};

describe.skipIf(!TEST_DATABASE_URL)("ロック待ちの間に確定した変更の反映（PostgreSQL）", () => {
  it("除名がロック待ちの間に確定したら、除名されたメンバーは招待を作成できない", async () => {
    const owner = await signUpVerified(ctx);
    const workspace = await createWorkspace(owner.browser);
    const member = await signUpVerified(ctx);
    await owner.browser.post(`/api/workspaces/${workspace.id}/invitations`, {
      email: member.email,
    });
    await member.browser.post(`/api/invitations/${ctx.mailer.lastToken(member.email)}/accept`);

    // 除名のトランザクションがチームの行をロックしている間に、除名されるメンバーが招待を送る
    await other.query("BEGIN");
    await other.query("SELECT id FROM workspaces WHERE id = $1 FOR UPDATE", [workspace.id]);
    const invitation = member.browser.post(`/api/workspaces/${workspace.id}/invitations`, {
      email: "late@example.com",
    });
    await waitForLockWait();
    await other.query("DELETE FROM workspace_members WHERE workspace_id = $1 AND user_id = $2", [
      workspace.id,
      member.userId,
    ]);
    await other.query("COMMIT");

    expect((await invitation).status).toBe(404);
    const { rows } = await other.query(
      "SELECT id FROM workspace_invitations WHERE email = 'late@example.com'",
    );
    expect(rows).toHaveLength(0);
  });

  it("名前の変更がロック待ちの間に確定したら、変更前の名前ではチームを削除できない", async () => {
    const owner = await signUpVerified(ctx);
    const workspace = await createWorkspace(owner.browser, "旧チーム名");

    await other.query("BEGIN");
    await other.query("UPDATE workspaces SET name = '新チーム名' WHERE id = $1", [workspace.id]);
    const deletion = owner.browser.delete(`/api/workspaces/${workspace.id}`, {
      confirmName: "旧チーム名",
    });
    await waitForLockWait();
    await other.query("COMMIT");

    const response = await deletion;
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("WORKSPACE_NAME_MISMATCH");
    expect((await owner.browser.get("/api/workspaces")).body.workspaces).toHaveLength(1);
  });

  it("除名がロック待ちの間に確定したら、除名されたメンバーはチーム名を変更できない", async () => {
    const owner = await signUpVerified(ctx);
    const workspace = await createWorkspace(owner.browser, "チーム");
    const member = await signUpVerified(ctx);
    await owner.browser.post(`/api/workspaces/${workspace.id}/invitations`, {
      email: member.email,
    });
    await member.browser.post(`/api/invitations/${ctx.mailer.lastToken(member.email)}/accept`);

    await other.query("BEGIN");
    await other.query("SELECT id FROM workspaces WHERE id = $1 FOR UPDATE", [workspace.id]);
    const rename = member.browser.patch(`/api/workspaces/${workspace.id}`, { name: "乗っ取り" });
    await waitForLockWait();
    await other.query("DELETE FROM workspace_members WHERE workspace_id = $1 AND user_id = $2", [
      workspace.id,
      member.userId,
    ]);
    await other.query("COMMIT");

    expect((await rename).status).toBe(404);
    const { rows } = await other.query("SELECT name FROM workspaces WHERE id = $1", [workspace.id]);
    expect(rows[0].name).toBe("チーム");
  });
});
