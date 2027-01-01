import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import type { PresenceMessage } from "@/schema/realtimeMessageSchema.ts";
import { createViewingReporter } from "./createViewingReporter.ts";
import { presenceStore } from "./presenceStore.ts";

const send = vi.fn();
let router: ReturnType<typeof createTestRouter>;
let reporter: ReturnType<typeof createViewingReporter>;

const createTestRouter = () => {
  const rootRoute = createRootRoute();
  const teamRoute = createRoute({ getParentRoute: () => rootRoute, path: "/teams/$workspaceId" });
  return createRouter({
    routeTree: rootRoute.addChildren([
      createRoute({ getParentRoute: () => rootRoute, path: "/settings" }),
      teamRoute.addChildren([
        createRoute({ getParentRoute: () => teamRoute, path: "/tasks" }),
        createRoute({ getParentRoute: () => teamRoute, path: "/tasks/$taskId" }),
      ]),
    ]),
    history: createMemoryHistory({ initialEntries: ["/teams/a/tasks"] }),
  });
};

const open = async (href: string) => {
  router.history.push(href);
  await router.load();
};

const viewing = (workspaceId: string | null, taskId: string | null = null) => ({
  type: "viewing",
  workspaceId,
  taskId,
});

const presence: PresenceMessage = { type: "presence", workspaceId: "a", viewers: [] };

beforeEach(async () => {
  router = createTestRouter();
  await router.load();
  reporter = createViewingReporter(router, send);
});

afterEach(() => {
  reporter.dispose();
  presenceStore.clear();
  send.mockReset();
});

describe("createViewingReporter", () => {
  it("画面を移るたびに、開いているチームとタスクを伝える", async () => {
    await open("/teams/a/tasks/1");
    await open("/teams/b/tasks");
    await open("/settings");

    expect(send.mock.calls).toEqual([[viewing("a", "1")], [viewing("b")], [viewing(null)]]);
  });

  it("URL のほかの部分だけが変わったときは伝えない", async () => {
    await open("/teams/a/tasks?q=x");

    expect(send).not.toHaveBeenCalled();
  });

  it("report を呼ぶと、変わっていなくても伝える", () => {
    reporter.report();

    expect(send).toHaveBeenCalledExactlyOnceWith(viewing("a"));
  });

  it("別のチームへ移ったら一覧を空にし、同じチームの中なら残す", async () => {
    presenceStore.set(presence);

    await open("/teams/a/tasks/1");
    expect(presenceStore.getSnapshot()).toBe(presence);
    await open("/teams/b/tasks");

    expect(presenceStore.getSnapshot()).toBeNull();
  });

  it("止めた後は伝えない", async () => {
    reporter.dispose();

    await open("/teams/b/tasks");

    expect(send).not.toHaveBeenCalled();
  });
});
