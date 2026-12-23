import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import * as v from "valibot";
import { useUrlQuery } from "./useUrlQuery.ts";

const schema = v.object({
  keyword: v.optional(v.string(), ""),
  page: v.optional(v.pipe(v.number(), v.minValue(1)), 1),
  status: v.optional(v.picklist(["todo", "done"])),
  labels: v.optional(v.array(v.string()), []),
});

let container: HTMLDivElement;
let root: Root;
let current: ReturnType<typeof useUrlQuery<typeof schema>>;

const UseUrlQuery = () => {
  const urlQuery = useUrlQuery(schema);
  useEffect(() => {
    current = urlQuery;
  });
  return null;
};

const renderAt = async (url: string) => {
  const rootRoute = createRootRoute();
  const router = createRouter({
    routeTree: rootRoute.addChildren([
      createRoute({
        getParentRoute: () => rootRoute,
        path: "/projects/$projectId",
        component: UseUrlQuery,
      }),
    ]),
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  await act(async () => root.render(<RouterProvider router={router} />));
  return router;
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("scrollTo", vi.fn());
  container = document.createElement("div");
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

describe("useUrlQuery", () => {
  it("クエリをスキーマの型に変換して返す", async () => {
    await renderAt('/projects/1?keyword=買い物&page=2&status=done&labels=["a","b"]');
    expect(current.query).toEqual({
      keyword: "買い物",
      page: 2,
      status: "done",
      labels: ["a", "b"],
    });
  });

  it("クエリがなければ、スキーマのデフォルト値を返す", async () => {
    await renderAt("/projects/1");
    expect(current.query).toEqual({ keyword: "", page: 1, labels: [] });
  });

  it("不正な値だけを未指定として扱う", async () => {
    await renderAt('/projects/1?keyword=買い物&page=0&status=unknown&labels=["a",1]');
    expect(current.query).toEqual({ keyword: "買い物", page: 1, labels: [] });
  });

  it("指定した値だけを更新し、パスと他のクエリは残す", async () => {
    const router = await renderAt("/projects/1?keyword=買い物&other=x");
    await act(async () => current.setQuery({ page: 2 }));
    expect(current.query).toEqual({ keyword: "買い物", page: 2, labels: [] });
    expect(router.state.location.pathname).toBe("/projects/1");
    expect(router.state.location.search).toEqual({ keyword: "買い物", other: "x", page: 2 });
  });

  it("続けて更新しても、すべての値を反映する", async () => {
    await renderAt("/projects/1");
    await act(async () => {
      current.setQuery({ keyword: "買い物" });
      current.setQuery({ page: 2 });
    });
    expect(current.query).toEqual({ keyword: "買い物", page: 2, labels: [] });
  });

  it("数字だけの文字列を設定しても、文字列のまま返す", async () => {
    await renderAt("/projects/1");
    await act(async () => current.setQuery({ keyword: "2026" }));
    expect(current.query.keyword).toBe("2026");
  });

  it("undefined を設定すると、URL から取り除く", async () => {
    const router = await renderAt("/projects/1?page=2&status=done");
    await act(async () => current.setQuery({ status: undefined }));
    expect(current.query.status).toBeUndefined();
    expect(router.state.location.href).toBe("/projects/1?page=2");
  });

  it("更新すると履歴を追加し、replace を指定すると履歴を置き換える", async () => {
    const router = await renderAt("/projects/1");
    await act(async () => current.setQuery({ page: 2 }));
    expect(router.history.length).toBe(2);

    await act(async () => current.setQuery({ page: 3 }, { replace: true }));
    expect(router.history.length).toBe(2);
    expect(current.query.page).toBe(3);
  });
});
