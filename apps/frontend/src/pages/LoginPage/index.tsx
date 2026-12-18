import { useId, type FormEvent } from "react";
import { Form, type ValidationResult } from "react-aria-components";
import Logo from "../../assets/logo.svg?react";
import { Button } from "../../ui/Button/index.tsx";
import { TextLink } from "../../ui/TextLink/index.tsx";
import { TextField } from "../../ui/TextField/index.tsx";
import type { Credentials } from "../../features/auth/login.ts";
import styles from "./index.module.css";

type LoginPageProps = {
  onSubmit: (credentials: Credentials) => void;
  isPending?: boolean;
  errorMessage?: string;
};

const emailErrorMessage = ({ validationDetails }: ValidationResult) => {
  return validationDetails.valueMissing
    ? "メールアドレスを入力してください。"
    : "メールアドレスの形式で入力してください。";
};

export const LoginPage = ({ onSubmit, isPending = false, errorMessage }: LoginPageProps) => {
  const headingId = useId();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPending) {
      return;
    }
    const formData = new FormData(event.currentTarget);
    const email = formData.get("email");
    const password = formData.get("password");
    if (typeof email !== "string" || typeof password !== "string") {
      return;
    }
    onSubmit({ email, password });
  };

  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <Logo className={styles.logo} />
        <section className={styles.card} aria-labelledby={headingId}>
          <h1 id={headingId} className={styles.heading}>
            ログイン
          </h1>
          {errorMessage && (
            <p role="alert" className={styles.alert}>
              {errorMessage}
            </p>
          )}
          <Form className={styles.form} onSubmit={handleSubmit}>
            <TextField
              name="email"
              type="email"
              label="メールアドレス"
              autoComplete="email"
              autoFocus
              isRequired
              errorMessage={emailErrorMessage}
            />
            <div className={styles.password}>
              <TextField
                name="password"
                type="password"
                label="パスワード"
                autoComplete="current-password"
                isRequired
                errorMessage="パスワードを入力してください。"
              />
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
      </main>
    </div>
  );
};
