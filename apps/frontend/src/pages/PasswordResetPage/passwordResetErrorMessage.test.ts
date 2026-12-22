import { ClerkAPIResponseError } from "@clerk/react/errors";
import {
  defaultPasswordResetErrorMessage,
  passwordResetErrorMessage,
} from "./passwordResetErrorMessage.ts";

const apiError = (code: string) => {
  return new ClerkAPIResponseError("error", { data: [{ code, message: code }], status: 422 });
};

describe("passwordResetErrorMessage", () => {
  it("メールアドレスが見つからないときは、未登録とは言わずにメールアドレスの確認を求める", () => {
    expect(passwordResetErrorMessage(apiError("form_identifier_not_found"))).toBe(
      "確認コードを送信できませんでした。メールアドレスを確認してください。",
    );
  });

  it("漏洩したパスワードのときは、別のパスワードを求める", () => {
    expect(passwordResetErrorMessage(apiError("form_password_pwned"))).toBe(
      "このパスワードは過去に漏洩したことが確認されています。別のパスワードにしてください。",
    );
  });

  it("確認コードが違うときは、コードの誤りを伝える", () => {
    expect(passwordResetErrorMessage(apiError("form_code_incorrect"))).toBe(
      "確認コードが正しくありません。",
    );
  });

  it("知らないエラーコードなら、既定の文言にする", () => {
    expect(passwordResetErrorMessage(apiError("unknown_code"))).toBe(
      defaultPasswordResetErrorMessage,
    );
  });

  it("Clerk の API エラーでなければ、既定の文言にする", () => {
    expect(passwordResetErrorMessage(new Error("network"))).toBe(defaultPasswordResetErrorMessage);
  });

  it.each([null, undefined, ""])("エラーが %o なら、既定の文言にする", (error) => {
    expect(passwordResetErrorMessage(error)).toBe(defaultPasswordResetErrorMessage);
  });

  it("既定の文言を渡したら、知らないエラーではその文言にする", () => {
    expect(passwordResetErrorMessage(apiError("unknown_code"), "既定")).toBe("既定");
    expect(passwordResetErrorMessage(new Error("network"), "既定")).toBe("既定");
    expect(passwordResetErrorMessage(null, "既定")).toBe("既定");
  });

  it("既定の文言を渡しても、知っているエラーコードならそのコードの文言にする", () => {
    expect(passwordResetErrorMessage(apiError("too_many_requests"), "既定")).toBe(
      "リクエストが多すぎます。しばらくしてから再度お試しください。",
    );
  });
});
