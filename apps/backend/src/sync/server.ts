import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import {
  type Connection,
  type Document,
  Hocuspocus,
  type onAuthenticatePayload,
  type onStatelessPayload,
  type onStoreDocumentPayload,
} from "@hocuspocus/server";
import {
  SYNC_CLOSE_REASONS,
  SYNC_PATH,
  type SyncServerMessage,
  encodeSavedSnapshot,
  isDocumentSaved,
  mainDocumentName,
  parseDocumentName,
} from "@tasuori/shared";
import { eq } from "drizzle-orm";
import { parse as parseCookie } from "hono/utils/cookie";
import { type RawData, type WebSocket, WebSocketServer } from "ws";
import * as Y from "yjs";
import { SESSION_COOKIE_NAME, findActiveSession, validateSessionToken } from "../auth/session.ts";
import type { SyncGateway } from "../context.ts";
import { crdtDocuments, workspaceMembers, workspaces } from "../db/schema.ts";
import type { Db } from "../db/types.ts";
import type { Clock } from "../lib/clock.ts";
import { isWorkspaceMember } from "../workspaces/service.ts";
import { MainDocumentState } from "./main-document.ts";
import { allocateTaskNumbers, loadTaskNumbers } from "./numbering.ts";
import { SERVER_ORIGIN } from "./origin.ts";
import {
  findUnnumberedTaskIds,
  getTasksMap,
  repairMainDocument,
  unassignTasks,
} from "./task-repair.ts";

// 同期サーバー（仕様書 08 データ保存と共同編集の設計 / 09 認証・整合性の確認 / 11 Hocuspocus の同期処理）
//
// - 接続時（WebSocket の upgrade）に接続元のオリジンと Cookie のセッションを確認する。
// - onAuthenticate で文書名と所属を確認する。接続後もセッションの失効・期限切れ、脱退・除名を反映して接続を切る。
// - onLoadDocument で保存状態を復元し、onStoreDocument で変更を永続化する。未採番のタスクには採番記録を確認してから番号を割り当てる。
// - DB への保存が確定した後に、端末へ保存結果（保存した時点のスナップショット。削除も含めて判定できる）を送る。

/** 同期接続ごとの情報。DirectConnection（サーバー内部の接続）では空。 */
export type SyncContext = {
  userId?: string;
  sessionId?: string;
  sessionExpiresAt?: number;
  workspaceId?: string;
};

export type SyncServerOptions = {
  db: Db;
  clock: Clock;
  allowedOrigins: readonly string[];
  /** 保存の間隔（最後の変更からの待ち時間と最大の待ち時間） */
  debounce?: number;
  maxDebounce?: number;
  /** 保存に失敗したときの再試行の間隔 */
  storeRetryMs?: number;
  /** WebSocket の死活確認の間隔 */
  heartbeatMs?: number;
};

const MAX_MESSAGE_BYTES = 16 * 1024 * 1024;
/** アプリ定義の WebSocket の close コード */
const CLOSE_CODE_SESSION_REVOKED = 4401;
const CLOSE_CODE_ACCESS_REVOKED = 4403;

/** Hocuspocus が拒否理由として端末へ送る reason を持つ例外（message は空にしてログに出さない） */
class SyncDenied extends Error {
  readonly reason: string;
  readonly code = CLOSE_CODE_ACCESS_REVOKED;

  constructor(reason: string) {
    super();
    this.reason = reason;
  }
}

const toUint8Array = (data: RawData): Uint8Array => {
  if (Array.isArray(data)) return new Uint8Array(Buffer.concat(data));
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
};

