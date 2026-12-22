import type { useSignIn } from "@clerk/react";

type SignIn = ReturnType<typeof useSignIn>["signIn"];

export const finalizeSignIn = async (signIn: SignIn) => {
  if (signIn.status !== "complete") {
    const unsupportedError = new Error(`未対応のログイン状態です: ${signIn.status}`);
    console.error(unsupportedError);
    return unsupportedError;
  }
  const { error } = await signIn.finalize({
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
