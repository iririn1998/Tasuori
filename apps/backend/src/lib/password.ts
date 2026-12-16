import { argon2, randomBytes, timingSafeEqual, type Argon2Parameters } from "node:crypto";

// パスワードは Argon2id で保護する（仕様書 09 認証・整合性の確認）。
// Node.js 標準の crypto.argon2 を使い、PHC 文字列形式（$argon2id$v=19$m=...,t=...,p=...$salt$hash）で保存する。

type Argon2Options = { memory: number; passes: number; parallelism: number };

/** OWASP の推奨値（19 MiB, 2 回, 並列度 1） */
const DEFAULT_OPTIONS: Argon2Options = { memory: 19_456, passes: 2, parallelism: 1 };
const SALT_LENGTH = 16;
const TAG_LENGTH = 32;

const derive = (parameters: Argon2Parameters): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    argon2("argon2id", parameters, (error, key) => (error ? reject(error) : resolve(key)));
  });

const b64 = (buffer: Buffer) => buffer.toString("base64").replace(/=+$/, "");

export const hashPassword = async (
  password: string,
  options: Argon2Options = DEFAULT_OPTIONS,
): Promise<string> => {
  const salt = randomBytes(SALT_LENGTH);
  const hash = await derive({ message: password, nonce: salt, tagLength: TAG_LENGTH, ...options });
  return `$argon2id$v=19$m=${options.memory},t=${options.passes},p=${options.parallelism}$${b64(salt)}$${b64(hash)}`;
};

const PHC_PATTERN =
  /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/;

export const verifyPassword = async (password: string, encoded: string): Promise<boolean> => {
  const match = PHC_PATTERN.exec(encoded);
  if (!match) return false;
  const [, memory, passes, parallelism, salt, hash] = match;
  const expected = Buffer.from(hash!, "base64");
  const actual = await derive({
    message: password,
    nonce: Buffer.from(salt!, "base64"),
    tagLength: expected.length,
    memory: Number(memory),
    passes: Number(passes),
    parallelism: Number(parallelism),
  });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
};

let dummyHash: Promise<string> | undefined;

/** 存在しないアカウントでも同じだけ時間をかけ、応答時間から登録の有無が分からないようにする */
export const verifyDummyPassword = async (password: string): Promise<false> => {
  dummyHash ??= hashPassword("dummy-password-for-timing");
  await verifyPassword(password, await dummyHash);
  return false;
};
