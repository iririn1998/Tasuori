import type { ServerMessage, Viewing } from "./messages.ts";

const LEAVE_DELAY_MS = 5000;

type Connection = { send: (data: string) => void };

type Visit = {
  userId: string;
  // 切れた後、抜けたことを知らせるまでの間は undefined
  connection: Connection | undefined;
  viewing: Viewing | undefined;
  // 所属を確かめている途中の画面
  checking: Viewing | undefined;
  hasMoved: boolean;
};

type Dependencies = { isMember: (workspaceId: string, userId: string) => Promise<boolean> };

// だれがどのチームとタスクを開いているか。サーバーは 1 台の前提で、接続ごとにメモリー上に持つ
export const createPresence = ({ isMember }: Dependencies) => {
  const visits = new Set<Visit>();

  const broadcast = (workspaceId: string) => {
    const connections: (Connection | undefined)[] = [];
    const viewers: { userId: string; taskId: string | null }[] = [];
    for (const { userId, connection, viewing } of visits) {
      if (viewing?.workspaceId === workspaceId) {
        connections.push(connection);
        viewers.push({ userId, taskId: viewing.taskId });
      }
    }
    const message: ServerMessage = { type: "presence", workspaceId, viewers };
    const data = JSON.stringify(message);
    for (const connection of connections) {
      connection?.send(data);
    }
  };

  // すべて変えてから送る。1 つずつ送ると、ほかの人の画面で一瞬消えたり、二重に出たりする
  const change = (changes: [Visit, Viewing | undefined][]) => {
    const workspaceIds = new Set(
      changes.flatMap(([{ viewing }, next]) => [viewing?.workspaceId, next?.workspaceId]),
    );
    for (const [visit, next] of changes) {
      visit.viewing = next;
      if (!visit.connection && !next) {
        visits.delete(visit);
      }
    }
    for (const workspaceId of workspaceIds) {
      if (workspaceId) {
        broadcast(workspaceId);
      }
    }
  };

  const canView = async ({ workspaceId }: Viewing, userId: string) => {
    try {
      return await isMember(workspaceId, userId);
    } catch (error) {
      console.error("閲覧中のチームの所属を確かめられませんでした", error);
      return false;
    }
  };

  const move = async (visit: Visit, next: Viewing | undefined) => {
    visit.checking = next;
    const isAllowed = next !== undefined && (await canView(next, visit.userId));
    // 確かめている間に、次の画面へ移ったか、チームから外れたか、切れた
    if (visit.checking !== next) {
      return;
    }
    visit.checking = undefined;
    // 再読み込みでは、切れた分を待たずに消す。前からつながっている接続なら、
    // 別のウィンドウの再読み込みかもしれないので消さない
    const left = visit.hasMoved
      ? []
      : [...visits].filter(({ userId, connection }) => userId === visit.userId && !connection);
    visit.hasMoved = true;
    change([
      [visit, isAllowed ? next : undefined],
      ...left.map((other): [Visit, undefined] => [other, undefined]),
    ]);
  };

  const leave = (visit: Visit) => {
    visit.checking = undefined;
    visit.connection = undefined;
    if (!visit.viewing) {
      visits.delete(visit);
      return;
    }
    // 再読み込みで表示がちらつかないよう、少し待ってから知らせる
    setTimeout(() => change([[visit, undefined]]), LEAVE_DELAY_MS);
  };

  return {
    join: (userId: string, connection: Connection) => {
      const visit: Visit = {
        userId,
        connection,
        viewing: undefined,
        checking: undefined,
        hasMoved: false,
      };
      visits.add(visit);
      return {
        // チームの画面でなければ、undefined を渡す
        move: (next: Viewing | undefined) => move(visit, next),
        leave: () => leave(visit),
      };
    },
    // 外れた人の画面は URL が変わらず、次の画面を知らせてこないので、サーバーから消す
    removeMembers: (workspaceId: string, userIds: string[]) => {
      const targets = [...visits].filter(
        ({ userId, viewing, checking }) =>
          userIds.includes(userId) &&
          [viewing?.workspaceId, checking?.workspaceId].includes(workspaceId),
      );
      for (const visit of targets) {
        if (visit.checking?.workspaceId === workspaceId) {
          visit.checking = undefined;
        }
      }
      change(targets.map((visit) => [visit, undefined]));
    },
  };
};

export type Presence = ReturnType<typeof createPresence>;
