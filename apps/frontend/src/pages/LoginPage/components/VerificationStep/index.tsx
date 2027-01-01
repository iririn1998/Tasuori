import { VerificationCodeForm } from "@/components/VerificationCodeForm/index.tsx";
import { useVerification } from "../../hooks/useVerification.ts";
import { signInErrorMessage } from "../../signInErrorMessage.ts";

type VerificationStepProps = {
  onRestart: () => void;
};

export const VerificationStep = ({ onRestart }: VerificationStepProps) => {
  const { email, verify, sendCode, restart } = useVerification({ onRestart });

  return (
    <VerificationCodeForm
      email={email ?? "登録済みのメールアドレス"}
      reason="新しい端末からのログインのため、"
      verify={verify}
      sendCode={sendCode}
      errorMessageOf={signInErrorMessage}
      onRestart={restart}
    />
  );
};
