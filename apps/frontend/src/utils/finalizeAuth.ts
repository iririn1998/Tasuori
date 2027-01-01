import type { useSignIn, useSignUp } from "@clerk/react";

type SignIn = ReturnType<typeof useSignIn>["signIn"];

type SignUp = ReturnType<typeof useSignUp>["signUp"];

const finalizeAuth = async (auth: SignIn | SignUp, unsupportedMessage: string) => {
  if (auth.status !== "complete") {
    const unsupportedError = new Error(`${unsupportedMessage}: ${auth.status}`);
    console.error(unsupportedError);
    return unsupportedError;
  }
  const { error } = await auth.finalize({
    navigate: ({ decorateUrl }) => {
      const url = decorateUrl("/");
      // セッションが設定される前に呼ばれるため、アプリ内の遷移はここで行わず _guest のリダイレクトに任せる
      if (url.startsWith("http")) {
        window.location.href = url;
      }
    },
  });
  return error;
};

export const finalizeSignIn = (signIn: SignIn) => finalizeAuth(signIn, "未対応のログイン状態です");

export const finalizeSignUp = (signUp: SignUp) => finalizeAuth(signUp, "未対応の登録状態です");
