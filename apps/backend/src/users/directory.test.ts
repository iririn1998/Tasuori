import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createClerkUserDirectory } from "./directory.ts";

const requests: URL[] = [];

const users = [
  {
    object: "user",
    id: "user_1",
    first_name: "たろう",
    image_url: "https://img.example.com/1",
    email_addresses: [
      {
        object: "email_address",
        id: "idn_1",
        email_address: "taro@example.com",
        verification: { status: "verified", strategy: "email_code" },
        linked_to: [],
      },
      {
        object: "email_address",
        id: "idn_2",
        email_address: "pending@example.com",
        verification: { status: "unverified", strategy: "email_code" },
        linked_to: [],
      },
      {
        object: "email_address",
        id: "idn_4",
        email_address: "added@example.com",
        verification: null,
        linked_to: [],
      },
    ],
  },
  {
    object: "user",
    id: "user_2",
    first_name: null,
    image_url: "https://img.example.com/2",
    email_addresses: [
      {
        object: "email_address",
        id: "idn_3",
        email_address: "hanako@example.com",
        verification: { status: "verified", strategy: "oauth_google" },
        linked_to: [],
      },
    ],
  },
];

// Clerk の Backend API の代わりに、受け取った問い合わせを記録して users を返す
const server = serve({
  fetch: new Hono().get("/v1/users", (c) => {
    requests.push(new URL(c.req.url));
    const ids = c.req.queries("user_id") ?? [];
    const emails = c.req.queries("email_address") ?? [];
    return c.json(
      users.filter(
        ({ id, email_addresses }) =>
          ids.includes(id) ||
          email_addresses.some(({ email_address }) => emails.includes(email_address)),
      ),
    );
  }).fetch,
  port: 0,
});
const address = server.address();
const port = typeof address === "object" && address ? address.port : 0;

const directory = createClerkUserDirectory({
  secretKey: "sk_test_dummy",
  apiUrl: `http://localhost:${port}`,
});

beforeEach(() => {
  requests.length = 0;
});

afterAll(() => {
  server.close();
});

describe("getProfiles", () => {
  it("ユーザー ID ごとに、ニックネームとアバターを返す", async () => {
    const profiles = await directory.getProfiles(["user_1", "user_2"]);

    expect(profiles).toEqual(
      new Map([
        ["user_1", { name: "たろう", imageUrl: "https://img.example.com/1" }],
        ["user_2", { name: null, imageUrl: "https://img.example.com/2" }],
      ]),
    );
  });

  it("重複を除いた人数を limit に渡し、件数は数えない", async () => {
    await directory.getProfiles(["user_1", "user_2", "user_1"]);

    expect(requests).toHaveLength(1);
    expect(requests[0].searchParams.getAll("user_id")).toEqual(["user_1", "user_2"]);
    expect(requests[0].searchParams.get("limit")).toBe("2");
  });

  it("ユーザー ID が空なら、問い合わせずに空を返す", async () => {
    expect(await directory.getProfiles([])).toEqual(new Map());
    expect(requests).toEqual([]);
  });
});

describe("getVerifiedEmails", () => {
  it("確認済みのメールアドレスだけを返す", async () => {
    expect(await directory.getVerifiedEmails(["user_1", "user_2"])).toEqual([
      "taro@example.com",
      "hanako@example.com",
    ]);
  });

  it("ユーザー ID が空なら、問い合わせずに空を返す", async () => {
    expect(await directory.getVerifiedEmails([])).toEqual([]);
    expect(requests).toEqual([]);
  });
});

describe("getIdsByVerifiedEmail", () => {
  it("そのメールアドレスを確認済みの人だけを返す", async () => {
    expect(await directory.getIdsByVerifiedEmail("hanako@example.com")).toEqual(["user_2"]);
    expect(await directory.getIdsByVerifiedEmail("pending@example.com")).toEqual([]);
    expect(await directory.getIdsByVerifiedEmail("added@example.com")).toEqual([]);
    expect(await directory.getIdsByVerifiedEmail("nobody@example.com")).toEqual([]);
  });

  it("空白と大文字をそろえてから、件数の上限を付けて問い合わせる", async () => {
    expect(await directory.getIdsByVerifiedEmail(" Hanako@Example.com ")).toEqual(["user_2"]);

    expect(requests).toHaveLength(1);
    expect(requests[0].searchParams.getAll("email_address")).toEqual(["hanako@example.com"]);
    expect(requests[0].searchParams.get("limit")).toBe("100");
  });

  it("メールアドレスが空なら、問い合わせずに空を返す", async () => {
    expect(await directory.getIdsByVerifiedEmail(" ")).toEqual([]);
    expect(requests).toEqual([]);
  });
});
