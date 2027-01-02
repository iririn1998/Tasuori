import { useSignUp } from "@clerk/react";
import type { VerificationCodeValues } from "@/schema/verificationCodeSchema.ts";
import { finalizeSignUp } from "@/utils/finalizeAuth.ts";

type UseVerificationOptions = {
  onRestart: () => void;
};

export const useVerification = ({ onRestart }: UseVerificationOptions) => {
  const { signUp } = useSignUp();

  const verify = async ({ code }: VerificationCodeValues) => {
    const { error } = await signUp.verifications.verifyEmailCode({ code });
    if (error) {
      return error;
    }
    return finalizeSignUp(signUp);
  };

  const sendCode = async () => {
    const { error } = await signUp.verifications.sendEmailCode();
    return error;
  };

  const restart = async () => {
    await signUp.reset();
    onRestart();
  };

  return { email: signUp.emailAddress, verify, sendCode, restart };
};
