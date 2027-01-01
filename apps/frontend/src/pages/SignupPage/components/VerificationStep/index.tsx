import { VerificationCodeForm } from "@/components/VerificationCodeForm/index.tsx";
import { useVerification } from "../../hooks/useVerification.ts";
import { signUpErrorMessage } from "../../signUpErrorMessage.ts";

type VerificationStepProps = {
  onRestart: () => void;
};

export const VerificationStep = ({ onRestart }: VerificationStepProps) => {
  const { email, verify, sendCode, restart } = useVerification({ onRestart });

  return (
    <VerificationCodeForm
      email={email ?? "入力したメールアドレス"}
      verify={verify}
      sendCode={sendCode}
      errorMessageOf={signUpErrorMessage}
      onRestart={restart}
    />
  );
};