const rejectUpgrade = (socket: Duplex, status: 401 | 403 | 404 | 500, message: string) => {
  if (socket.destroyed) return;
  socket.end(`HTTP/1.1 ${status} ${message}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
};

export class SyncServer {
  readonly hocuspocus: Hocuspocus<SyncContext>;
  readonly gateway: SyncGateway;

  private readonly db: Db;
  private readonly clock: Clock;
  private readonly allowedOrigins: ReadonlySet<string>;
  private readonly storeRetryMs: number;
  private readonly wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES });
  private readonly mainStates = new Map<string, MainDocumentState>();
  /** 文書ごとの最後の保存結果。接続してきた端末に、保存済みの範囲を知らせるために使う。 */
  private readonly lastSaved = new Map<string, Extract<SyncServerMessage, { type: "saved" }>>();
  private readonly socketsBySession = new Map<string, Set<WebSocket>>();
  private readonly aliveSockets = new WeakSet<WebSocket>();
  private readonly retryTimers = new Map<string, NodeJS.Timeout>();
  private readonly heartbeat: NodeJS.Timeout;

  constructor(options: SyncServerOptions) {
    this.db = options.db;
    this.clock = options.clock;
    this.allowedOrigins = new Set(options.allowedOrigins);
    this.storeRetryMs = options.storeRetryMs ?? 15_000;

    this.hocuspocus = new Hocuspocus<SyncContext>({
      name: "tasuori-sync",
      quiet: true,
      debounce: options.debounce ?? 2_000,
      maxDebounce: options.maxDebounce ?? 10_000,
      onAuthenticate: (payload) => this.authenticate(payload),
      connected: ({ connection }) => this.onConnected(connection),
      beforeHandleMessage: ({ context }) => this.checkSession(context),
      onLoadDocument: ({ documentName, document }) => this.loadDocument(documentName, document),
      afterLoadDocument: ({ documentName, document }) =>
        this.afterLoadDocument(documentName, document),
      onStoreDocument: (payload) => this.storeDocument(payload),
      onStateless: (payload) => this.handleStateless(payload),
      afterUnloadDocument: async ({ documentName }) => this.forgetDocument(documentName),
    });

    this.gateway = {
      revokeSessions: (sessionIds) => this.revokeSessions(sessionIds),
      memberAdded: (workspaceId, userId) => {
        this.mainStates.get(mainDocumentName(workspaceId))?.members.add(userId);
      },
      memberRemoved: (workspaceId, userId) => this.memberRemoved(workspaceId, userId),
      workspaceDeleted: async (workspaceId) => {
        this.closeConnections(
          (context) => context.workspaceId === workspaceId,
          SYNC_CLOSE_REASONS.workspaceDeleted,
        );
      },
    };

    // 応答のない WebSocket を切る。pong は接続の活動として Hocuspocus にも伝える。
    this.heartbeat = setInterval(() => {
      for (const ws of this.wss.clients) {
        if (!this.aliveSockets.has(ws)) {
          ws.terminate();
          continue;
        }
        this.aliveSockets.delete(ws);
        ws.ping();
      }
    }, options.heartbeatMs ?? 30_000);
    this.heartbeat.unref();
  }

  // ---- WebSocket の受け付け ----------------------------------------------------

  /** HTTP サーバーの upgrade イベントに渡す */
  handleUpgrade = (request: IncomingMessage, socket: Duplex, head: Buffer): void => {
    this.upgrade(request, socket, head).catch((error: unknown) => {
      console.error("[sync] upgrade failed", error);
      rejectUpgrade(socket, 500, "Internal Server Error");
    });
  };

  private async upgrade(request: IncomingMessage, socket: Duplex, head: Buffer) {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (url.pathname !== SYNC_PATH) return rejectUpgrade(socket, 404, "Not Found");

    // 接続元の確認（別サイトのページからの WebSocket 接続を拒否する）
    const origin = request.headers.origin;
    if (!origin || !this.allowedOrigins.has(origin)) return rejectUpgrade(socket, 403, "Forbidden");

    const token = parseCookie(request.headers.cookie ?? "", SESSION_COOKIE_NAME)[
      SESSION_COOKIE_NAME
    ];
    const auth = token ? await validateSessionToken(this.db, token, this.clock.now()) : null;
    if (!auth) return rejectUpgrade(socket, 401, "Unauthorized");
    if (auth.user.emailVerifiedAt === null) return rejectUpgrade(socket, 403, "Forbidden");
    if (socket.destroyed) return;

    this.wss.handleUpgrade(request, socket, head, (ws) => {
      const headers = new Headers();
      for (const [key, value] of Object.entries(request.headers)) {
        if (typeof value === "string") headers.set(key, value);
      }
      const context: SyncContext = {
        userId: auth.user.id,
        sessionId: auth.session.id,
        sessionExpiresAt: auth.session.expiresAt.getTime(),
      };
      const connection = this.hocuspocus.handleConnection(
        ws,
        new Request(new URL(request.url ?? "/", "http://localhost"), { headers }),
        context,
      );

      const sessionSockets = this.socketsBySession.get(auth.session.id) ?? new Set();
      sessionSockets.add(ws);
      this.socketsBySession.set(auth.session.id, sessionSockets);
      this.aliveSockets.add(ws);
      const stopWatchingExpiry = this.watchSessionExpiry(
        ws,
        auth.session.id,
        auth.session.expiresAt,
      );

      ws.on("message", (data) => connection.handleMessage(toUint8Array(data)));
      ws.on("pong", () => {
        this.aliveSockets.add(ws);
        connection.touch();
      });
      ws.on("error", (error) => console.error("[sync] websocket error", error));
      ws.on("close", (code, reason) => {
        stopWatchingExpiry();
        sessionSockets.delete(ws);
        if (sessionSockets.size === 0) this.socketsBySession.delete(auth.session.id);
        connection.handleClose({ code, reason: reason.toString() });
      });
    });
  }

  // ---- 認証と権限 --------------------------------------------------------------

  /** 文書ごとの認証。文書名の形式、セッションの有効性、チームへの所属を確認する。 */
  private async authenticate({ documentName, context }: onAuthenticatePayload<SyncContext>) {
    const parsed = parseDocumentName(documentName);
    if (!parsed || !context.userId || !context.sessionId)
      throw new SyncDenied(SYNC_CLOSE_REASONS.forbidden);
    const session = await findActiveSession(this.db, context.sessionId, this.clock.now());
    if (!session) throw new SyncDenied(SYNC_CLOSE_REASONS.sessionRevoked);
    if (!(await isWorkspaceMember(this.db, parsed.workspaceId, context.userId))) {
      throw new SyncDenied(SYNC_CLOSE_REASONS.forbidden);
    }
    return { workspaceId: parsed.workspaceId, sessionExpiresAt: session.expiresAt.getTime() };
  }

  private async onConnected(connection: Connection<SyncContext>) {
    const { workspaceId, userId } = connection.context;
    // 認証から接続確立までの間に除名された場合に備えて、所属を確認し直す
    if (!workspaceId || !userId || !(await isWorkspaceMember(this.db, workspaceId, userId))) {
      connection.close({
        code: CLOSE_CODE_ACCESS_REVOKED,
        reason: SYNC_CLOSE_REASONS.membershipRevoked,
      });
      return;
    }
    const saved = this.lastSaved.get(connection.document.name);
    if (saved) connection.sendStateless(JSON.stringify(saved));
  }

  /**
   * セッションの有効期限が来たら DB で確かめ直し、延長されていなければ接続を切る（受信だけの端末にも更新を送らない）。
   * 延長されていれば、新しい期限で確かめ直す。戻り値の関数で監視をやめる。
   */
  private watchSessionExpiry(ws: WebSocket, sessionId: string, expiresAt: Date): () => void {
    let cancel = () => {};
    const watch = (at: Date) => {
      cancel = this.clock.schedule(at, () => {
        findActiveSession(this.db, sessionId, this.clock.now())
          .then((session) => {
            if (ws.readyState !== ws.OPEN) return;
            if (session) watch(session.expiresAt);
            else ws.close(CLOSE_CODE_SESSION_REVOKED, SYNC_CLOSE_REASONS.sessionRevoked);
          })
          .catch((error: unknown) => {
            // 確かめられなかったときは安全側に倒して切る（端末は再接続時に改めて認証される）
            console.error("[sync] failed to revalidate session", error);
            if (ws.readyState === ws.OPEN)
              ws.close(CLOSE_CODE_SESSION_REVOKED, SYNC_CLOSE_REASONS.sessionRevoked);
          });
      });
    };
    watch(expiresAt);
    return () => cancel();
  }

  /** 受信のたびにセッションの期限を確認する。期限を過ぎていれば DB で延長の有無を確かめる。 */
  private async checkSession(context: SyncContext) {
    if (!context.sessionId) return;
    if (
      context.sessionExpiresAt !== undefined &&
      this.clock.now().getTime() < context.sessionExpiresAt
    )
      return;
    const session = await findActiveSession(this.db, context.sessionId, this.clock.now());
    if (!session) throw new SyncDenied(SYNC_CLOSE_REASONS.sessionRevoked);
    context.sessionExpiresAt = session.expiresAt.getTime();
  }

  private revokeSessions(sessionIds: readonly string[]) {
    for (const sessionId of sessionIds) {
      for (const ws of this.socketsBySession.get(sessionId) ?? []) {
        ws.close(CLOSE_CODE_SESSION_REVOKED, SYNC_CLOSE_REASONS.sessionRevoked);
      }
    }
  }

  /** 条件に合う文書接続を閉じる。WebSocket 自体は他のチームの文書のために残す。 */
  private closeConnections(predicate: (context: SyncContext) => boolean, reason: string) {
    for (const document of this.hocuspocus.documents.values()) {
      for (const connection of document.getConnections()) {
        if (predicate(connection.context))
          connection.close({ code: CLOSE_CODE_ACCESS_REVOKED, reason });
      }
    }
  }

  /** 脱退・除名：対象の接続を切り、そのチームで担当していたタスクを未割当に戻す */
  private async memberRemoved(workspaceId: string, userId: string) {
    const documentName = mainDocumentName(workspaceId);
    this.mainStates.get(documentName)?.members.remove(userId);
    this.closeConnections(
      (context) => context.workspaceId === workspaceId && context.userId === userId,
      SYNC_CLOSE_REASONS.membershipRevoked,
    );

    const loaded =
      this.hocuspocus.documents.has(documentName) ||
      this.hocuspocus.loadingDocuments.has(documentName);
    if (!loaded) {
      const [stored] = await this.db
        .select({ name: crdtDocuments.name })
        .from(crdtDocuments)
        .where(eq(crdtDocuments.name, documentName));
      if (!stored) return;
    }
    // 読み込み時の点検でも所属していない担当者は外れるが、読み込み済みの文書のために明示的に戻す
    const direct = await this.hocuspocus.openDirectConnection(documentName, {});
    try {
      await direct.transact((document) => unassignTasks(document, userId));
    } finally {
      await direct.disconnect();
    }
  }

  // ---- 文書の読み込みと保存 ----------------------------------------------------

  private async loadDocument(documentName: string, document: Document) {
    const parsed = parseDocumentName(documentName);
    if (!parsed) throw new Error(`Invalid document name: ${documentName}`);
    if (parsed.kind === "main") {
      this.mainStates.set(
        documentName,
        new MainDocumentState(parsed.workspaceId, () => this.clock.now()),
      );
    }
    try {
      const [stored] = await this.db
        .select({ state: crdtDocuments.state, updatedAt: crdtDocuments.updatedAt })
        .from(crdtDocuments)
        .where(eq(crdtDocuments.name, documentName));
      if (stored) {
        Y.applyUpdate(document, stored.state);
        this.lastSaved.set(documentName, {
          type: "saved",
          snapshot: encodeSavedSnapshot(document),
          savedAt: stored.updatedAt.toISOString(),
        });
      }
    } catch (error) {
      this.forgetDocument(documentName);
      throw error;
    }
  }

  /** 一覧用の文書を読み込んだら、所属を読み、全体を点検してから端末の変更の監視を始める */
  private async afterLoadDocument(documentName: string, document: Document) {
    const state = this.mainStates.get(documentName);
    if (!state) return;
    const [members, numbers] = await Promise.all([
      this.db
        .select({ userId: workspaceMembers.userId })
        .from(workspaceMembers)
        .where(eq(workspaceMembers.workspaceId, state.workspaceId)),
      loadTaskNumbers(this.db, state.workspaceId),
    ]);
    state.members.load(members.map((member) => member.userId));
    const context = { memberIds: state.members.current, now: this.clock.now(), actorId: null };
    document.transact(() => repairMainDocument(document, context, numbers), SERVER_ORIGIN);
    state.attach(document);
  }

  private async storeDocument(payload: onStoreDocumentPayload<SyncContext>) {
    const { document, documentName } = payload;
    const parsed = parseDocumentName(documentName);
    if (!parsed) return;

    // ここから DB の確定までの間に届いた変更は、次の保存に含める。
    // 保存結果には、保存する内容と同じ時点のスナップショット（削除を含む）を使う。
    const snapshot = encodeSavedSnapshot(document);
    const update = Y.encodeStateAsUpdate(document);
    const state = this.mainStates.get(documentName);
    const unnumbered = state ? findUnnumberedTaskIds(document) : [];
    const dirtyTaskIds = state?.takeDirtyTaskIds() ?? new Set<string>();
    const now = this.clock.now();

    let numbers: Map<string, string> | null;
    try {
      numbers = await this.db.transaction(async (tx) => {
        // 採番があるときはカウンターを更新するため FOR UPDATE。それ以外は削除と競合しないよう KEY SHARE。
        const [workspace] = await tx
          .select()
          .from(workspaces)
          .where(eq(workspaces.id, parsed.workspaceId))
          .for(unnumbered.length > 0 ? "update" : "key share");
        if (!workspace) return null; // チームが削除された
        const allocated =
          unnumbered.length > 0
            ? await allocateTaskNumbers(tx, workspace, unnumbered)
            : new Map<string, string>();
        await tx
          .insert(crdtDocuments)
          .values({
            name: documentName,
            workspaceId: parsed.workspaceId,
            state: update,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: crdtDocuments.name,
            set: { state: update, updatedAt: now },
          });
        return allocated;
      });
    } catch (error) {
      state?.restoreDirtyTaskIds(dirtyTaskIds);
      const failed: SyncServerMessage = {
        type: "save-failed",
        message: "サーバーへの保存に失敗しました",
      };
      document.broadcastStateless(JSON.stringify(failed));
      this.scheduleRetry(payload);
      throw error;
    }
    this.clearRetry(documentName);
    if (numbers === null) return;

    // 番号と保存日時はサーバーの記録を正とし、DB の確定後に端末へ反映する
    const savedAt = now.toISOString();
    if (state && (numbers.size > 0 || dirtyTaskIds.size > 0)) {
      const allocated = numbers;
      document.transact(() => {
        const tasks = getTasksMap(document);
        for (const [taskId, displayId] of allocated) {
          const task = tasks.get(taskId);
          if (task instanceof Y.Map && task.get("displayId") !== displayId)
            task.set("displayId", displayId);
        }
        for (const taskId of dirtyTaskIds) {
          const task = tasks.get(taskId);
          if (task instanceof Y.Map) task.set("savedAt", savedAt);
        }
      }, SERVER_ORIGIN);
    }

    const saved: Extract<SyncServerMessage, { type: "saved" }> = {
      type: "saved",
      snapshot,
      savedAt,
    };
    this.lastSaved.set(documentName, saved);
    document.broadcastStateless(JSON.stringify(saved));
  }

  /**
   * 端末からの保存の要求。文書のすべての変更（削除を含む）が最後の保存に含まれていれば、その保存結果を返す。
   * そうでなければ（保存中・保存待ち・保存の失敗を含む）すぐに保存し、確定してから保存結果を送る。
   */
  private async handleStateless({ connection, document, payload }: onStatelessPayload) {
    let message: unknown;
    try {
      message = JSON.parse(payload);
    } catch {
      return;
    }
    if (
      typeof message !== "object" ||
      message === null ||
      !("type" in message) ||
      message.type !== "save-request"
    ) {
      return;
    }
    const saved = this.lastSaved.get(document.name);
    if (saved && isDocumentSaved(document, saved.snapshot)) {
      connection.sendStateless(JSON.stringify(saved));
      return;
    }
    this.requestStore(document);
  }

  private requestStore(document: Document) {
    void this.hocuspocus.storeDocumentHooks(
      document,
      {
        clientsCount: document.getConnectionsCount(),
        document,
        documentName: document.name,
        instance: this.hocuspocus,
        lastContext: {},
        lastTransactionOrigin: SERVER_ORIGIN,
      },
      true,
    );
  }

  private scheduleRetry(payload: onStoreDocumentPayload<SyncContext>) {
    const { documentName, document } = payload;
    if (this.retryTimers.has(documentName)) return;
    const timer = setTimeout(() => {
      this.retryTimers.delete(documentName);
      if (this.hocuspocus.documents.get(documentName) === document) this.requestStore(document);
    }, this.storeRetryMs);
    timer.unref();
    this.retryTimers.set(documentName, timer);
  }

  private clearRetry(documentName: string) {
    clearTimeout(this.retryTimers.get(documentName));
    this.retryTimers.delete(documentName);
  }

  private forgetDocument(documentName: string) {
    this.mainStates.get(documentName)?.detach();
    this.mainStates.delete(documentName);
    this.lastSaved.delete(documentName);
    this.clearRetry(documentName);
  }

  // ---- 終了 --------------------------------------------------------------------

  /** 未保存の変更を保存してから、すべての接続を閉じる */
  async close(): Promise<void> {
    clearInterval(this.heartbeat);
    await this.hocuspocus.destroy();
    for (const ws of this.wss.clients) ws.terminate();
    for (const timer of this.retryTimers.values()) clearTimeout(timer);
    this.retryTimers.clear();
    await new Promise<void>((resolve) => this.wss.close(() => resolve()));
  }
}
