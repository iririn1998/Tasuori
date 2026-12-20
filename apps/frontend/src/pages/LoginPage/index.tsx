import { useState } from "react";
import Logo from "@/assets/logo.svg?react";
import { TextLink } from "@/ui/TextLink/index.tsx";
import { CredentialsStep } from "./components/CredentialsStep/index.tsx";
import { VerificationStep } from "./components/VerificationStep/index.tsx";
import styles from "./index.module.css";

export const LoginPage = () => {
  const [step, setStep] = useState<"credentials" | "verification">("credentials");

  return (
    <div className={styles["login-page"]}>
      <main className={styles.main}>
        <Logo className={styles.logo} />
        {step === "credentials" ? (
          <>
            <CredentialsStep onVerificationRequired={() => setStep("verification")} />
            <p className={styles.signup}>
              アカウントをお持ちでない場合は <TextLink to="/signup">新規登録</TextLink>
            </p>
          </>
        ) : (
          <VerificationStep onRestart={() => setStep("credentials")} />
        )}
      </main>
    </div>
  );
};
