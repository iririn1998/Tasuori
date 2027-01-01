import { useState } from "react";
import { AuthLayout } from "@/layouts/AuthLayout/index.tsx";
import { TextLink } from "@/ui/TextLink/index.tsx";
import { CredentialsStep } from "./components/CredentialsStep/index.tsx";
import { VerificationStep } from "./components/VerificationStep/index.tsx";
import styles from "./index.module.css";

export const LoginPage = () => {
  const [step, setStep] = useState<"credentials" | "verification">("credentials");

  return (
    <AuthLayout>
      {step === "credentials" ? (
        <>
          <CredentialsStep onVerificationRequired={() => setStep("verification")} />
          <p className={styles["signup-guide"]}>
            アカウントをお持ちでない場合は <TextLink to="/signup">新規登録</TextLink>
          </p>
        </>
      ) : (
        <VerificationStep onRestart={() => setStep("credentials")} />
      )}
    </AuthLayout>
  );
};
