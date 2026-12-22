import { useId } from "react";
import { Form } from "react-aria-components";
import { Button } from "@/ui/Button/index.tsx";
import { TextField } from "@/ui/TextField/index.tsx";
import { useSignupForm } from "../../hooks/useSignupForm.ts";
import { PASSWORD_MIN_LENGTH } from "../../schema/signupSchema.ts";
import styles from "./index.module.css";

type CredentialsStepProps = {
  onVerificationRequired: () => void;
};

export const CredentialsStep = ({ onVerificationRequired }: CredentialsStepProps) => {
  const headingId = useId();
  const { form, isPending } = useSignupForm({ onVerificationRequired });

  return (
    <section className={styles["signup-card"]} aria-labelledby={headingId}>
      <h1 id={headingId} className={styles.heading}>
        新規登録
      </h1>
      <Form
        className={styles["signup-form"]}
        validationBehavior="aria"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.Field name="nickname">
          {(field) => (
            <TextField
              name={field.name}
              label="ユーザー名"
              autoComplete="nickname"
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
        <form.Field name="email">
          {(field) => (
            <TextField
              name={field.name}
              type="email"
              label="メールアドレス"
              autoComplete="email"
              isRequired
              value={field.state.value}
              onChange={field.handleChange}
              onBlur={field.handleBlur}
              isInvalid={!field.state.meta.isValid}
              errorMessage={field.state.meta.errors[0]?.message}
            />
          )}
        </form.Field>
        <form.Field name="password">
          {(field) => (
            <TextField
              name={field.name}
              type="password"
              label="パスワード"
              description={`${PASSWORD_MIN_LENGTH} 文字以上で入力してください。`}
              autoComplete="new-password"
              isRequired
              value={field.state.value}
              onChange={field.handleChange}
              onBlur={field.handleBlur}
              isInvalid={!field.state.meta.isValid}
              errorMessage={field.state.meta.errors[0]?.message}
            />
          )}
        </form.Field>
        <div className={styles.actions}>
          {/* Clerk がボット検証のウィジェットを表示する要素。id は Clerk の指定 */}
          <div id="clerk-captcha" />
          <Button type="submit" isPending={isPending} className={styles.submit}>
            登録する
          </Button>
        </div>
      </Form>
    </section>
  );
};
