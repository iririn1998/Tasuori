import { useState } from "react";
import { AuthLayout } from "@/layouts/AuthLayout/index.tsx";
import { TextLink } from "@/ui/TextLink/index.tsx";
import { EmailStep } from "./components/EmailStep/index.tsx";
import { NewPasswordStep } from "./components/NewPasswordStep/index.tsx";
import { VerificationStep } from "./components/VerificationStep/index.tsx";

export const PasswordResetPage = () => {
  const [step, setStep] = useState<"email" | "verification" | "newPassword">("email");

  return (
    <AuthLayout>
      {step === "email" && <EmailStep onCodeSent={() => setStep("verification")} />}
      {step === "verification" && (
        <VerificationStep
          onVerified={() => setStep("newPassword")}
          onRestart={() => setStep("email")}
        />
      )}
      {step === "newPassword" && <NewPasswordStep />}
      <TextLink to="/login">ログイン画面に戻る</TextLink>
    </AuthLayout>
  );
};
