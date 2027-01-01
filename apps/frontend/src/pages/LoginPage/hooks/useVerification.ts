import { useSignIn } from "@clerk/react";
import type { VerificationCodeValues } from "@/schema/verificationCodeSchema.ts";
import { finalizeSignIn } from "@/utils/finalizeSignIn.ts";

type UseVerificationOptions = {
  onRestart: () => void;
};

export const useVerification = ({ onRestart }: UseVerificationOptions) => {
  const { signIn } = useSignIn();

  const verify = async ({ code }: VerificationCodeValues) => {
    const { error } = await signIn.mfa.verifyEmailCode({ code });
    if (error) {
      return error;
    }
    return finalizeSignIn(signIn);
  };

  const sendCode = async () => {
    const { error } = await signIn.mfa.sendEmailCode();
    return error;
  };

  const restart = async () => {
    await signIn.reset();
    onRestart();
  };

  return { email: signIn.identifier, verify, sendCode, restart };
};
