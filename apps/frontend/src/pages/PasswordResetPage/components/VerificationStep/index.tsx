import { VerificationCodeForm } from "@/components/VerificationCodeForm/index.tsx";
import { useVerification } from "../../hooks/useVerification.ts";
import { passwordResetErrorMessage } from "../../passwordResetErrorMessage.ts";

type VerificationStepProps = {
  onVerified: () => void;
  onRestart: () => void;
};

export const VerificationStep = ({ onVerified, onRestart }: VerificationStepProps) => {
  const { email, verify, sendCode, restart } = useVerification({ onVerified, onRestart });

  return (
    <VerificationCodeForm
      email={email ?? "入力したメールアドレス"}
      verify={verify}
      sendCode={sendCode}
      errorMessageOf={passwordResetErrorMessage}
      onRestart={restart}
    />
  );
};
