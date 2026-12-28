import { createSign, generateKeyPairSync } from "node:crypto";

const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});

export const TEST_APP_ORIGIN = "http://localhost:5173";

// トークンの署名を確かめる鍵（jwtKey）に、テストで作った公開鍵を渡す
export const testClerkKeys = {
  secretKey: "sk_test_dummy",
  publishableKey: `pk_test_${btoa("example.clerk.accounts.dev$")}`,
  jwtKey: publicKey,
};

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

// Clerk がセッショントークンを見分けるために使う JWT のヘッダー
const SESSION_TOKEN_CATEGORY = "cl_B7d4PD111AAA";
export const JWT_TEMPLATE_CATEGORY = "cl_B7d4PD222AAA";

export const createSessionToken = (
  userId: string,
  origin = TEST_APP_ORIGIN,
  { category = SESSION_TOKEN_CATEGORY, status = "active" } = {},
) => {
  const now = Math.floor(Date.now() / 1000);
  const header = encode({ alg: "RS256", typ: "JWT", kid: "ins_test", cat: category });
  const payload = encode({
    sub: userId,
    sid: "sess_123",
    sts: status,
    azp: origin,
    iss: "https://example.clerk.accounts.dev",
    iat: now,
    nbf: now,
    exp: now + 60,
  });
  const signature = createSign("RSA-SHA256")
    .update(`${header}.${payload}`)
    .sign(privateKey, "base64url");
  return `${header}.${payload}.${signature}`;
};
