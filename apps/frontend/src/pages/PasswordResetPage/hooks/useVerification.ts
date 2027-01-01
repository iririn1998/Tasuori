import { useSignIn } from "@clerk/react";
import type { VerificationCodeValues } from "@/schema/verificationCodeSchema.ts";
import { finalizeSignIn } from "@/utils/finalizeSignIn.ts";

type UseVerificationOptions = {
  onVerified: () => void;
  onRestart: () => void;
};

export const useVerification = ({ onVerified, onRestart }: UseVerificationOptions) => {
  const { signIn } = useSignIn();

  const verify = async ({ code }: VerificationCodeValues) => {
    const { error } = await signIn.resetPasswordEmailCode.verifyCode({ code });
    if (error) {
      return error;
    }
    if (signIn.status === "needs_new_password") {
      onVerified();
      return null;
    }
    return finalizeSignIn(signIn);
  };

  const sendCode = async () => {
    const { error } = await signIn.resetPasswordEmailCode.sendCode();
    return error;
  };

  const restart = async () => {
    await signIn.reset();
    onRestart();
  };

  return { email: signIn.identifier, verify, sendCode, restart };
};
