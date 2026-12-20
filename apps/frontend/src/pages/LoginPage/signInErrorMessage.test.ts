import { ClerkAPIResponseError } from "@clerk/react/errors";
import { defaultSignInErrorMessage, signInErrorMessage } from "./signInErrorMessage.ts";

const apiError = (code: string) => {
  return new ClerkAPIResponseError("error", { data: [{ code, message: code }], status: 422 });
};

describe("signInErrorMessage", () => {
  it("メールアドレスが見つからないときは、パスワード違いと同じ文言にする", () => {
    expect(signInErrorMessage(apiError("form_identifier_not_found"))).toBe(
      signInErrorMessage(apiError("form_password_incorrect")),
    );
  });

  it("確認コードが違うときは、コードの誤りを伝える", () => {
    expect(signInErrorMessage(apiError("form_code_incorrect"))).toBe(
      "確認コードが正しくありません。",
    );
  });

  it("知らないエラーコードなら、既定の文言にする", () => {
    expect(signInErrorMessage(apiError("unknown_code"))).toBe(defaultSignInErrorMessage);
  });

  it("Clerk の API エラーでなければ、既定の文言にする", () => {
    expect(signInErrorMessage(new Error("network"))).toBe(defaultSignInErrorMessage);
  });

  it.each([null, undefined, ""])("エラーが %o なら、既定の文言にする", (error) => {
    expect(signInErrorMessage(error)).toBe(defaultSignInErrorMessage);
  });
});
