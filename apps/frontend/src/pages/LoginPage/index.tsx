import { useId } from "react";
import { Form } from "react-aria-components";
import Logo from "../../assets/logo.svg?react";
import { Button } from "@/ui/Button/index.tsx";
import { TextLink } from "@/ui/TextLink/index.tsx";
import { TextField } from "@/ui/TextField/index.tsx";
import { useLoginForm } from "./hooks/useLoginForm.ts";
import type { LoginValues } from "./schema/loginSchema.ts";
import styles from "./index.module.css";

type LoginPageProps = {
  isPending?: boolean;
  errorMessage?: string;
  onSubmit?: (values: LoginValues) => void | Promise<void>;
};

export const LoginPage = ({ isPending = false, errorMessage, onSubmit }: LoginPageProps = {}) => {
  const headingId = useId();
  const form = useLoginForm(onSubmit);

  return (
    <div className={styles["login-page"]}>
      <main className={styles.main}>
        <Logo className={styles.logo} />
        <section className={styles["login-card"]} aria-labelledby={headingId}>
          <h1 id={headingId} className={styles.heading}>
            ログイン
          </h1>
          {errorMessage && (
            <p role="alert" className={styles.alert}>
              {errorMessage}
            </p>
          )}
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
      </main>
    </div>
  );
};
