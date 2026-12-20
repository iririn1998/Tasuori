import type { useSignIn } from "@clerk/react";

type SignIn = ReturnType<typeof useSignIn>["signIn"];

export const finalizeSignIn = (signIn: SignIn) => {
  return signIn.finalize({
    navigate: ({ decorateUrl }) => {
      const url = decorateUrl("/");
      if (url.startsWith("http")) {
        window.location.href = url;
      }
    },
  });
};
