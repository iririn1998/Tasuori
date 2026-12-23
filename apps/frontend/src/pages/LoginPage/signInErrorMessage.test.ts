import { ClerkAPIResponseError } from "@clerk/react/errors";
import { signInErrorMessage } from "./signInErrorMessage.ts";

const apiError = (...codes: string[]) =>
  new ClerkAPIResponseError("error", {
    data: codes.map((code) => ({ code, message: code })),
    status: 422,
  });

describe("signInErrorMessage", () => {
  it.each(["form_identifier_not_found", "form_password_incorrect", "strategy_for_user_invalid"])(
    "エラーコードが %s なら、メールアドレスとパスワードのどちらが違うかは伝えない",
    (code) => {
      expect(signInErrorMessage(apiError(code))).toBe(
        "メールアドレスまたはパスワードが正しくありません。",
      );
    },
  );

  it.each([
    ["form_code_incorrect", "確認コードが正しくありません。"],
    ["verification_expired", "確認コードの有効期限が切れました。コードを再送してください。"],
    ["verification_failed", "確認コードの入力回数が上限に達しました。コードを再送してください。"],
    [
      "user_locked",
      "ログインの失敗が続いたため、アカウントが一時的にロックされています。しばらくしてから再度お試しください。",
    ],
    ["too_many_requests", "リクエストが多すぎます。しばらくしてから再度お試しください。"],
    [
      "form_password_pwned",
      "このパスワードは過去に漏洩したことが確認されています。パスワードを再設定してください。",
    ],
  ])("エラーコードが %s なら、「%s」と伝える", (code, message) => {
    expect(signInErrorMessage(apiError(code))).toBe(message);
  });

  it.each([
    ["知らないエラーコード", apiError("unknown_code")],
    ["エラーコードのない API エラー", apiError()],
    ["API エラー以外のエラー", new Error("network")],
    ["null", null],
  ])("%s なら、既定の文言にする", (_, error) => {
    expect(signInErrorMessage(error)).toBe(
      "ログインできませんでした。時間をおいて再度お試しください。",
    );
  });

  it("既定の文言を渡したら、知らないエラーではその文言にする", () => {
    expect(signInErrorMessage(apiError("unknown_code"), "既定")).toBe("既定");
  });
});
