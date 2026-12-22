import type { useSignUp } from "@clerk/react";

type SignUp = ReturnType<typeof useSignUp>["signUp"];

export const finalizeSignUp = async (signUp: SignUp) => {
  if (signUp.status !== "complete") {
    const unsupportedError = new Error(`未対応の登録状態です: ${signUp.status}`);
    console.error(unsupportedError);
    return unsupportedError;
  }
  const { error } = await signUp.finalize({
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
