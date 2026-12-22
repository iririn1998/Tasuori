import { useState } from "react";
import Logo from "@/assets/logo.svg?react";
import { TextLink } from "@/ui/TextLink/index.tsx";
import { EmailStep } from "./components/EmailStep/index.tsx";
import { NewPasswordStep } from "./components/NewPasswordStep/index.tsx";
import { VerificationStep } from "./components/VerificationStep/index.tsx";
import styles from "./index.module.css";

export const PasswordResetPage = () => {
  const [step, setStep] = useState<"email" | "verification" | "newPassword">("email");

  return (
    <div className={styles["password-reset-page"]}>
      <main className={styles.main}>
        <Logo className={styles.logo} />
        {step === "email" && <EmailStep onCodeSent={() => setStep("verification")} />}
        {step === "verification" && (
          <VerificationStep
            onVerified={() => setStep("newPassword")}
            onRestart={() => setStep("email")}
          />
        )}
        {step === "newPassword" && <NewPasswordStep />}
        <TextLink to="/login">ログイン画面に戻る</TextLink>
      </main>
    </div>
  );
};
