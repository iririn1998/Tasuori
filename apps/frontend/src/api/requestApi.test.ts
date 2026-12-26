import { ApiError, requestApi } from "./requestApi.ts";

const getToken = vi.hoisted(() => vi.fn<() => Promise<string | null>>());

vi.mock("@clerk/react", () => ({ getToken }));

const fetchMock = vi.fn<typeof fetch>();

const lastRequest = () => {
  const [url, init] = fetchMock.mock.lastCall ?? [];
  return { url, method: init?.method, headers: new Headers(init?.headers), body: init?.body };
};

beforeEach(() => {
  getToken.mockResolvedValue("token");
  fetchMock.mockResolvedValue(Response.json({ ok: true }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("requestApi", () => {
  it("/api の下を、Clerk のトークンを付けて GET で呼び、応答の JSON を返す", async () => {
    expect(await requestApi("/workspaces")).toEqual({ ok: true });

    const { url, method, headers, body } = lastRequest();
    expect(url).toBe("/api/workspaces");
    expect(method).toBe("GET");
    expect(headers.get("Authorization")).toBe("Bearer token");
    expect(headers.has("Content-Type")).toBe(false);
    expect(body).toBeUndefined();
  });

  it("本文があれば、JSON にして送る", async () => {
    await requestApi("/workspaces", { method: "POST", body: { name: "制作チーム" } });

    const { method, headers, body } = lastRequest();
    expect(method).toBe("POST");
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(body).toBe('{"name":"制作チーム"}');
  });

  it("トークンがなければ、Authorization を付けない", async () => {
    getToken.mockResolvedValue(null);

    await requestApi("/workspaces");

    expect(lastRequest().headers.has("Authorization")).toBe(false);
  });

  it("204 なら、本文を読まずに undefined を返す", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    expect(await requestApi("/workspaces/1", { method: "DELETE" })).toBeUndefined();
  });

  it("409 なら、断られた理由の code を ApiError に入れる", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ error: "Conflict", code: "WORKSPACE_LIMIT_REACHED" }, { status: 409 }),
    );

    const error = await requestApi("/workspaces").catch((error: unknown) => error);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: "WORKSPACE_LIMIT_REACHED" });
  });

  it("409 以外の失敗は、本文を読まずに状態コードだけを ApiError に入れる", async () => {
    fetchMock.mockResolvedValue(new Response("Bad Gateway", { status: 502 }));

    const error = await requestApi("/workspaces").catch((error: unknown) => error);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 502, code: undefined });
  });
});
