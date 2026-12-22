import { ClerkAPIResponseError } from "@clerk/react/errors";
import { defaultSignUpErrorMessage, signUpErrorMessage } from "./signUpErrorMessage.ts";

const apiError = (code: string) => {
  return new ClerkAPIResponseError("error", { data: [{ code, message: code }], status: 422 });
};

describe("signUpErrorMessage", () => {
  it("メールアドレスが登録済みのときは、登録済みであることを伝える", () => {
    expect(signUpErrorMessage(apiError("form_identifier_exists"))).toBe(
      "このメールアドレスは既に登録されています。",
    );
  });

  it("漏洩したパスワードのときは、別のパスワードを求める", () => {
    expect(signUpErrorMessage(apiError("form_password_pwned"))).toBe(
      "このパスワードは過去に漏洩したことが確認されています。別のパスワードにしてください。",
    );
  });

  it("確認コードが違うときは、コードの誤りを伝える", () => {
    expect(signUpErrorMessage(apiError("form_code_incorrect"))).toBe(
      "確認コードが正しくありません。",
    );
  });

  it("ボット検証が使えないときは、ボット検証の失敗と同じ文言にする", () => {
    expect(signUpErrorMessage(apiError("captcha_unavailable"))).toBe(
      signUpErrorMessage(apiError("captcha_invalid")),
    );
  });

  it("知らないエラーコードなら、既定の文言にする", () => {
    expect(signUpErrorMessage(apiError("unknown_code"))).toBe(defaultSignUpErrorMessage);
  });

  it("Clerk の API エラーでなければ、既定の文言にする", () => {
    expect(signUpErrorMessage(new Error("network"))).toBe(defaultSignUpErrorMessage);
  });

  it.each([null, undefined, ""])("エラーが %o なら、既定の文言にする", (error) => {
    expect(signUpErrorMessage(error)).toBe(defaultSignUpErrorMessage);
  });

  it("既定の文言を渡したら、知らないエラーではその文言にする", () => {
    expect(signUpErrorMessage(apiError("unknown_code"), "既定")).toBe("既定");
    expect(signUpErrorMessage(new Error("network"), "既定")).toBe("既定");
    expect(signUpErrorMessage(null, "既定")).toBe("既定");
  });

  it("既定の文言を渡しても、知っているエラーコードならそのコードの文言にする", () => {
    expect(signUpErrorMessage(apiError("too_many_requests"), "既定")).toBe(
      "リクエストが多すぎます。しばらくしてから再度お試しください。",
    );
  });
});
