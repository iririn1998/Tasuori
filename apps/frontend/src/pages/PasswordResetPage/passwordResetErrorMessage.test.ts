import { ClerkAPIResponseError } from "@clerk/react/errors";
import { passwordResetErrorMessage } from "./passwordResetErrorMessage.ts";

const apiError = (...codes: string[]) =>
  new ClerkAPIResponseError("error", {
    data: codes.map((code) => ({ code, message: code })),
    status: 422,
  });

describe("passwordResetErrorMessage", () => {
  it("メールアドレスが見つからなければ、未登録とは言わずにメールアドレスの確認を求める", () => {
    expect(passwordResetErrorMessage(apiError("form_identifier_not_found"))).toBe(
      "確認コードを送信できませんでした。メールアドレスを確認してください。",
    );
  });

  it.each([
    [
      "form_password_length_too_short",
      "パスワードが短すぎます。より長いパスワードにしてください。",
    ],
    [
      "form_password_size_in_bytes_exceeded",
      "パスワードが長すぎます。より短いパスワードにしてください。",
    ],
    [
      "form_password_not_strong_enough",
      "パスワードの強度が不十分です。より推測されにくいパスワードにしてください。",
    ],
    [
      "form_password_pwned",
      "このパスワードは過去に漏洩したことが確認されています。別のパスワードにしてください。",
    ],
    ["form_code_incorrect", "確認コードが正しくありません。"],
    ["verification_expired", "確認コードの有効期限が切れました。コードを再送してください。"],
    ["verification_failed", "確認コードの入力回数が上限に達しました。コードを再送してください。"],
    ["user_locked", "アカウントが一時的にロックされています。しばらくしてから再度お試しください。"],
    ["too_many_requests", "リクエストが多すぎます。しばらくしてから再度お試しください。"],
  ])("エラーコードが %s なら、「%s」と伝える", (code, message) => {
    expect(passwordResetErrorMessage(apiError(code))).toBe(message);
  });

  it.each([
    ["知らないエラーコード", apiError("unknown_code")],
    ["エラーコードのない API エラー", apiError()],
    ["API エラー以外のエラー", new Error("network")],
    ["null", null],
  ])("%s なら、既定の文言にする", (_, error) => {
    expect(passwordResetErrorMessage(error)).toBe(
      "パスワードを再設定できませんでした。時間をおいて再度お試しください。",
    );
  });

  it("既定の文言を渡したら、知らないエラーではその文言にする", () => {
    expect(passwordResetErrorMessage(apiError("unknown_code"), "既定")).toBe("既定");
  });
});
