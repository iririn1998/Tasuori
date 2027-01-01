import { Form } from "react-aria-components";
import { AuthCard } from "@/components/AuthCard/index.tsx";
import { Button } from "@/ui/Button/index.tsx";
import { TextLink } from "@/ui/TextLink/index.tsx";
import { TextField } from "@/ui/TextField/index.tsx";
import { useLoginForm } from "../../hooks/useLoginForm.ts";
import styles from "./index.module.css";

type CredentialsStepProps = {
  onVerificationRequired: () => void;
};

export const CredentialsStep = ({ onVerificationRequired }: CredentialsStepProps) => {
  const { form, isPending } = useLoginForm({ onVerificationRequired });

  return (
    <AuthCard title="ログイン">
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
    </AuthCard>
  );
};
