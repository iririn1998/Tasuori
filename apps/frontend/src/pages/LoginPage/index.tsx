import { useId, useState } from "react";
import { Form } from "react-aria-components";
import Logo from "@/assets/logo.svg?react";
import { Button } from "@/ui/Button/index.tsx";
import { TextButton } from "@/ui/TextButton/index.tsx";
import { TextLink } from "@/ui/TextLink/index.tsx";
import { TextField } from "@/ui/TextField/index.tsx";
import { useLoginForm } from "./hooks/useLoginForm.ts";
import { useVerificationCodeForm } from "./hooks/useVerificationCodeForm.ts";
import styles from "./index.module.css";

type CredentialsStepProps = {
  onVerificationRequired: () => void;
};

const CredentialsStep = ({ onVerificationRequired }: CredentialsStepProps) => {
  const headingId = useId();
  const { form, isPending } = useLoginForm({ onVerificationRequired });

  return (
    <>
      <section className={styles["login-card"]} aria-labelledby={headingId}>
        <h1 id={headingId} className={styles.heading}>
          ログイン
        </h1>
        <Form
          className={styles["login-form"]}
          validationBehavior="aria"
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <form.Field name="email">
            {(field) => (
              <TextField
                name={field.name}
                type="email"
                label="メールアドレス"
                autoComplete="email"
                autoFocus
                isRequired
                value={field.state.value}
                onChange={field.handleChange}
                onBlur={field.handleBlur}
                isInvalid={!field.state.meta.isValid}
                errorMessage={field.state.meta.errors[0]?.message}
              />
            )}
          </form.Field>
          <div className={styles.password}>
            <form.Field name="password">
              {(field) => (
                <TextField
                  name={field.name}
                  type="password"
                  label="パスワード"
                  autoComplete="current-password"
                  isRequired
                  value={field.state.value}
                  onChange={field.handleChange}
                  onBlur={field.handleBlur}
                  isInvalid={!field.state.meta.isValid}
                  errorMessage={field.state.meta.errors[0]?.message}
                />
              )}
            </form.Field>
            <div className={styles.forgot}>
              <TextLink to="/password-reset">パスワードをお忘れの場合</TextLink>
            </div>
          </div>
          <Button type="submit" isPending={isPending} className={styles.submit}>
            ログイン
          </Button>
        </Form>
      </section>
      <p className={styles.signup}>
        アカウントをお持ちでない場合は <TextLink to="/signup">新規登録</TextLink>
      </p>
    </>
  );
};

type VerificationStepProps = {
  onRestart: () => void;
};

const VerificationStep = ({ onRestart }: VerificationStepProps) => {
  const headingId = useId();
  const descriptionId = useId();
  const { form, isPending, email, resend, isResending, restart } = useVerificationCodeForm({
    onRestart,
  });

  return (
    <section className={styles["login-card"]} aria-labelledby={headingId}>
      <h1 id={headingId} className={styles.heading}>
        確認コードの入力
      </h1>
      <p id={descriptionId} className={styles.description}>
        新しい端末からのログインのため、{email ?? "登録済みのメールアドレス"}{" "}
        に確認コードを送信しました。メールに記載された 6 桁のコードを入力してください。
      </p>
      <Form
        className={styles["login-form"]}
        validationBehavior="aria"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.Field name="code">
          {(field) => (
            <TextField
              name={field.name}
              label="確認コード"
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-describedby={descriptionId}
              autoFocus
              isRequired
              value={field.state.value}
              onChange={field.handleChange}
              onBlur={field.handleBlur}
              isInvalid={!field.state.meta.isValid}
              errorMessage={field.state.meta.errors[0]?.message}
            />
          )}
        </form.Field>
        <Button type="submit" isPending={isPending} className={styles.submit}>
          確認する
        </Button>
        <div className={styles.actions}>
          <TextButton isPending={isResending} isDisabled={isPending} onPress={() => void resend()}>
            コードを再送する
          </TextButton>
          <TextButton isDisabled={isPending || isResending} onPress={() => void restart()}>
            最初からやり直す
          </TextButton>
        </div>
      </Form>
    </section>
  );
};

export const LoginPage = () => {
  const [step, setStep] = useState<"credentials" | "verification">("credentials");

  return (
    <div className={styles["login-page"]}>
      <main className={styles.main}>
        <Logo className={styles.logo} />
        {step === "credentials" ? (
          <CredentialsStep onVerificationRequired={() => setStep("verification")} />
        ) : (
          <VerificationStep onRestart={() => setStep("credentials")} />
        )}
      </main>
    </div>
  );
};
